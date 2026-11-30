/**
 * Conversation rules shared by the Gemini engine and the deterministic demo engine.
 * The server is the source of truth for "what is still missing": the model may extract and
 * phrase, but readiness is always computed here.
 */
import { CATEGORY_LABELS, DEMO_CITY } from "@/lib/constants";
import type {
  AskableField,
  AssistantRequest,
  AssistantResponse,
  Category,
  ComplaintDraft,
  Language,
  Urgency,
} from "@/types/complaint";

type L = Record<Language, string>;

// ---------------------------------------------------------------- prompts the assistant speaks

const Q: Record<"category" | "locality" | "landmark" | "both" | "urgencyRoad" | "urgency", L> = {
  category: {
    "en-IN": "What problem would you like to report? For example a pothole, garbage, a broken streetlight or a water leak.",
    "kn-IN": "ನೀವು ಯಾವ ಸಮಸ್ಯೆಯನ್ನು ತಿಳಿಸಲು ಬಯಸುತ್ತೀರಿ? ಉದಾಹರಣೆಗೆ ರಸ್ತೆ ಗುಂಡಿ, ಕಸ, ಬೀದಿ ದೀಪ ಅಥವಾ ನೀರು ಸೋರಿಕೆ.",
    "hi-IN": "आप कौन-सी समस्या बताना चाहते हैं? जैसे सड़क का गड्ढा, कूड़ा, ख़राब स्ट्रीटलाइट या पानी का रिसाव।",
  },
  locality: {
    "en-IN": "Understood. Which area is this in?",
    "kn-IN": "ಅರ್ಥವಾಯಿತು. ಇದು ಯಾವ ಪ್ರದೇಶದಲ್ಲಿದೆ?",
    "hi-IN": "समझ गया। यह किस इलाके में है?",
  },
  both: {
    "en-IN": "Understood. Which area and nearby landmark should I include?",
    "kn-IN": "ಅರ್ಥವಾಯಿತು. ಯಾವ ಪ್ರದೇಶ ಮತ್ತು ಹತ್ತಿರದ ಯಾವ ಹೆಗ್ಗುರುತು ಸೇರಿಸಲಿ?",
    "hi-IN": "समझ गया। कौन-सा इलाका और पास की कौन-सी पहचान जोड़ूँ?",
  },
  landmark: {
    "en-IN": "Thank you. Is there a nearby landmark I should include, like a bus stop, shop or school?",
    "kn-IN": "ಧನ್ಯವಾದಗಳು. ಹತ್ತಿರದ ಹೆಗ್ಗುರುತು ಏನಾದರೂ ಇದೆಯೇ? ಉದಾಹರಣೆಗೆ ಬಸ್ ನಿಲ್ದಾಣ, ಅಂಗಡಿ ಅಥವಾ ಶಾಲೆ.",
    "hi-IN": "धन्यवाद। पास में कोई पहचान है? जैसे बस स्टॉप, दुकान या स्कूल।",
  },
  urgencyRoad: {
    "en-IN": "Is this pothole blocking traffic or causing difficulty for vehicles?",
    "kn-IN": "ಈ ಗುಂಡಿ ವಾಹನ ಸಂಚಾರವನ್ನು ತಡೆಯುತ್ತಿದೆಯೇ ಅಥವಾ ವಾಹನಗಳಿಗೆ ತೊಂದರೆ ಮಾಡುತ್ತಿದೆಯೇ?",
    "hi-IN": "क्या यह गड्ढा ट्रैफ़िक रोक रहा है या वाहनों को दिक्कत दे रहा है?",
  },
  urgency: {
    "en-IN": "Is this urgent or dangerous for people nearby?",
    "kn-IN": "ಇದು ತುರ್ತು ಅಥವಾ ಸುತ್ತಮುತ್ತಲಿನ ಜನರಿಗೆ ಅಪಾಯಕಾರಿಯೇ?",
    "hi-IN": "क्या यह तत्काल है या आसपास के लोगों के लिए ख़तरनाक?",
  },
};

export const PHRASES: Record<
  | "greeting"
  | "greetingCategory"
  | "ready"
  | "didntCatch"
  | "cancel"
  | "confirmPrompt"
  | "notUnderstood"
  | "offTopic"
  | "echo",
  L
