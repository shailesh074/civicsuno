"use client";
/**
 * Storage adapter. Every confirmed draft is kept on this device (so "My complaints" works
 * without accounts) and, when Supabase is configured on the server, also stored there.
 */
import type { ComplaintDraft, SavedComplaint } from "@/types/complaint";

const KEY = "civicsuno:complaints";
const COUNTER = "civicsuno:refCounter";
const EVENT = "civicsuno:complaints-changed";

function read(): SavedComplaint[] {
  try {
    const raw = localStorage.getItem(KEY);
    const list = raw ? (JSON.parse(raw) as SavedComplaint[]) : [];
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

function write(list: SavedComplaint[]): boolean {
  try {
    localStorage.setItem(KEY, JSON.stringify(list));
    window.dispatchEvent(new Event(EVENT));
    return true;
  } catch {
    // Most likely quota exceeded by photos: retry without them.
    try {
      localStorage.setItem(KEY, JSON.stringify(list.map((c) => ({ ...c, photo: null }))));
      window.dispatchEvent(new Event(EVENT));
      return true;
    } catch {
      return false;
    }
  }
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

function nextReference(): string {
  let n = 0;
  try {
    n = Number(localStorage.getItem(COUNTER) || "0");
  } catch {
    /* ignore */
  }
  n = (Number.isFinite(n) ? n : 0) + 1;
  try {
    localStorage.setItem(COUNTER, String(n));
  } catch {
    /* ignore */
  }
  return `CS-DEMO-${String(n).padStart(3, "0")}`;
}

/** Saves a confirmed draft. `id` doubles as an idempotency key against double submits. */
export async function saveComplaint(draft: ComplaintDraft, id: string): Promise<SavedComplaint> {
  const existing = getComplaints().find((c) => c.id === id);
  if (existing) return existing;

  const complaint: SavedComplaint = {
    ...draft,
    id,
    demoReferenceId: nextReference(),
    status: "draft_saved",
    createdAt: new Date().toISOString(),
    storedIn: "this_device",
  };

  try {
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { photo, ...withoutPhoto } = complaint;
    const res = await fetch("/api/complaints", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(withoutPhoto),
    });
    if (res.ok) {
      const data = (await res.json()) as { storedIn?: string };
      if (data.storedIn === "supabase") complaint.storedIn = "supabase";
    }
  } catch {
    /* offline: keep it on the device */
  }

  write([complaint, ...getComplaints()]);
  return complaint;
}

export function deleteComplaint(id: string) {
  write(getComplaints().filter((c) => c.id !== id));
}
