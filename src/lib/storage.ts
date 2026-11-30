"use client";
/**
 * Client side of the simulated submission. The server validates and de-duplicates; this device
 * keeps the citizen's copy so "My complaints" works without accounts (photos never leave it).
 */
import type { ConfirmedComplaint } from "@/lib/schemas";
import type { ComplaintDraft, SavedComplaint } from "@/types/complaint";

const KEY = "civicsuno:complaints";
const EVENT = "civicsuno:complaints-changed";

/** Upgrade records saved by v1 (demoReferenceId / draft_saved). */
function normalize(raw: Record<string, unknown>): SavedComplaint {
  const c = raw as Partial<SavedComplaint> & { demoReferenceId?: string };
  return {
    ...(c as SavedComplaint),
    reference: c.reference ?? c.demoReferenceId ?? "CS-DEMO",
    status: "simulated_submission",
    confirmedAt: c.confirmedAt ?? c.createdAt ?? new Date(0).toISOString(),
    storedIn: c.storedIn ?? "this_device",
  };
}

function read(): SavedComplaint[] {
  try {
    const raw = localStorage.getItem(KEY);
    const list = raw ? (JSON.parse(raw) as Record<string, unknown>[]) : [];
    return Array.isArray(list) ? list.map(normalize) : [];
  } catch {
    return [];
  }
}

function write(list: SavedComplaint[]): boolean {
  for (const l of [list, list.map((c) => ({ ...c, photo: null }))]) {
    try {
      localStorage.setItem(KEY, JSON.stringify(l));
      window.dispatchEvent(new Event(EVENT));
      return true;
    } catch {
      /* quota (photos): retry without them */
    }
  }
  return false;
}

let cache: { raw: string | null; list: SavedComplaint[] } = { raw: null, list: [] };

export function getComplaints(): SavedComplaint[] {
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(KEY);
  } catch {
    /* storage blocked */
  }
  if (raw !== cache.raw) cache = { raw, list: read() };
  return cache.list;
}

const EMPTY: SavedComplaint[] = [];
export const getServerComplaints = () => EMPTY;

export function subscribeComplaints(cb: () => void): () => void {
  const onStorage = (e: StorageEvent) => e.key === KEY && cb();
  window.addEventListener(EVENT, cb);
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(EVENT, cb);
    window.removeEventListener("storage", onStorage);
  };
}

export function toConfirmed(draft: ComplaintDraft, id: string, confirmedAt: string): ConfirmedComplaint {
  return {
    id,
    intent: "civic_complaint",
    category: draft.category!,
    description: (draft.description ?? "").trim(),
    city: "Bengaluru",
    locality: (draft.locality ?? "").trim(),
    landmark: draft.landmark?.trim() || null,
    latitude: draft.latitude,
    longitude: draft.longitude,
    urgency: draft.urgency,
    language: draft.language,
    confirmed: true,
    confirmedAt,
  };
}

export class SubmitError extends Error {}

/**
 * Create the demo submission. `id` is the idempotency key: double clicks and retries return the
 * same record. Throws SubmitError (with a user-facing message) when nothing was created.
 */
export async function submitDemoComplaint(draft: ComplaintDraft, id: string, confirmedAt: string): Promise<SavedComplaint> {
  const existing = getComplaints().find((c) => c.id === id);
  if (existing) return existing;

  let res: Response;
  try {
    res = await fetch("/api/complaints", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(toConfirmed(draft, id, confirmedAt)),
    });
  } catch {
    throw new SubmitError("Couldn't reach CivicSuno. Check your connection and try again — nothing was created.");
  }
  const data = (await res.json().catch(() => ({}))) as { complaint?: SavedComplaint; error?: string };
  if (!res.ok || !data.complaint) throw new SubmitError(data.error ?? `Submission failed (${res.status}). Please try again.`);

  const complaint: SavedComplaint = { ...data.complaint, photo: draft.photo };
  write([complaint, ...getComplaints().filter((c) => c.id !== id)]);
  return complaint;
}

export function deleteComplaint(id: string) {
  write(getComplaints().filter((c) => c.id !== id));
}
