import { beforeEach, describe, expect, it } from "vitest";
import { POST } from "@/app/api/complaints/route";
import { CIVIC_REFERENCE_PATTERN } from "@/lib/reference";
import { ConfirmedComplaintSchema } from "@/lib/schemas";

const valid = () => ({
  id: crypto.randomUUID(),
  intent: "civic_complaint",
  category: "road_damage",
  description: "Large pothole near the bus stop causing difficulty for vehicles",
  city: "Bengaluru",
  locality: "BTM Layout 2nd Stage",
  landmark: "Near bus stop",
  latitude: null,
  longitude: null,
  urgency: "normal",
  language: "kn-IN",
  confirmed: true,
  confirmedAt: new Date().toISOString(),
});

const post = (body: unknown) =>
  POST(new Request("http://x/api/complaints", { method: "POST", body: JSON.stringify(body), headers: { "Content-Type": "application/json" } }));

beforeEach(() => {
  delete process.env.SUPABASE_URL;
  delete process.env.SUPABASE_SERVICE_ROLE_KEY;
});

describe("validation", () => {
  it("accepts a complete, confirmed complaint", () => {
    expect(ConfirmedComplaintSchema.safeParse(valid()).success).toBe(true);
  });
  it.each([
    ["invalid category", { category: "parking" }],
    ["missing locality", { locality: "" }],
    ["meaningless description", { description: "hmm" }],
    ["off-topic description", { description: "tell me a joke please" }],
    ["no confirmation", { confirmed: false }],
    ["not a civic intent", { intent: "off_topic" }],
  ])("rejects %s", (_, patch) => {
    expect(ConfirmedComplaintSchema.safeParse({ ...valid(), ...patch }).success).toBe(false);
  });
});

describe("simulated submission endpoint", () => {
  it("creates exactly one honest demo record, even when submitted twice", async () => {
    const c = valid();
    const r1 = await post(c);
    const r2 = await post(c);
    const a = await r1.json();
    const b = await r2.json();
    expect(r1.status).toBe(201);
    expect(r2.status).toBe(200);
    expect(a.created).toBe(true);
    expect(b.created).toBe(false);
    expect(b.complaint.reference).toBe(a.complaint.reference);
    expect(a.complaint.reference).toMatch(CIVIC_REFERENCE_PATTERN);
    expect(a.complaint.status).toBe("simulated_submission");
    expect(a.acknowledgement).toEqual({ simulated: true, sentToBbmp: false, message: "Simulated submission — not sent to BBMP." });
    expect(JSON.stringify(a)).not.toMatch(/submitted_to_bbmp|official_reference/);
  });

  it("different complaints get different references", async () => {
    const a = await (await post(valid())).json();
    const b = await (await post(valid())).json();
    expect(a.complaint.reference).not.toBe(b.complaint.reference);
  });

  it("rejects an unconfirmed complaint with 400 and creates nothing", async () => {
    const res = await post({ ...valid(), confirmed: false });
    expect(res.status).toBe(400);
    expect((await res.json()).error).toMatch(/confirm/i);
  });
});
