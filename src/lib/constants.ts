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
  public_infrastructure: {
    "en-IN": "Damaged public infrastructure",
    "kn-IN": "ಹಾಳಾದ ಸಾರ್ವಜನಿಕ ಸೌಕರ್ಯ",
    "hi-IN": "क्षतिग्रस्त सार्वजनिक ढांचा",
  },
  other: { "en-IN": "Other civic issue", "kn-IN": "ಇತರ ನಾಗರಿಕ ಸಮಸ್ಯೆ", "hi-IN": "अन्य नागरिक समस्या" },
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
 * Where the citizen completes the official submission. CivicSuno has no integration with
 * BBMP / GBA; it only links out.
 *
 * Verified 2026-11-30: Sahaaya 2.0 was merged into the "Namma Bengaluru" platform.
 * https://nammabengaluru.org.in/ loads a Namma Bengaluru citizen login; the legacy
 * bbmp.sahaaya.in host now presents a *.nammabengaluru.org.in certificate and fails in browsers.
 * Override with NEXT_PUBLIC_OFFICIAL_GRIEVANCE_URL if GBA moves the service again.
 */
export const OFFICIAL_GRIEVANCE_URL =
  process.env.NEXT_PUBLIC_OFFICIAL_GRIEVANCE_URL || "https://nammabengaluru.org.in/";
export const OFFICIAL_GRIEVANCE_NAME = "BBMP Sahaaya 2.0 / Namma Bengaluru";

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
