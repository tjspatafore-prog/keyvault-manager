export const DONATION_TIERS = [500, 1500, 5000, 10000];

export const MIN_DONATION_CENTS = 100;
export const MAX_DONATION_CENTS = 100000;

export const formatUsd = (cents) =>
  (cents / 100).toLocaleString("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: cents % 100 === 0 ? 0 : 2,
  });

/** Whole cents inside the allowed range, or null — the one check both sides share. */
export function validDonationCents(value) {
  const cents = Number(value);
  if (!Number.isInteger(cents)) return null;
  if (cents < MIN_DONATION_CENTS || cents > MAX_DONATION_CENTS) return null;
  return cents;
}