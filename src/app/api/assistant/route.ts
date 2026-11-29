import { AiError, geminiConfigured, runGeminiEngine } from "@/lib/ai";
import { runDemoEngine } from "@/lib/complaint-engine";
import { DEMO_CITY } from "@/lib/constants";
import type { AskableField, AssistantRequest, ChatTurn, ComplaintDraft, Language } from "@/types/complaint";

const LANGS: Language[] = ["kn-IN", "hi-IN", "en-IN"];
const FIELDS: AskableField[] = ["category", "locality", "landmark", "urgency"];

function bad(message: string) {
  return Response.json({ error: message }, { status: 400 });
}

function cleanStr(v: unknown, max: number): string | null {
  return typeof v === "string" && v.trim() ? v.trim().slice(0, max) : null;
}

function parse(body: unknown): AssistantRequest | null {
  if (!body || typeof body !== "object") return null;
  const b = body as Record<string, unknown>;
  const language = LANGS.includes(b.language as Language) ? (b.language as Language) : null;
  if (!language || !Array.isArray(b.turns) || !b.draft || typeof b.draft !== "object") return null;

  const turns: ChatTurn[] = (b.turns as unknown[])
    .slice(-30)
    .map((t) => t as Record<string, unknown>)
    .filter((t) => (t.role === "user" || t.role === "assistant") && typeof t.text === "string")
    .map((t) => ({ role: t.role as ChatTurn["role"], text: (t.text as string).slice(0, 1000) }));

  const d = b.draft as Record<string, unknown>;
  const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : null);
  const draft: ComplaintDraft = {
    category: (cleanStr(d.category, 40) as ComplaintDraft["category"]) ?? null,
    description: cleanStr(d.description, 1500),
    city: DEMO_CITY,
    locality: cleanStr(d.locality, 120),
    landmark: cleanStr(d.landmark, 160),
    latitude: num(d.latitude),
    longitude: num(d.longitude),
    photo: null, // never sent to the server
    urgency: d.urgency === "high" || d.urgency === "normal" ? d.urgency : "not_specified",
    language,
  };

  const askedFields = Array.isArray(b.askedFields)
    ? (b.askedFields as unknown[]).filter((f): f is AskableField => FIELDS.includes(f as AskableField))
    : [];
  const lastAsked = FIELDS.includes(b.lastAsked as AskableField) ? (b.lastAsked as AskableField) : null;

  return { language, turns, draft, askedFields, lastAsked, lowConfidence: b.lowConfidence === true };
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return bad("Invalid JSON");
  }
  const req = parse(body);
  if (!req) return bad("Invalid assistant request");

  if (!geminiConfigured()) {
    return Response.json(runDemoEngine(req, "demo", null));
  }

  try {
    return Response.json(await runGeminiEngine(req));
  } catch (e) {
    const kind = e instanceof AiError ? e.kind : "failed";
    console.error("[assistant] Gemini failed, using rule-based fallback:", e instanceof Error ? e.message : e);
    const notice =
      kind === "rate_limited"
        ? "The AI service is busy (rate limit). This reply came from CivicSuno's rule-based demo engine."
        : "The AI service could not be reached. This reply came from CivicSuno's rule-based demo engine.";
    return Response.json(runDemoEngine(req, "demo_fallback", notice));
  }
}

export async function GET() {
  return Response.json({ engine: geminiConfigured() ? "gemini" : "demo" });
}
