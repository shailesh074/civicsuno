/**
 * Strict runtime validation. Nothing from the browser or the LLM is trusted until it passes
 * these schemas.
 */
import { z } from "zod";
import { DEMO_CITY } from "@/lib/constants";
import { detectOffTopic, isMeaningfulDescription } from "@/lib/complaint-engine";

export const LanguageSchema = z.enum(["kn-IN", "hi-IN", "en-IN"]);
export const CategorySchema = z.enum([
  "road_damage",
  "garbage",
  "streetlight",
  "water_leakage",
  "drainage",
]);
export const UrgencySchema = z.enum(["high", "normal", "not_specified"]);
export const AskableFieldSchema = z.enum(["category", "locality", "landmark", "urgency"]);
export const IntentSchema = z.enum(["civic_complaint", "off_topic", "unclear", "cancel"]);

const text = (max: number) => z.string().trim().max(max);
const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .nullish()
    .transform((v) => (v ? v : null));

/** Bengaluru urban area, generously bounded. GPS outside it is dropped, not trusted. */
const lat = z.number().finite().min(12.6).max(13.4).nullish().catch(null).transform((v) => v ?? null);
const lng = z.number().finite().min(77.2).max(78.0).nullish().catch(null).transform((v) => v ?? null);

export const DraftSchema = z.object({
  category: CategorySchema.nullish().catch(null).transform((v) => v ?? null),
  description: optionalText(1500),
  city: z.literal(DEMO_CITY).catch(DEMO_CITY),
  locality: optionalText(120),
  landmark: optionalText(160),
  latitude: lat,
  longitude: lng,
  photo: z.any().transform(() => null), // never accepted by the server
  urgency: UrgencySchema.catch("not_specified"),
  language: LanguageSchema,
});

export const AssistantRequestSchema = z.object({
  language: LanguageSchema,
  turns: z
    .array(z.object({ role: z.enum(["user", "assistant"]), text: text(1000) }))
    .max(40)
    .transform((t) => t.slice(-30)),
  draft: DraftSchema,
  askedFields: z.array(AskableFieldSchema).max(8).catch([]),
  lastAsked: AskableFieldSchema.nullish().catch(null).transform((v) => v ?? null),
  lowConfidence: z.boolean().optional(),
});

/** Gemini structured output. Anything that does not match is rejected, not repaired. */
export const ModelOutputSchema = z.object({
  intent: IntentSchema,
  category: CategorySchema.nullable(),
  description_en: optionalText(600),
  locality: optionalText(120),
  landmark: optionalText(160),
  urgency: UrgencySchema,
  needs_clarification: z.boolean(),
  reply: text(400).min(1),
  summary: optionalText(600),
});
export type ModelOutput = z.infer<typeof ModelOutputSchema>;

/**
 * A complaint the citizen has reviewed and explicitly confirmed. This is the only shape the
 * save and BBMP-submit endpoints accept.
 */
export const ConfirmedComplaintSchema = z
  .object({
    id: z.uuid(),
    intent: z.literal("civic_complaint"),
    category: CategorySchema,
    description: text(1500).refine(isMeaningfulDescription, "Description must describe a civic problem"),
    city: z.literal(DEMO_CITY),
    locality: text(120)
      .min(2, "Locality is required")
      .refine((v) => !detectOffTopic(v), "Locality is not a place"),
    landmark: optionalText(160),
    latitude: lat,
    longitude: lng,
    urgency: UrgencySchema,
    language: LanguageSchema,
    confirmed: z.literal(true, { error: "Explicit confirmation is required" }),
    confirmedAt: z.iso.datetime(),
  })
  .strict();
export type ConfirmedComplaint = z.infer<typeof ConfirmedComplaintSchema>;

export function firstIssue(e: z.ZodError): string {
  const i = e.issues[0];
  return i ? `${i.path.join(".") || "complaint"}: ${i.message}` : "Invalid complaint";
}
