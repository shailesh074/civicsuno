import { createComplaintStore, type StoredComplaint } from "@/lib/complaint-store";
import { civicReference } from "@/lib/reference";
import { ConfirmedComplaintSchema, firstIssue } from "@/lib/schemas";

/**
 * SIMULATED submission. Validates a confirmed complaint, de-duplicates by id and returns a
 * CivicSuno demo reference. Nothing is sent to BBMP or any government system.
 */
export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Invalid JSON" }, { status: 400 });
  }
  const parsed = ConfirmedComplaintSchema.safeParse(body);
  if (!parsed.success) return Response.json({ error: firstIssue(parsed.error) }, { status: 400 });
  const c = parsed.data;

  const row: StoredComplaint = {
    id: c.id,
    reference: await civicReference(c.id),
    category: c.category,
    description: c.description,
    city: c.city,
    locality: c.locality,
    landmark: c.landmark,
    latitude: c.latitude,
    longitude: c.longitude,
    urgency: c.urgency,
    language: c.language,
    status: "simulated_submission",
    confirmedAt: c.confirmedAt,
    createdAt: new Date().toISOString(),
  };

  const store = createComplaintStore();
  try {
    const { row: saved, created } = await store.insertIfAbsent(row);
    return Response.json(
      {
        complaint: { ...saved, photo: null, storedIn: store.kind === "supabase" ? "supabase" : "this_device" },
        created,
        acknowledgement: {
          simulated: true,
          sentToBbmp: false,
          message: "Simulated submission — not sent to BBMP.",
        },
      },
      { status: created ? 201 : 200 },
    );
  } catch (e) {
    console.error("[complaints] save failed:", e instanceof Error ? e.message : e);
    return Response.json({ error: "Could not create the demo complaint right now." }, { status: 503 });
  }
}