> = {
  offTopic: {
    "en-IN": "This application helps report civic problems. Please describe an issue in your area.",
    "kn-IN": "ಈ ಅಪ್ಲಿಕೇಶನ್ ನಾಗರಿಕ ಸಮಸ್ಯೆಗಳನ್ನು ತಿಳಿಸಲು ಮಾತ್ರ. ದಯವಿಟ್ಟು ನಿಮ್ಮ ಪ್ರದೇಶದ ಸಮಸ್ಯೆಯನ್ನು ವಿವರಿಸಿ.",
    "hi-IN": "यह ऐप नागरिक समस्याओं की शिकायत के लिए है। कृपया अपने इलाके की कोई समस्या बताइए।",
  },
  echo: {
    "en-IN": "That sounded like my own voice. Please say your answer again.",
    "kn-IN": "ಅದು ನನ್ನದೇ ಧ್ವನಿಯಂತೆ ಕೇಳಿಸಿತು. ದಯವಿಟ್ಟು ನಿಮ್ಮ ಉತ್ತರವನ್ನು ಮತ್ತೆ ಹೇಳಿ.",
    "hi-IN": "वह मेरी ही आवाज़ जैसा लगा। कृपया अपना जवाब फिर से बोलिए।",
  },
  greeting: {
    "en-IN": "Hi! Tell me what problem you've noticed and where. Just speak naturally.",
    "kn-IN": "ನಮಸ್ಕಾರ! ನೀವು ಗಮನಿಸಿದ ಸಮಸ್ಯೆ ಏನು, ಎಲ್ಲಿ ಎಂದು ಸಹಜವಾಗಿ ಹೇಳಿ.",
    "hi-IN": "नमस्ते! आपने कौन-सी समस्या कहाँ देखी, बस सहज रूप से बताइए।",
  },
  greetingCategory: {
    "en-IN": "Tell me about the {cat} — what is it, and where?",
    "kn-IN": "{cat} ಬಗ್ಗೆ ಹೇಳಿ — ಸಮಸ್ಯೆ ಏನು, ಎಲ್ಲಿ?",
    "hi-IN": "{cat} के बारे में बताइए — समस्या क्या है और कहाँ?",
  },
  ready: {
    "en-IN": "Got it. I have enough information to prepare your complaint. Let me read it back.",
    "kn-IN": "ಸರಿ. ನಿಮ್ಮ ದೂರು ಸಿದ್ಧಪಡಿಸಲು ಬೇಕಾದ ಮಾಹಿತಿ ಸಿಕ್ಕಿದೆ. ಓದಿ ಹೇಳುತ್ತೇನೆ.",
    "hi-IN": "ठीक है। शिकायत तैयार करने के लिए पूरी जानकारी मिल गई। मैं पढ़कर सुनाता हूँ।",
  },
  didntCatch: {
    "en-IN": "Sorry, I didn't catch that clearly. Could you say it again?",
    "kn-IN": "ಕ್ಷಮಿಸಿ, ನನಗೆ ಸರಿಯಾಗಿ ಕೇಳಿಸಲಿಲ್ಲ. ಮತ್ತೊಮ್ಮೆ ಹೇಳುವಿರಾ?",
    "hi-IN": "माफ़ कीजिए, ठीक से सुनाई नहीं दिया। क्या दोबारा कहेंगे?",
  },
  notUnderstood: {
    "en-IN": "I'm not sure I understood. Could you describe the civic problem you want to report?",
    "kn-IN": "ನನಗೆ ಸರಿಯಾಗಿ ಅರ್ಥವಾಗಲಿಲ್ಲ. ನೀವು ತಿಳಿಸಲು ಬಯಸುವ ಸಮಸ್ಯೆಯನ್ನು ವಿವರಿಸುವಿರಾ?",
    "hi-IN": "मैं ठीक से समझ नहीं पाया। आप कौन-सी नागरिक समस्या बताना चाहते हैं, बताइए?",
  },
  cancel: {
    "en-IN": "Okay, I've cancelled this complaint. Nothing was saved.",
    "kn-IN": "ಸರಿ, ಈ ದೂರನ್ನು ರದ್ದುಗೊಳಿಸಿದ್ದೇನೆ. ಏನೂ ಉಳಿಸಿಲ್ಲ.",
    "hi-IN": "ठीक है, यह शिकायत रद्द कर दी। कुछ भी सहेजा नहीं गया।",
  },
  confirmPrompt: {
    "en-IN": "Your complaint is ready. Shall I submit it as a demo complaint? This is a simulation and will not reach BBMP. Say yes to submit, or tap Edit details.",
    "kn-IN": "ನಿಮ್ಮ ದೂರು ಸಿದ್ಧವಾಗಿದೆ. ಇದನ್ನು ಡೆಮೊ ದೂರಾಗಿ ಸಲ್ಲಿಸಲೇ? ಇದು ಅನುಕರಣೆ ಮಾತ್ರ, BBMP ಗೆ ತಲುಪುವುದಿಲ್ಲ. ಸಲ್ಲಿಸಲು ಹೌದು ಎನ್ನಿ, ಅಥವಾ ವಿವರ ತಿದ್ದಿ ಒತ್ತಿ.",
    "hi-IN": "आपकी शिकायत तैयार है। क्या मैं इसे डेमो शिकायत के रूप में भेज दूँ? यह सिर्फ़ सिमुलेशन है, BBMP तक नहीं पहुँचेगी। भेजने के लिए हाँ कहें, या विवरण बदलें दबाएँ।",
  },
};

