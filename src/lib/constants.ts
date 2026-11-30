import type { Category, ComplaintDraft, Language } from "@/types/complaint";

export const DEMO_CITY = "Bengaluru";

export const LANGUAGES: { code: Language; native: string; english: string; short: string }[] = [
  { code: "kn-IN", native: "ಕನ್ನಡ", english: "Kannada", short: "ಕ" },
  { code: "hi-IN", native: "हिन्दी", english: "Hindi", short: "हि" },
  { code: "en-IN", native: "English", english: "English", short: "En" },
];

export const CATEGORY_LABELS: Record<Category, Record<Language, string>> = {
  road_damage: { "en-IN": "Road damage / pothole", "kn-IN": "ರಸ್ತೆ ಹಾನಿ / ಗುಂಡಿ", "hi-IN": "सड़क क्षति / गड्ढा" },
  garbage: { "en-IN": "Garbage accumulation", "kn-IN": "ಕಸ ಸಂಗ್ರಹ", "hi-IN": "कूड़े का ढेर" },
  streetlight: { "en-IN": "Broken streetlight", "kn-IN": "ಬೀದಿ ದೀಪ ದೋಷ", "hi-IN": "ख़राब स्ट्रीटलाइट" },
  water_leakage: { "en-IN": "Water leakage", "kn-IN": "ನೀರು ಸೋರಿಕೆ", "hi-IN": "पानी का रिसाव" },
  drainage: { "en-IN": "Drainage problem", "kn-IN": "ಚರಂಡಿ ಸಮಸ್ಯೆ", "hi-IN": "नाली की समस्या" },
};

export const CATEGORIES = Object.keys(CATEGORY_LABELS) as Category[];

/** The four shortcuts shown on the home screen. */
export const HOME_SHORTCUTS: { id: "roads" | "garbage" | "lights" | "water"; category: Category }[] = [
  { id: "roads", category: "road_damage" },
  { id: "garbage", category: "garbage" },
  { id: "lights", category: "streetlight" },
  { id: "water", category: "drainage" },
];

/**
 * Optional link to the official BBMP grievance app (verified on Google Play, 2026-11-30:
 * "Namma Bengaluru (Sahaaya 2.0)", publisher Bruhat Bengaluru Mahanagara Palike).
 * CivicSuno does not submit to it; the demo submission is simulated.
 */
export const OFFICIAL_APP_URL =
  process.env.NEXT_PUBLIC_OFFICIAL_APP_URL ||
  "https://play.google.com/store/apps/details?id=com.nammabengaluruNew.org";
export const OFFICIAL_APP_NAME = "BBMP Sahaaya 2.0";

export function emptyDraft(language: Language): ComplaintDraft {
  return {
    category: null,
    description: null,
    city: DEMO_CITY,
    locality: null,
    landmark: null,
    latitude: null,
    longitude: null,
    photo: null,
    urgency: "not_specified",
    language,
  };
}
