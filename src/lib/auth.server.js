import crypto from "node:crypto";
import { findUserById, getStorageBackend } from "@/lib/db.server";

export const SESSION_COOKIE = "kv_session";
export const KEY_VAULT_COOKIE = "kv_keys";
const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;

function authSecret() {
  return process.env.AUTH_SECRET || process.env.SESSION_SECRET || "keyvault-dev-secret-change-me";
}

function toBase64Url(input) {
  return Buffer.from(input).toString("base64url");
}

function fromBase64Url(input) {
  return Buffer.from(input, "base64url").toString("utf8");
}

export function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(String(password), salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

export function verifyPassword(password, stored) {
  const [salt, expectedHex] = String(stored ?? "").split(":");
  if (!salt || !expectedHex) return false;
  try {
    const derived = crypto.scryptSync(String(password), salt, 64);
    const expected = Buffer.from(expectedHex, "hex");
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

export function signSession(userOrId, ttlMs = SESSION_TTL_MS) {
  const isObj = userOrId && typeof userOrId === "object";
  const uid = isObj ? userOrId.id : String(userOrId ?? "");
  const claims = {
    uid,
    email: isObj ? String(userOrId.email ?? "") : "",
    full_name: isObj ? String(userOrId.full_name ?? "") : "",
    role: isObj ? String(userOrId.role ?? "user") : "user",
    exp: Date.now() + ttlMs,
  };
  const payload = toBase64Url(JSON.stringify(claims));
  const sig = crypto.createHmac("sha256", authSecret()).update(payload).digest("base64url");
  return `${payload}.${sig}`;
}

export function verifySession(token) {
  if (!token || typeof token !== "string") return null;
  const dot = token.indexOf(".");
  if (dot <= 0) return null;
  const payload = token.slice(0, dot);
  const sig = token.slice(dot + 1);
  if (!payload || !sig) return null;

  try {
    const expected = crypto.createHmac("sha256", authSecret()).update(payload).digest("base64url");
    const sigBuf = Buffer.from(sig);
    const expBuf = Buffer.from(expected);
    if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) return null;
    const parsed = JSON.parse(fromBase64Url(payload));
    if (!parsed?.uid || typeof parsed.exp !== "number" || parsed.exp < Date.now()) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function parseCookie(request, name) {
  const header = request?.headers?.get?.("cookie") ?? "";
  if (!header) return null;
  for (const part of header.split(";")) {
    const eq = part.indexOf("=");
    if (eq === -1) continue;
    const k = part.slice(0, eq).trim();
    if (k === name) {
      try {
        return decodeURIComponent(part.slice(eq + 1).trim());
      } catch {
        return null;
      }
    }
  }
  return null;
}

export async function getSessionUser(request) {
  const cookieToken = parseCookie(request, SESSION_COOKIE);
  const authHeader = request?.headers?.get?.("authorization") ?? "";
  const bearerToken = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : null;
  const token = cookieToken || bearerToken;
  const session = verifySession(token);
  if (!session?.uid) return null;

  const dbUser = await findUserById(session.uid);
  if (dbUser) return dbUser;

  if (getStorageBackend() === "memory") {
    return {
      id: session.uid,
      email: session.email ?? "",
      full_name: session.full_name ?? "",
      role: session.role ?? "admin",
      created_date: new Date().toISOString(),
    };
  }
  return null;
}

function isHttpsRequest(request) {
  if (process.env.VERCEL) return true;
  try {
    const proto = request?.headers?.get?.("x-forwarded-proto");
    if (proto) return proto.split(",")[0].trim() === "https";
    return new URL(request.url).protocol === "https:";
  } catch {
    return false;
  }
}

export function sessionCookieHeader(userOrId, request) {
  const token = signSession(userOrId);
  const maxAge = Math.floor(SESSION_TTL_MS / 1000);
  const secure = isHttpsRequest(request) ? "; Secure" : "";
  return `${SESSION_COOKIE}=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secure}`;
}

export function clearSessionCookieHeader(request) {
  const secure = isHttpsRequest(request) ? "; Secure" : "";
  return `${SESSION_COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${secure}`;
}

function deriveVaultKey(userId) {
  return crypto.createHash("sha256").update(`${authSecret()}:keys:${userId}`).digest();
}

export function encryptKeyMap(userId, mapObj = {}) {
  const key = deriveVaultKey(userId);
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const plaintext = Buffer.from(JSON.stringify(mapObj ?? {}), "utf8");
  const encrypted = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  const tag = cipher.getAuthTag();
  return Buffer.concat([iv, tag, encrypted]).toString("base64url");
}

export function decryptKeyMap(userId, raw) {
  if (!raw || typeof raw !== "string" || !userId) return {};
  try {
    const buf = Buffer.from(raw, "base64url");
    if (buf.length < 28) return {};
    const iv = buf.subarray(0, 12);
    const tag = buf.subarray(12, 28);
    const ciphertext = buf.subarray(28);
    const decipher = crypto.createDecipheriv("aes-256-gcm", deriveVaultKey(userId), iv);
    decipher.setAuthTag(tag);
    const decrypted = Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString("utf8");
    const parsed = JSON.parse(decrypted);
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
  } catch {
    return {};
  }
}

export function readCookieKeys(request, userId) {
  if (!request || !userId) return {};
  const raw = parseCookie(request, KEY_VAULT_COOKIE);
  return decryptKeyMap(userId, raw);
}

export function writeCookieKeysHeader(request, userId, mapObj = {}) {
  const encoded = encryptKeyMap(userId, mapObj);
  const maxAge = Math.floor(SESSION_TTL_MS / 1000);
  const secure = isHttpsRequest(request) ? "; Secure" : "";
  return `${KEY_VAULT_COOKIE}=${encodeURIComponent(encoded)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secure}`;
}

export function isGoogleOAuthEnabled() {
  return Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);
}