export function greetingFor(lang: Language, category: Category | null): string {
  if (!category) return PHRASES.greeting[lang];
  return PHRASES.greetingCategory[lang].replace("{cat}", CATEGORY_LABELS[category][lang].toLowerCase());
}

// ---------------------------------------------------------------- slot logic

export function missingFields(d: ComplaintDraft, asked: AskableField[]): AskableField[] {
  const m: AskableField[] = [];
  if (!d.category) m.push("category");
  if (!d.locality) m.push("locality");
  // A landmark is requested once; the citizen may not have one.
  if (!d.landmark && !asked.includes("landmark")) m.push("landmark");
  return m;
}

export function nextFieldToAsk(d: ComplaintDraft, asked: AskableField[]): AskableField | null {
  const missing = missingFields(d, asked);
  if (missing.length) return missing[0];
  if (!d.description) return "category";
  if (d.urgency === "not_specified" && !asked.includes("urgency")) return "urgency";
  return null;
}

export function questionFor(field: AskableField, d: ComplaintDraft, lang: Language): string {
  if (field === "category") return Q.category[lang];
  if (field === "locality") return !d.landmark ? Q.both[lang] : Q.locality[lang];
  if (field === "landmark") return Q.landmark[lang];
  return d.category === "road_damage" ? Q.urgencyRoad[lang] : Q.urgency[lang];
}

/** Final response assembly used by both engines. */
export function finalize(
  req: AssistantRequest,
  draft: ComplaintDraft,
  opts: {
    mode: AssistantResponse["mode"];
    intent: AssistantResponse["intent"];
    modelReply?: string | null;
    modelSummary?: string | null;
    needsClarification?: boolean;
    notice?: string | null;
  },
): AssistantResponse {
  const lang = req.language;

  // Unrelated or meaningless input must never touch complaint data.
  if (opts.intent === "off_topic" || opts.intent === "unclear") {
    const untouched = req.draft;
    const pending = req.lastAsked && req.lastAsked !== "category" ? req.lastAsked : null;
    const base =
      opts.intent === "off_topic"
        ? PHRASES.offTopic[lang]
        : opts.modelReply?.trim() ||
          (pending || req.lowConfidence ? PHRASES.didntCatch[lang] : PHRASES.notUnderstood[lang]);
    const reply =
      opts.intent === "off_topic" && pending ? `${base} ${questionFor(pending, untouched, lang)}` : base;
    return {
      reply,
      draft: untouched,
      missing: missingFields(untouched, req.askedFields),
      nextField: req.lastAsked,
      askedFields: req.askedFields,
      ready: false,
      intent: opts.intent,
      mode: opts.mode,
      summary: null,
      notice: opts.notice ?? null,
    };
  }

  if (opts.intent === "cancel") {
    return {
      reply: PHRASES.cancel[lang],
      draft,
      missing: [],
      nextField: null,
      askedFields: req.askedFields,
      ready: false,
      intent: "cancel",
      mode: opts.mode,
      summary: null,
      notice: opts.notice ?? null,
    };
  }

  const asked = [...req.askedFields];
  const next = nextFieldToAsk(draft, asked);
  const ready = next === null && !opts.needsClarification;

  let reply: string;
  if (opts.needsClarification) {
    reply =
      opts.modelReply?.trim() ||
      ((req.lastAsked && req.lastAsked !== "category") || req.lowConfidence
        ? PHRASES.didntCatch[lang]
        : PHRASES.notUnderstood[lang]);
  } else if (ready) {
    reply = PHRASES.ready[lang];
  } else {
    // Prefer the model's phrasing only when it is asking something; otherwise use the template.
    const mr = opts.modelReply?.trim();
    reply = mr && /[?？]/.test(mr) ? mr : questionFor(next!, draft, lang);
  }

  if (next && !opts.needsClarification && !asked.includes(next)) asked.push(next);

  return {
    reply,
    draft,
    missing: missingFields(draft, asked),
    nextField: ready ? null : next,
    askedFields: asked,
    ready,
    intent: opts.intent,
    mode: opts.mode,
    summary: ready ? opts.modelSummary?.trim() || buildSummary(draft, lang) : null,
    notice: opts.notice ?? null,
  };
}

