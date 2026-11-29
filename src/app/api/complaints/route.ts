import { CATEGORIES, DEMO_CITY } from "@/lib/constants";
import { insertComplaint, supabaseConfigured } from "@/lib/supabase";
import type { Category, Language, SavedComplaint } from "@/types/complaint";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const REF = /^CS-DEMO-\d{3,6}$/;

export async function POST(request: Request) {
  if (!supabaseConfigured()) {
    return Response.json({ storedIn: "this_device" });
  }

  let b: Record<string, unknown>;
  try {
    b = await request.json();
  } catch {
    return Response.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const s = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
  const n = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : null);
  const complaint: SavedComplaint = {
    id: s(b.id, 36),
    demoReferenceId: s(b.demoReferenceId, 20),
    category: b.category as Category,
    description: s(b.description, 1500),
    city: DEMO_CITY,
    locality: s(b.locality, 120),
    landmark: s(b.landmark, 160) || null,
    latitude: n(b.latitude),
    longitude: n(b.longitude),
    photo: null,
    urgency: b.urgency === "high" || b.urgency === "normal" ? b.urgency : "not_specified",
    language: (["kn-IN", "hi-IN", "en-IN"].includes(b.language as string) ? b.language : "en-IN") as Language,
    status: "draft_saved",
    createdAt: new Date().toISOString(),
    storedIn: "supabase",
  };

  if (!UUID.test(complaint.id) || !REF.test(complaint.demoReferenceId)) {
    return Response.json({ error: "Invalid id" }, { status: 400 });
  }
  if (!CATEGORIES.includes(complaint.category as Category) || !complaint.description || !complaint.locality) {
    return Response.json({ error: "Category, description and locality are required" }, { status: 400 });
  }

  try {
    await insertComplaint(complaint);
    return Response.json({ storedIn: "supabase" });
  } catch (e) {
    console.error("[complaints]", e instanceof Error ? e.message : e);
    // The draft is still kept on the device; tell the client honestly.
    return Response.json({ storedIn: "this_device", warning: "Cloud save failed; kept on this device." });
  }
}
