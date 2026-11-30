/**
 * Server-side storage for demo submissions.
 *  - Supabase (PostgREST) when SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY are set (server-only key).
 *  - Otherwise an in-memory map used only for duplicate protection; the citizen's record then
 *    lives in their browser's localStorage.
 */
import type { SavedComplaint } from "@/types/complaint";

export type StoredComplaint = Omit<SavedComplaint, "photo" | "storedIn">;

export interface ComplaintStore {
  readonly kind: "supabase" | "memory";
  /** Idempotent: inserting an existing id returns the stored row with created=false. */
  insertIfAbsent(row: StoredComplaint): Promise<{ row: StoredComplaint; created: boolean }>;
}

const g = globalThis as unknown as { __civicsunoStore?: Map<string, StoredComplaint> };

export class MemoryComplaintStore implements ComplaintStore {
  readonly kind = "memory" as const;
  constructor(private readonly map: Map<string, StoredComplaint> = (g.__civicsunoStore ??= new Map())) {}
  async insertIfAbsent(row: StoredComplaint) {
    const existing = this.map.get(row.id);
    if (existing) return { row: existing, created: false };
    this.map.set(row.id, row);
    return { row, created: true };
  }
}

type Row = Record<string, unknown>;

const toRow = (c: StoredComplaint): Row => ({
  id: c.id,
  demo_reference_id: c.reference,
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
  confirmed_at: c.confirmedAt,
  created_at: c.createdAt,
});

const fromRow = (r: Row): StoredComplaint => ({
  id: r.id as string,
  reference: r.demo_reference_id as string,
  category: r.category as StoredComplaint["category"],
  description: r.description as string,
  city: r.city as string,
  locality: r.locality as string,
  landmark: (r.landmark as string) ?? null,
  latitude: (r.latitude as number) ?? null,
  longitude: (r.longitude as number) ?? null,
  urgency: r.severity as StoredComplaint["urgency"],
  language: r.language as StoredComplaint["language"],
  status: "simulated_submission",
  confirmedAt: r.confirmed_at as string,
  createdAt: r.created_at as string,
});

export class SupabaseComplaintStore implements ComplaintStore {
  readonly kind = "supabase" as const;
  constructor(
    private readonly url: string,
    private readonly key: string,
  ) {}

  private async req(path: string, init: RequestInit = {}, prefer?: string): Promise<Row[]> {
    const res = await fetch(`${this.url.replace(/\/$/, "")}/rest/v1/${path}`, {
      ...init,
      headers: {
        apikey: this.key,
        Authorization: `Bearer ${this.key}`,
        "Content-Type": "application/json",
        ...(prefer ? { Prefer: prefer } : {}),
      },
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) throw new Error(`Supabase ${res.status}: ${(await res.text().catch(() => "")).slice(0, 200)}`);
    const text = await res.text();
    return text ? (JSON.parse(text) as Row[]) : [];
  }

  async insertIfAbsent(row: StoredComplaint) {
    const inserted = await this.req(
      "complaints?on_conflict=id",
      { method: "POST", body: JSON.stringify(toRow(row)) },
      "resolution=ignore-duplicates,return=representation",
    );
    if (inserted[0]) return { row: fromRow(inserted[0]), created: true };
    const existing = await this.req(`complaints?id=eq.${encodeURIComponent(row.id)}&select=*`);
    if (!existing[0]) throw new Error("Supabase insert returned nothing");
    return { row: fromRow(existing[0]), created: false };
  }
}

export function createComplaintStore(env: Record<string, string | undefined> = process.env): ComplaintStore {
  if (env.SUPABASE_URL && env.SUPABASE_SERVICE_ROLE_KEY)
    return new SupabaseComplaintStore(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY);
  return new MemoryComplaintStore();
}