// ---------------------------------------------------------------- summaries

export function urgencyLabel(u: Urgency, lang: Language): string {
  const map: Record<Urgency, L> = {
    high: { "en-IN": "urgent", "kn-IN": "ತುರ್ತು", "hi-IN": "तत्काल" },
    normal: { "en-IN": "normal", "kn-IN": "ಸಾಮಾನ್ಯ", "hi-IN": "सामान्य" },
    not_specified: { "en-IN": "not specified", "kn-IN": "ತಿಳಿಸಿಲ್ಲ", "hi-IN": "नहीं बताया" },
  };
  return map[u][lang];
}

export function buildSummary(d: ComplaintDraft, lang: Language): string {
  const cat = d.category ? CATEGORY_LABELS[d.category][lang] : "";
  const place = [d.landmark, d.locality, d.city || DEMO_CITY].filter(Boolean).join(", ");
  const desc = (d.description ?? "").trim().replace(/[.।]+$/, "");
  if (lang === "kn-IN") return `${cat}. ಸ್ಥಳ: ${place}. ವಿವರ: ${desc}. ತುರ್ತು: ${urgencyLabel(d.urgency, lang)}.`;
  if (lang === "hi-IN") return `${cat}। स्थान: ${place}। विवरण: ${desc}। तात्कालिकता: ${urgencyLabel(d.urgency, lang)}।`;
  return `${cat}. Location: ${place}. Details: ${desc}. Urgency: ${urgencyLabel(d.urgency, lang)}.`;
}

/** Plain-text complaint the citizen can paste into the official portal. */
export function officialText(d: ComplaintDraft, ref?: string): string {
  const lines = [
    `Category: ${d.category ? CATEGORY_LABELS[d.category]["en-IN"] : "-"}`,
    `Location: ${[d.landmark, d.locality, d.city].filter(Boolean).join(", ")}`,
    `Description: ${d.description ?? "-"}`,
    `Urgency: ${urgencyLabel(d.urgency, "en-IN")}`,
  ];
  if (d.latitude != null && d.longitude != null)
    lines.push(`GPS: ${d.latitude.toFixed(5)}, ${d.longitude.toFixed(5)}`);
  if (ref) lines.push(`(Prepared with CivicSuno, demo ref ${ref})`);
  return lines.join("\n");
}

// ---------------------------------------------------------------- deterministic demo engine

