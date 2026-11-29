# CivicSuno — report civic problems by voice

**By Bharatverse · Scaler × Wispr Flow Build for Bharat · Theme: Public Infrastructure & Civic Services**

> Your city. Your voice. Your change.

CivicSuno is a voice-first, multilingual civic grievance assistant for Bengaluru. A citizen taps the mic and
describes a problem in **Kannada, Hindi or English**. CivicSuno asks only for what's missing, builds a
structured complaint, reads it back for confirmation, saves a draft and hands the citizen off to the official
BBMP grievance platform.

## The problem

Filing a civic complaint today means finding the right portal, navigating categories, filling forms, typing a
description and pinning a location — in English, on a small screen. That shuts out the people who most need
it: elderly citizens, people more comfortable speaking Kannada or Hindi, and anyone less confident with forms.

## The solution

CivicSuno replaces the form with a conversation:

| Citizen says | CivicSuno does |
| --- | --- |
| “ನಮ್ಮ ಏರಿಯಾದಲ್ಲಿ ರಸ್ತೆ ಮೇಲೆ ದೊಡ್ಡ ಗುಂಡಿ ಇದೆ” | Detects a pothole (road damage), asks for area and landmark |
| “ಬಿಟಿಎಂ ಎರಡನೇ ಹಂತ, ಬಸ್ ನಿಲ್ದಾಣದ ಹತ್ತಿರ” | Extracts *BTM Layout 2nd Stage* + landmark, asks about impact |
| “ವಾಹನಗಳಿಗೆ ತೊಂದರೆ ಆಗುತ್ತಿದೆ” | Sets urgency, reads the complaint back, asks for a spoken “yes” |

The citizen can correct any field, confirm, get a demo reference (`CS-DEMO-001`), copy the complaint text,
and continue to the official platform to submit it.

## Features

- **Voice-first journey**: speech recognition → AI follow-ups → spoken replies → hands-free turn taking → spoken
  read-back → voice confirmation (“ಹೌದು / हाँ / yes”).
- **Three languages** (kn-IN, hi-IN, en-IN), switchable at any time, including code-mixed speech.
- **Never silently submits a misheard transcript**: every recognised utterance is shown and editable, sent after
  a visible 3-second countdown — or held for review when recognition confidence is low.
- **Asks one question at a time, only for missing fields** (category → area → landmark → urgency).
- **Live structured extraction** panel with the JSON the engine builds.
- **Editable review screen** with optional photo (downscaled, kept on device) and optional GPS.
- **Honest handoff**: drafts are clearly labelled as CivicSuno demo records, never as official submissions.
- **Always usable**: typed fallback when the browser lacks speech recognition or the mic is blocked; rule-based
  engine when no AI key is set or the AI is rate-limited; local storage when Supabase isn't configured.

## Architecture

```
Browser (Next.js client)                          Server (Next.js route handlers)
───────────────────────────────                   ───────────────────────────────────────
useSpeechRecognition ── SpeechRecognizer iface    POST /api/assistant
  └─ Web Speech API (swap for Sarvam AI later)      ├─ Gemini (@google/genai, JSON schema output)
useSpeechSynthesis ── SpeechSynthesis               │    └─ on error / 429 → rule-based fallback
VoiceAssistant (state machine)  ───── turns ─────►  ├─ rule-based demo engine (no key)
  idle → listening → processing → asking_question   └─ complaint-engine: slot rules decide what's
  → awaiting_user_response → reviewing                 still missing (the model never decides readiness)
  → awaiting_confirmation → saved | error
storage adapter ─────────── confirmed draft ─────► POST /api/complaints → Supabase REST (insert-only RLS)
  └─ localStorage (My complaints, always)
Official handoff: link to the configured BBMP grievance URL (no API integration exists or is claimed)
```

Key files:

- `src/components/voice/VoiceAssistant.tsx` — conversation state machine and UI
- `src/lib/complaint-engine.ts` — slot-filling rules, prompts in 3 languages, rule-based extractor
- `src/lib/ai.ts` — server-only Gemini call with JSON-schema output and validation
- `src/lib/speech.ts`, `src/hooks/useSpeech*.ts` — swappable speech services
- `src/lib/storage.ts`, `src/app/api/complaints/route.ts`, `supabase/schema.sql` — persistence

## Tech stack

Next.js 16 (App Router) · TypeScript · Tailwind CSS 4 · Lucide icons · Web Speech API · SpeechSynthesis ·
Gemini via `@google/genai` · Supabase (PostgREST) · Vercel.
Built with **Wispr Flow** as the team's voice-dictation tool for prompting and coding (it is a developer tool,
not a runtime dependency of CivicSuno).

## Local setup

```bash
npm install
cp .env.example .env.local   # optional: add GEMINI_API_KEY / Supabase
npm run dev                  # http://localhost:3000
```

Use **Chrome or Edge** for voice input (Web Speech API). On Android Chrome, Kannada and Hindi recognition work
best. Text-to-speech uses the voices installed on the device; when no Kannada/Hindi voice is installed, replies
are shown as text and the UI says so.

### Environment variables

| Variable | Required | Purpose |
| --- | --- | --- |
| `GEMINI_API_KEY` | No | Enables Gemini. Without it the rule-based demo engine runs (labelled “Demo mode”). |
| `GEMINI_MODEL` | No | Defaults to `gemini-3.8-flash`. |
| `SUPABASE_URL`, `SUPABASE_KEY` | No | Server-side only. Stores confirmed drafts. Run `supabase/schema.sql` first. |
| `NEXT_PUBLIC_OFFICIAL_GRIEVANCE_URL` | No | Official handoff destination. Defaults to `https://nammabengaluru.org.in/`. |

### Deploying to Vercel

Import the repo, add the variables above in Project → Settings → Environment Variables, deploy. No secrets are
read by client code; only `NEXT_PUBLIC_OFFICIAL_GRIEVANCE_URL` is public.

## Official handoff

The intended destination is **BBMP Sahaaya 2.0**, which has been merged into the **Namma Bengaluru**
platform. As of 30 Nov 2026, `https://nammabengaluru.org.in/` loads a Namma Bengaluru citizen login, and the
legacy `bbmp.sahaaya.in` host presents a `*.nammabengaluru.org.in` certificate and fails in browsers. The
destination is configurable because Greater Bengaluru Authority is consolidating grievance systems.

CivicSuno **does not** submit to BBMP/GBA. No public third-party submission API is used or claimed. The citizen
copies the prepared text and completes the submission on the official platform, which issues the official
complaint number.

## Limitations

- Browser speech recognition quality for Kannada/Hindi varies by browser and device; desktop Chrome sends audio
  to Google's servers and needs a connection. The recognizer is behind an interface so a server-side engine
  (e.g. Sarvam AI) can replace it.
- The rule-based demo engine understands common phrasings and ~20 Bengaluru localities; anything else is taken
  verbatim from the citizen's answer to the specific question asked. In demo mode descriptions stay in the
  language spoken (Gemini mode writes an English description for the official form).
- No authentication: “My complaints” is per device. Photos never leave the device.
- Demo references (`CS-DEMO-###`) are local counters, not official IDs.

## Safety

CivicSuno never asks for OTPs, passwords, UPI PINs or ID numbers, never invents locations or official IDs,
saves only after explicit confirmation, and makes GPS strictly optional.

## Screenshots

_Add screenshots of Home, Voice assistant, Review and Confirmation here._
