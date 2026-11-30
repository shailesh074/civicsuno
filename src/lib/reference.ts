/**
 * CivicSuno internal reference, derived from the complaint's UUID. Deterministic, so a retried
 * save always yields the same reference (no duplicates), and works in browser and server.
 * Format: CS-DEMO-XXXXXX (no 0/1/I/O). Demo reference only — NEVER a government grievance number.
 */
const ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";

export async function civicReference(id: string): Promise<string> {
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(id.toLowerCase())));
  let s = "";
  for (let i = 0; i < 6; i++) s += ALPHABET[digest[i] % 32];
  return `CS-DEMO-${s}`;
}

export const CIVIC_REFERENCE_PATTERN = /^CS-DEMO-[2-9A-HJ-NP-Z]{6}$/;