const CATEGORY_KEYWORDS: [Category, string[]][] = [
  ["road_damage", ["pothole", "pot hole", "potholes", "road damage", "broken road", "damaged road", "crater", "gundi", "ಗುಂಡಿ", "ರಸ್ತೆ ಹಾಳ", "ಹಳ್ಳ", "गड्ढा", "गड्ढे", "गड्डा", "सड़क टूट", "टूटी सड़क", "khadda", "gaddha"]],
  ["garbage", ["garbage", "trash", "waste", "rubbish", "dump", "kasa", "ಕಸ", "कूड़ा", "कूड़े", "कचरा", "कचरे", "kachra", "kooda", "kuda"]],
  ["streetlight", ["streetlight", "street light", "street lamp", "lamp post", "light not working", "lights not working", "ಬೀದಿ ದೀಪ", "ದೀಪ", "ಲೈಟ್", "स्ट्रीट लाइट", "स्ट्रीटलाइट", "बत्ती", "लाइट", "batti"]],
  ["drainage", ["drain", "drainage", "sewage", "sewer", "manhole", "gutter", "overflow", "ಚರಂಡಿ", "ಒಳಚರಂಡಿ", "ಮ್ಯಾನ್‌ಹೋಲ್", "नाली", "नाला", "सीवर", "गटर", "naali", "nala", "charandi"]],
  ["water_leakage", ["leak", "leakage", "leaking", "pipe burst", "burst pipe", "water pipe", "water supply", "ಸೋರಿಕೆ", "ಸೋರುತ್ತ", "ಪೈಪ್", "रिसाव", "लीक", "पाइप", "पानी बह"]],
];

const LOCALITIES: [string, string[]][] = [
  ["BTM Layout", ["btm", "b t m", "ಬಿಟಿಎಂ", "बीटीएम"]],
  ["Koramangala", ["koramangala", "ಕೋರಮಂಗಲ", "कोरमंगला"]],
  ["Jayanagar", ["jayanagar", "jaya nagar", "ಜಯನಗರ", "जयनगर"]],
  ["JP Nagar", ["jp nagar", "j p nagar", "ಜೆಪಿ ನಗರ", "ಜೆ.ಪಿ. ನಗರ", "जेपी नगर"]],
  ["Indiranagar", ["indiranagar", "indira nagar", "ಇಂದಿರಾನಗರ", "इंदिरानगर"]],
  ["HSR Layout", ["hsr", "h s r", "ಎಚ್‌ಎಸ್‌ಆರ್", "ಎಚ್ಎಸ್ಆರ್", "एचएसआर"]],
  ["Whitefield", ["whitefield", "ವೈಟ್‌ಫೀಲ್ಡ್", "ವೈಟ್ಫೀಲ್ಡ್", "व्हाइटफ़ील्ड", "व्हाइटफील्ड"]],
  ["Malleshwaram", ["malleshwaram", "malleswaram", "ಮಲ್ಲೇಶ್ವರ", "मल्लेश्वरम"]],
  ["Rajajinagar", ["rajajinagar", "ರಾಜಾಜಿನಗರ", "राजाजीनगर"]],
  ["Basavanagudi", ["basavanagudi", "ಬಸವನಗುಡಿ", "बसवनगुडी"]],
  ["Banashankari", ["banashankari", "ಬನಶಂಕರಿ", "बनशंकरी"]],
  ["Hebbal", ["hebbal", "ಹೆಬ್ಬಾಳ", "हेब्बल"]],
  ["Yelahanka", ["yelahanka", "ಯಲಹಂಕ", "येलहंका"]],
  ["Electronic City", ["electronic city", "ಎಲೆಕ್ಟ್ರಾನಿಕ್ ಸಿಟಿ", "इलेक्ट्रॉनिक सिटी"]],
  ["Marathahalli", ["marathahalli", "ಮಾರತ್ತಹಳ್ಳಿ", "ಮಾರತಹಳ್ಳಿ", "मराठाहल्ली"]],
  ["Bellandur", ["bellandur", "ಬೆಳ್ಳಂದೂರು", "बेलंदूर"]],
  ["Vijayanagar", ["vijayanagar", "ವಿಜಯನಗರ", "विजयनगर"]],
  ["Shivajinagar", ["shivajinagar", "ಶಿವಾಜಿನಗರ", "शिवाजीनगर"]],
  ["Majestic", ["majestic", "ಮೆಜೆಸ್ಟಿಕ್", "मैजेस्टिक"]],
];

