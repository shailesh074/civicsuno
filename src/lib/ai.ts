/** Server-side only: Gemini-backed complaint understanding. Never import from client code. */
import { GoogleGenAI } from "@google/genai";
import { CATEGORIES } from "@/lib/constants";
import { finalize, missingFields } from "@/lib/complaint-engine";
import type { AssistantRequest, AssistantResponse, Category, ComplaintDraft, Urgency } from "@/types/complaint";

export const GEMINI_MODEL = process.env.GEMINI_MODEL || "gemini-3.8-flash";

export function geminiConfigured(): boolean {
  return Boolean(process.env.GEMINI_API_KEY);
}

const LANGUAGE_NAMES = { "kn-IN": "Kannada", "hi-IN": "Hindi", "en-IN": "Indian English" } as const;

const SYSTEM = `You are CivicSuno, a voice assistant that helps citizens of Bengaluru, India prepare a civic grievance (potholes, garbage, broken streetlights, water leakage, drainage, damaged public infrastructure).

You receive the conversation so far (speech-recognition transcripts, which may contain recognition errors and code-mixed Kannada/Hindi/English), the current complaint draft, and which fields are still needed.

Rules:
- Extract only what the citizen actually said. NEVER invent or guess a locality, landmark, or detail. If a field was not stated, return null for it.
- Do not assume every complaint is a pothole. Pick the category that matches what was said; use "other" only for a civic issue that fits none.
- "description_en": a concise, factual English description of the problem written from the citizen's words (1-2 sentences), suitable for an official grievance form. Include impact the citizen mentioned. Return null if nothing describes the problem yet.
- "locality": the area/neighbourhood name in Latin script as commonly written (e.g. "BTM Layout 2nd Stage"). "landmark": a nearby reference point, in Latin script (e.g. "Near the bus stop").
- "urgency": "high" if the citizen says it is dangerous, blocking traffic, caused accidents or is an emergency; "normal" if they describe an inconvenience; otherwise "not_specified".
- If the latest message is unclear, unrelated, or looks misheard, set needs_clarification=true and in "reply" politely ask them to repeat or rephrase.
- If the citizen wants to stop or cancel, set intent="cancel".
- "reply": what you will SAY next, in the citizen's selected language and its native script (Kannada script for Kannada, Devanagari for Hindi). Ask exactly ONE short question about the first still-needed field. Keep it under 25 words, warm and plain, suitable for text-to-speech. Do not use markdown or emojis.
- If nothing is still needed after your extraction, "reply" should say you have enough information, and "summary" must be a 1-3 sentence read-back of the complaint in the selected language (category, location, description, urgency).
- Never claim the complaint has been submitted to BBMP or any government body. Never ask for OTPs, passwords, UPI PINs, phone numbers or ID numbers.`;

const SCHEMA = {
  type: "object",
  properties: {
    intent: { type: "string", enum: ["report", "cancel", "unclear"] },
    category: { type: ["string", "null"], enum: [...CATEGORIES, null] },
    description_en: { type: ["string", "null"] },
    locality: { type: ["string", "null"] },
    landmark: { type: ["string", "null"] },
    urgency: { type: "string", enum: ["high", "normal", "not_specified"] },
    needs_clarification: { type: "boolean" },
    reply: { type: "string" },
    summary: { type: ["string", "null"] },
  },
  required: ["intent", "category", "description_en", "locality", "landmark", "urgency", "needs_clarification", "reply", "summary"],
};

interface ModelOut {
  intent: "report" | "cancel" | "unclear";
  category: Category | null;
  description_en: string | null;
  locality: string | null;
  landmark: string | null;
  urgency: Urgency;
  needs_clarification: boolean;
  reply: string;
  summary: string | null;
}

function str(v: unknown, max = 600): string | null {
  return typeof v === "string" && v.trim() ? v.trim().slice(0, max) : null;
}

function validate(raw: unknown): ModelOut {
  const o = (raw ?? {}) as Record<string, unknown>;
  const intent = o.intent === "cancel" || o.intent === "unclear" ? o.intent : "report";
  const category = CATEGORIES.includes(o.category as Category) ? (o.category as Category) : null;
  const urgency: Urgency = o.urgency === "high" || o.urgency === "normal" ? o.urgency : "not_specified";
  const reply = str(o.reply, 400);
  if (!reply) throw new Error("Model returned no reply");
  return {
    intent,
    category,
    description_en: str(o.description_en),
    locality: str(o.locality, 120),
    landmark: str(o.landmark, 160),
    urgency,
    needs_clarification: o.needs_clarification === true,
    reply,
    summary: str(o.summary, 600),
  };
}

export class AiError extends Error {
  constructor(
    message: string,
    public kind: "rate_limited" | "failed",
  ) {
    super(message);
  }
}

export async function runGeminiEngine(req: AssistantRequest): Promise<AssistantResponse> {
  const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { photo, ...draftForModel } = req.draft;
  const stillNeeded = missingFields(req.draft, req.askedFields);
  if (req.draft.urgency === "not_specified" && !req.askedFields.includes("urgency")) stillNeeded.push("urgency");

  const payload = {
    selected_language: LANGUAGE_NAMES[req.language],
    city: "Bengaluru",
    current_draft: draftForModel,
    still_needed_in_order: stillNeeded,
    last_question_asked_about: req.lastAsked,
    latest_message_low_recognition_confidence: Boolean(req.lowConfidence),
    conversation: req.turns.slice(-16),
  };

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 20000);
  let out: ModelOut;
  try {
    const res = await ai.models.generateContent({
      model: GEMINI_MODEL,
      contents: [{ role: "user", parts: [{ text: JSON.stringify(payload) }] }],
      config: {
        systemInstruction: SYSTEM,
        responseMimeType: "application/json",
        responseJsonSchema: SCHEMA,
        temperature: 0.2,
        abortSignal: controller.signal,
      },
    });
    out = validate(JSON.parse(res.text ?? "{}"));
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    const status = (e as { status?: number })?.status;
    if (status === 429 || /429|RESOURCE_EXHAUSTED|rate/i.test(msg)) throw new AiError(msg, "rate_limited");
    throw new AiError(msg, "failed");
  } finally {
    clearTimeout(timer);
  }

  // Merge: the model can fill or correct fields, never blank them.
  const draft: ComplaintDraft = { ...req.draft, language: req.language };
  if (out.category) draft.category = out.category;
  if (out.description_en) draft.description = out.description_en;
  if (out.locality) draft.locality = out.locality;
  if (out.landmark) draft.landmark = out.landmark;
  if (out.urgency !== "not_specified") draft.urgency = out.urgency;
  else if (req.lastAsked === "urgency" && !out.needs_clarification) draft.urgency = "normal";

  return finalize(req, draft, {
    mode: "gemini",
    intent: out.intent,
    modelReply: out.reply,
    modelSummary: out.summary,
    needsClarification: out.needs_clarification,
  });
}
