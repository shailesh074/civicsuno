/** Server-side only: Gemini-backed complaint understanding. Never import from client code. */
import { GoogleGenAI } from "@google/genai";
import { CATEGORIES } from "@/lib/constants";
import { detectOffTopic, finalize, isMeaningful, missingFields } from "@/lib/complaint-engine";
import { ModelOutputSchema, type ModelOutput } from "@/lib/schemas";
import type { AssistantRequest, AssistantResponse, ComplaintDraft } from "@/types/complaint";

export const GEMINI_MODEL = process.env.GEMINI_MODEL || "gemini-3.8-flash";

export function geminiConfigured(): boolean {
  return Boolean(process.env.GEMINI_API_KEY);
}

const LANGUAGE_NAMES = { "kn-IN": "Kannada", "hi-IN": "Hindi", "en-IN": "Indian English" } as const;

const SYSTEM = `You are CivicSuno, a voice assistant that helps citizens of Bengaluru, India prepare a civic grievance (potholes/road damage, garbage, broken streetlights, water leakage, drainage).

You receive the conversation so far (speech-recognition transcripts, which may contain recognition errors and code-mixed Kannada/Hindi/English), the current complaint draft, and which fields are still needed.

First classify the LATEST user message:
- "civic_complaint": it describes a civic problem, or answers the question about the complaint that was just asked (area, landmark, impact).
- "off_topic": anything unrelated to reporting a civic problem (jokes, weather, news, general questions, chit-chat). For off_topic return every field as null and do not change the complaint.
- "unclear": empty, garbled, or impossible to interpret.
- "cancel": the citizen wants to stop or cancel.

Rules for civic_complaint:
- Extract only what the citizen actually said. NEVER invent or guess a locality, landmark, or detail. If a field was not stated, return null for it.
- Do not assume every complaint is a pothole. Pick the category that matches what was said. If it is a civic issue outside these categories, set intent="off_topic" and politely say this demo handles roads, garbage, streetlights, water and drainage.
- "description_en": a concise, factual English description of the problem written from the citizen's words (1-2 sentences), suitable for an official grievance form. Include impact the citizen mentioned. Return null if nothing describes the problem yet.
- "locality": the area/neighbourhood name in Latin script as commonly written (e.g. "BTM Layout 2nd Stage"). "landmark": a nearby reference point, in Latin script (e.g. "Near the bus stop").
- "urgency": "high" if the citizen says it is dangerous, blocking traffic, caused accidents or is an emergency; "normal" if they describe an inconvenience; otherwise "not_specified".
- If the message looks misheard, set needs_clarification=true and in "reply" politely ask them to repeat.
- "reply": what you will SAY next, in the citizen's selected language and its native script (Kannada script for Kannada, Devanagari for Hindi). Ask exactly ONE short question about the first still-needed field. Under 25 words, warm and plain, suitable for text-to-speech. No markdown or emojis.
- If nothing is still needed after your extraction, "reply" should say you have enough information, and "summary" must be a 1-3 sentence read-back of the complaint in the selected language (category, location, description, urgency).
- Never claim the complaint has been submitted to BBMP or any government body. Never ask for OTPs, passwords, UPI PINs, phone numbers or ID numbers.`;

const SCHEMA = {
  type: "object",
  properties: {
    intent: { type: "string", enum: ["civic_complaint", "off_topic", "unclear", "cancel"] },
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

export class AiError extends Error {
  constructor(
    message: string,
    public kind: "rate_limited" | "invalid_output" | "failed",
  ) {
    super(message);
  }
}

export async function runGeminiEngine(req: AssistantRequest): Promise<AssistantResponse> {
  const last = [...req.turns].reverse().find((t) => t.role === "user")?.text ?? "";
  // Deterministic guards run first: they are cheap, and they cannot be talked out of it.
  if (!isMeaningful(last)) return finalize(req, req.draft, { mode: "gemini", intent: "unclear" });
  if (detectOffTopic(last)) return finalize(req, req.draft, { mode: "gemini", intent: "off_topic" });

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
  let raw: string;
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
    raw = res.text ?? "";
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    const status = (e as { status?: number })?.status;
    if (status === 429 || /429|RESOURCE_EXHAUSTED|rate/i.test(msg)) throw new AiError(msg, "rate_limited");
    throw new AiError(msg, "failed");
  } finally {
    clearTimeout(timer);
  }

  let out: ModelOutput;
  try {
    out = ModelOutputSchema.parse(JSON.parse(raw));
  } catch (e) {
    throw new AiError(`Model output failed validation: ${e instanceof Error ? e.message : e}`, "invalid_output");
  }

  if (out.intent !== "civic_complaint") {
    return finalize(req, req.draft, {
      mode: "gemini",
      intent: out.intent,
      modelReply: out.intent === "unclear" ? out.reply : null,
    });
  }

  // Merge: the model can fill or correct fields, never blank them.
  const draft: ComplaintDraft = { ...req.draft, language: req.language };
  if (out.category) draft.category = out.category;
  if (out.description_en) draft.description = out.description_en;
  if (out.locality) draft.locality = out.locality;
  if (out.landmark) draft.landmark = out.landmark;
  if (out.urgency !== "not_specified") draft.urgency = out.urgency;
  else if (req.lastAsked === "urgency" && !out.needs_clarification) draft.urgency = "normal";

  // A "complaint" with no category and no description yet is not a complaint.
  if (!draft.category && !draft.description) {
    return finalize(req, req.draft, { mode: "gemini", intent: "unclear", modelReply: out.reply });
  }

  return finalize(req, draft, {
    mode: "gemini",
    intent: "civic_complaint",
    modelReply: out.reply,
    modelSummary: out.summary,
    needsClarification: out.needs_clarification,
  });
}