const ORDINALS: [string, string[]][] = [
  ["1st", ["1st", "first", "ಮೊದಲ", "ಒಂದನೇ", "1ನೇ", "पहला", "पहले", "फर्स्ट", "फ़र्स्ट"]],
  ["2nd", ["2nd", "second", "ಎರಡನೇ", "2ನೇ", "दूसरा", "दूसरे", "सेकंड", "सेकेंड"]],
  ["3rd", ["3rd", "third", "ಮೂರನೇ", "3ನೇ", "तीसरा", "तीसरे", "थर्ड"]],
  ["4th", ["4th", "fourth", "ನಾಲ್ಕನೇ", "4ನೇ", "चौथा", "चौथे"]],
];
const STAGE_WORDS: [string, string[]][] = [
  ["Stage", ["stage", "ಹಂತ", "ಸ್ಟೇಜ್", "स्टेज", "चरण"]],
  ["Phase", ["phase", "ಫೇಸ್", "फेज", "फ़ेज़"]],
  ["Block", ["block", "ಬ್ಲಾಕ್", "ब्लॉक"]],
];

const NEAR_PREFIX = ["near", "next to", "opposite", "beside", "in front of", "outside", "behind", "close to", "nearby", "ke paas", "ke saamne"];
const NEAR_POSTFIX = ["ಹತ್ತಿರ", "ಬಳಿ", "ಎದುರು", "ಪಕ್ಕ", "ಮುಂದೆ", "ಹಿಂದೆ", "के पास", "पास", "सामने", "बगल", "के पीछे", "नज़दीक", "नजदीक", "hattira", "bali", "eduru", "pakka"];

const HIGH_WORDS = ["danger", "accident", "urgent", "emergency", "blocking", "blocked", "injur", "fell", "fallen", "hazard", "live wire", "very deep", "ಅಪಾಯ", "ಅಪಘಾತ", "ತುರ್ತು", "ಬಿದ್ದ", "ತಡೆ", "खतर", "ख़तर", "दुर्घटना", "हादसा", "तुरंत", "रुक गया", "जाम", "khatar", "apaya"];
const IMPACT_WORDS = ["difficult", "struggl", "trouble", "inconvenien", "problem for", "slow", "smell", "mosquito", "ಕಷ್ಟ", "ತೊಂದರೆ", "ವಾಸನೆ", "परेशान", "दिक्कत", "मुश्किल", "बदबू", "kashta", "tondare", "pareshan", "dikkat"];

const YES_WORDS = ["yes", "yeah", "yep", "yup", "confirm", "correct", "ok", "okay", "sure", "save", "haan", "han", "haa", "ha", "ji", "theek", "houdu", "haudu", "sari", "ಹೌದು", "ಸರಿ", "ಓಕೆ", "ಹೂಂ", "ಹಾಂ", "हाँ", "हां", "जी", "ठीक", "सही", "ओके"];
const NO_WORDS = ["no", "nope", "not", "wrong", "edit", "change", "nahi", "nahin", "illa", "beda", "ಇಲ್ಲ", "ಬೇಡ", "ಬದಲಾಯಿಸ", "ತಪ್ಪು", "नहीं", "नही", "ना", "बदल", "ग़लत", "गलत"];
const CANCEL_WORDS = ["cancel", "never mind", "nevermind", "forget it", "ರದ್ದು", "रद्द", "रहने दो", "rehne do"];

const LATIN = /[a-z]/;

function norm(s: string): string {
  return ` ${s.toLowerCase().replace(/[-_]/g, " ").replace(/\s+/g, " ").trim()} `;
}

function has(text: string, word: string): boolean {
  if (LATIN.test(word)) return new RegExp(`(^|[^a-z])${word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`).test(text);
  return text.includes(word);
}

function hasAny(text: string, words: string[]): boolean {
  return words.some((w) => has(text, w));
}

export function detectYesNo(text: string): "yes" | "no" | null {
  const n = norm(text);
  const tokens = n.trim().split(/[\s,.!।?]+/).filter(Boolean);
  const no = NO_WORDS.some((w) => (w.includes(" ") ? n.includes(w) : tokens.includes(w)));
  const yes = YES_WORDS.some((w) => (w.includes(" ") ? n.includes(w) : tokens.includes(w)));
  if (no && !yes) return "no";
  if (yes && !no) return "yes";
  return null;
}

export function detectCategory(text: string): Category | null {
  const n = norm(text);
  for (const [cat, words] of CATEGORY_KEYWORDS) if (hasAny(n, words)) return cat;
  return null;
}

