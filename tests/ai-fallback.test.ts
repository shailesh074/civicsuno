import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const generateContent = vi.fn();
vi.mock("@google/genai", () => ({
  GoogleGenAI: class {
    models = { generateContent };
  },
}));

const { POST } = await import("@/app/api/assistant/route");

const body = {
  language: "en-IN",
  turns: [{ role: "user", text: "There is a pothole on the road" }],
  draft: { category: null, description: null, city: "Bengaluru", locality: null, landmark: null, latitude: null, longitude: null, photo: null, urgency: "not_specified", language: "en-IN" },
  askedFields: [],
  lastAsked: null,
};
const call = async () =>
  (await POST(new Request("http://x/api/assistant", { method: "POST", body: JSON.stringify(body) }))).json();

beforeEach(() => {
  process.env.GEMINI_API_KEY = "test-key";
  generateContent.mockReset();
});
afterEach(() => {
  delete process.env.GEMINI_API_KEY;
});

describe("AI failure is visible and falls back to the labelled rule-based engine", () => {
  it("rate limit → demo_fallback with notice", async () => {
    generateContent.mockRejectedValue(Object.assign(new Error("429 RESOURCE_EXHAUSTED"), { status: 429 }));
    const r = await call();
    expect(r.mode).toBe("demo_fallback");
    expect(r.notice).toMatch(/rate limit/i);
    expect(r.draft.category).toBe("road_damage");
  });

  it("malformed model JSON is rejected by Zod → fallback, never trusted", async () => {
    generateContent.mockResolvedValue({ text: JSON.stringify({ intent: "civic_complaint", category: "parking", reply: "ok" }) });
    const r = await call();
    expect(r.mode).toBe("demo_fallback");
    expect(r.draft.category).toBe("road_damage"); // from the rule engine, not the invalid model category
  });

  it("valid model output is used and labelled as Gemini", async () => {
    generateContent.mockResolvedValue({
      text: JSON.stringify({
        intent: "civic_complaint", category: "road_damage", description_en: "Pothole on the road", locality: null,
        landmark: null, urgency: "not_specified", needs_clarification: false, reply: "Which area is this in?", summary: null,
      }),
    });
    const r = await call();
    expect(r).toMatchObject({ mode: "gemini", intent: "civic_complaint", nextField: "locality" });
  });
});
