/**
 * Server-side Supabase access over the PostgREST API (no SDK needed for a single insert).
 * SUPABASE_KEY is read on the server only — never prefix it with NEXT_PUBLIC_.
 * Use the anon/publishable key together with the insert-only RLS policy in supabase/schema.sql.
 */
import type { SavedComplaint } from "@/types/complaint";

export function supabaseConfigured(): boolean {
  return Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_KEY);
}

export async function insertComplaint(c: SavedComplaint): Promise<void> {
  const url = `${process.env.SUPABASE_URL!.replace(/\/$/, "")}/rest/v1/complaints`;
  const key = process.env.SUPABASE_KEY!;
  const res = await fetch(url, {
    method: "POST",
    headers: {
      apikey: key,
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
      Prefer: "return=minimal",
    },
    body: JSON.stringify({
      id: c.id,
      demo_reference_id: c.demoReferenceId,
      category: c.category,
      description: c.description,
      city: c.city,
      locality: c.locality,
      landmark: c.landmark,
      latitude: c.latitude,
      longitude: c.longitude,
      severity: c.urgency,
      language: c.language,
      status: c.status,
    }),
    signal: AbortSignal.timeout(8000),
  });
  // 409 = this id was already stored (duplicate confirm); treat as success.
  if (!res.ok && res.status !== 409) {
    throw new Error(`Supabase insert failed: ${res.status} ${await res.text().catch(() => "")}`);
  }
}