function detectLocality(text: string): string | null {
  const n = norm(text);
  for (const [name, aliases] of LOCALITIES) {
    if (!hasAny(n, aliases)) continue;
    let suffix = "";
    const numbered = n.match(/(\d{1,2})(?:st|nd|rd|th)?\s*(stage|phase|block|sector)/);
    if (numbered) {
      const k = Number(numbered[1]);
      const sfx = k % 10 === 1 && k !== 11 ? "st" : k % 10 === 2 && k !== 12 ? "nd" : k % 10 === 3 && k !== 13 ? "rd" : "th";
      suffix = ` ${k}${sfx} ${numbered[2][0].toUpperCase()}${numbered[2].slice(1)}`;
    } else {
      for (const [ord, ow] of ORDINALS) {
        if (!hasAny(n, ow)) continue;
        for (const [stage, sw] of STAGE_WORDS) if (hasAny(n, sw)) suffix = ` ${ord} ${stage}`;
      }
    }
    return name + suffix;
  }
  return null;
}

function clauses(text: string): string[] {
  return text
    .split(/[,.;।!?]+|\s+and\s+|\s+ಮತ್ತು\s+|\s+और\s+/i)
    .map((c) => c.trim())
    .filter(Boolean);
}

// Where an English landmark phrase ends ("near the bus stop | is causing…").
const LANDMARK_STOP =
  /\s+(has|have|had|is|are|was|were|isn't|hasn't|for|since|which|that|where|and|but|causing|not|been|it|there|because)\s/i;

function detectLandmark(text: string): string | null {
  for (const c of clauses(text)) {
    const lc = c.toLowerCase();
    for (const p of NEAR_PREFIX) {
      const m = lc.match(new RegExp(`(^|\\s)${p}\\s`));
      if (m && m.index !== undefined) {
        let phrase = c.slice(m.index).trim();
        const stop = phrase.slice(p.length).search(LANDMARK_STOP);
        if (stop >= 0) phrase = phrase.slice(0, p.length + stop);
        return phrase.split(/\s+/).slice(0, 9).join(" ");
      }
    }
    if (NEAR_POSTFIX.some((p) => lc.includes(p))) return c;
  }
  return null;
}

