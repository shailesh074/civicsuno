export type Language = "kn-IN" | "hi-IN" | "en-IN";

export type Category =
  | "road_damage"
  | "garbage"
  | "streetlight"
  | "water_leakage"
  | "drainage"
  | "public_infrastructure"
  | "other";

export type Urgency = "high" | "normal" | "not_specified";

/** Fields the assistant may ask the citizen about, in the order it asks them. */
export type AskableField = "category" | "locality" | "landmark" | "urgency";

export interface ComplaintDraft {
  category: Category | null;
  /** What the citizen described, in their words or an English rendering of them. */
  description: string | null;
  city: string;
  locality: string | null;
  landmark: string | null;
  latitude: number | null;
  longitude: number | null;
  /** Downscaled JPEG data URL. Stays on this device only. */
  photo: string | null;
  urgency: Urgency;
  language: Language;
}

export type ComplaintStatus = "draft_saved";

export interface SavedComplaint extends ComplaintDraft {
  id: string;
  demoReferenceId: string;
  status: ComplaintStatus;
  createdAt: string;
  storedIn: "supabase" | "this_device";
}

export interface ChatTurn {
  role: "user" | "assistant";
  text: string;
}

export interface AssistantRequest {
  language: Language;
  turns: ChatTurn[];
  draft: ComplaintDraft;
  askedFields: AskableField[];
  lastAsked: AskableField | null;
  /** Set when the speech engine reported low confidence for the latest utterance. */
  lowConfidence?: boolean;
}

export type EngineMode = "gemini" | "demo" | "demo_fallback";

export interface AssistantResponse {
  reply: string;
  draft: ComplaintDraft;
  missing: AskableField[];
  nextField: AskableField | null;
  askedFields: AskableField[];
  ready: boolean;
  intent: "report" | "cancel" | "unclear";
  mode: EngineMode;
  /** Short read-back of the complaint in the citizen's language (present when ready). */
  summary: string | null;
  notice: string | null;
}
