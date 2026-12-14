# KeyVault Manager — BYOK AI Platform

A self-hosted, bring-your-own-key AI research engine, multi-model swarm, autonomous agent workspace, project RAG knowledge base, and side-by-side model arena built with **TanStack Start**, **Nitro**, and **React 19** for **Vercel**.

## Features
- **BYOK Chat, Deep Research & Swarm:** Connect Google Gemini, OpenAI, Anthropic, xAI Grok, Moonshot Kimi, Alibaba Qwen, MiniMax, and OpenRouter keys—plus optional Tavily / Brave Search and Deepgram Voice (Aura-2 TTS & Nova-3 STT) keys.
- **Weekly Auto-Updating Model Catalog:** Automatically syncs the latest frontier models and per-1M token pricing (`$X in - $Y out`) every 7 days and via Vercel Schedules (`vercel.json`).
- **Cost Guardrails & Auto-Router:** Real-time per-run token/dollar estimation, daily/per-run budget limits, automatic failover, and cheapest-capable routing.
- **Projects, Memory & Redaction Shield:** Upload project docs with lexical citations (`[K1]`), manage editable memory facts, and mask emails/keys/phones/custom terms before prompts leave the server.
- **Agents, Arena & Exports:** Build custom agents that produce saved deliverables, run side-by-side model comparisons, branch conversations, and export to PDF, DOCX, PPTX, XLSX, or expiring share links.

## Deploy to Vercel (3 Steps)
1. **Import the GitHub repo into Vercel** (Framework Preset: auto-detected / Vite + Nitro).
2. **Add Environment Variables** in Vercel Project Settings (optional for quick testing, required for permanent storage):
   - `DATABASE_URL` — a Neon or Supabase Postgres connection string (auto-creates `kv_users` and `kv_records` tables on first request). If omitted, the app runs using temporary in-memory storage.
   - `AUTH_SECRET` — any long random string used to sign session cookies.
   - `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` *(optional)* — enables Google OAuth with callback `<your-domain>/api/auth/google/callback`.
   - `STRIPE_SECRET_KEY` *(optional)* — enables the `/donate` page.
3. **Deploy!** The first registered user automatically gets the `"admin"` role (managing Team Keys and catalog refreshes).

## Local Development
```bash
npm install
cp .env.example .env
npm run dev
```