function detectUrgency(text: string): Urgency | null {
  const n = norm(text);
  if (/(not|no|isn'?t|nahi|illa)\s+(\w+\s+)?(urgent|danger|dangerous|emergency)/.test(n)) return "normal";
  if (hasAny(n, HIGH_WORDS)) return "high";
  if (hasAny(n, IMPACT_WORDS)) return "normal";
  return null;
}

function stripLeadIn(s: string): string {
  return s
    .replace(/^(it'?s|it is|this is|the area is|area is|in|at|location is)\s+/i, "")
    .replace(/[.।]+$/, "")
    .trim();
}

// ---------------------------------------------------------------- intent guards

const OFF_TOPIC_WORDS = [
  "joke", "jokes", "weather", "forecast", "temperature", "cricket", "ipl", "match score", "movie", "film",
  "song", "music", "sing", "news", "recipe", "cook", "who are you", "your name", "how are you", "what time",
  "date today", "story", "poem", "translate", "capital of", "stock", "share price", "bitcoin", "horoscope",
  "homework", "chatgpt", "mausam", "chutkula", "gaana",
  "ಜೋಕ್", "ಹವಾಮಾನ", "ಹಾಡು", "ಸಿನಿಮಾ", "ಕ್ರಿಕೆಟ್", "ಕಥೆ", "ನಿನ್ನ ಹೆಸರು", "ನಿಮ್ಮ ಹೆಸರು", "ಸುದ್ದಿ", "ತಮಾಷೆ",
  "चुटकुला", "जोक", "मौसम", "गाना", "फिल्म", "फ़िल्म", "क्रिकेट", "कहानी", "खबर", "ख़बर", "समाचार", "तुम्हारा नाम", "आपका नाम",
];
const FILLER_ONLY = /^(hi|hello|hey|hii+|ok|okay|hmm+|uh+|um+|what|huh|sorry|pardon|test(ing)?|mic test|ನಮಸ್ಕಾರ|ಹಲೋ|ಏನು|नमस्ते|हेलो|हैलो|क्या)[\s.!?।,]*$/i;

/** Letters in any script; ignores punctuation, digits and emoji. */
function letterCount(text: string): number {
  return (text.match(/\p{L}/gu) ?? []).length;
}

/** True for content that is not about a civic problem (jokes, weather, chit-chat…). */
export function detectOffTopic(text: string): boolean {
  const n = norm(text);
  if (!hasAny(n, OFF_TOPIC_WORDS)) return false;
  // "near the movie theatre" or "garbage behind the cricket ground" are still civic.
  return !detectCategory(text) && !detectLocality(text) && !detectLandmark(text);
}

/** Rejects empty, filler-only or garbled speech results. */
export function isMeaningful(text: string): boolean {
  const t = text.trim();
  if (letterCount(t) < 2 || FILLER_ONLY.test(t)) return false;
  const chars = t.replace(/\s/g, "");
  const top = Math.max(...[...new Set(chars)].map((c) => chars.split(c).length - 1));
  return top / chars.length < 0.6;
}

/** A description good enough to file: real words, not chit-chat. Used by server-side validation. */
export function isMeaningfulDescription(text: string | null | undefined): boolean {
  if (!text) return false;
  const t = text.trim();
  const words = t.split(/\s+/).filter(Boolean).length;
  return isMeaningful(t) && letterCount(t) >= 6 && (words >= 2 || letterCount(t) >= 10) && !detectOffTopic(t);
}

/** Rule-based extraction. Only ever copies the citizen's own words into fields. */
export function runDemoEngine(req: AssistantRequest, mode: "demo" | "demo_fallback", notice: string | null): AssistantResponse {
  const draft: ComplaintDraft = { ...req.draft, language: req.language };
  const last = [...req.turns].reverse().find((t) => t.role === "user")?.text.trim() ?? "";

  if (!last || !isMeaningful(last)) return finalize(req, draft, { mode, intent: "unclear", notice });

  const n = norm(last);
  if (hasAny(n, CANCEL_WORDS) && n.trim().split(" ").length <= 5) {
    return finalize(req, draft, { mode, intent: "cancel", notice });
  }
  if (detectOffTopic(last)) return finalize(req, draft, { mode, intent: "off_topic", notice });

  const yn = detectYesNo(last);
  const category = detectCategory(last);
  if (category && (!draft.category || req.lastAsked === "category")) draft.category = category;
  const answeringDetail = req.lastAsked === "locality" || req.lastAsked === "landmark" || req.lastAsked === "urgency";
  // With a category preselected from the home screen, the first real sentence is the description.
  const describes = !!category || (!!draft.category && !answeringDetail && isMeaningfulDescription(last));
  if (describes && !draft.description) draft.description = last;

  const locality = detectLocality(last);
  const landmark = detectLandmark(last);
  if (locality) draft.locality = locality;
  if (landmark) draft.landmark = landmark;

  // Treat a direct answer to the question we just asked as that field's value.
  if (req.lastAsked === "locality" && !locality) {
    const parts = clauses(last);
    const candidate = parts.find((p) => p !== landmark) ?? (landmark ? null : last);
    if (candidate && yn !== "no") draft.locality = stripLeadIn(candidate);
  }
  if (req.lastAsked === "landmark" && !landmark && yn !== "no" && !locality) {
    draft.landmark = stripLeadIn(last);
  }

  const urgency = detectUrgency(last);
  if (urgency) draft.urgency = urgency;
  if (req.lastAsked === "urgency") {
    const answeredLocation = !urgency && !yn && (landmark || locality);
    if (!answeredLocation) {
      // "Yes" to "is it urgent or dangerous?" means urgent, whatever else was said.
      draft.urgency = yn === "no" ? "normal" : yn === "yes" || urgency === "high" ? "high" : "normal";
    }
    const words = last.split(/\s+/).filter(Boolean).length;
    const substantive = (yn === null && words >= 2) || words > 4;
    if (substantive && !answeredLocation && draft.description && !draft.description.includes(last)) {
      draft.description = `${draft.description.replace(/[.।]?\s*$/, ".")} ${last}`;
    }
  }

  const gotSomething = describes || locality || landmark || urgency || answeringDetail;

  // Nothing civic was said and no complaint is in progress: change nothing.
  if (!gotSomething || (!draft.description && draft.category === null)) {
    return finalize(req, req.draft, { mode, intent: "unclear", notice });
  }
  return finalize(req, draft, { mode, intent: "civic_complaint", notice });
}
