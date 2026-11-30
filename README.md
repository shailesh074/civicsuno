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

The citizen can correct any field, then explicitly submits a **demo complaint**. The submission is **simulated**: CivicSuno
validates it on the server, de-duplicates it and returns a `CS-DEMO-XXXXXX` reference. **Nothing is sent to BBMP.**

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
storage adapter ─────────── confirmed draft ─────► POST /api/complaints (simulated, idempotent) → Supabase if configured
  └─ localStorage (My complaints, always)
Submission is SIMULATED: no BBMP API integration exists or is claimed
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

## Quick start with Docker (for evaluators)

Requirements: Docker with Compose v2 (Docker Desktop on Windows/macOS) and internet access during the build
(npm packages and Google Fonts are downloaded). **No API keys and no `.env` file are needed.**

```bash
git clone https://github.com/shailesh074/civicsuno.git
cd civicsuno
docker compose up --build
```

Open **http://localhost:3000**. To use another host port: `CIVICSUNO_PORT=8080 docker compose up --build`
(PowerShell: `$env:CIVICSUNO_PORT=8080; docker compose up --build`). Stop with `Ctrl+C`, or
`docker compose down` if started with `-d`.

What you get without any keys:

- The full app: home screen, voice/typed conversation, review, confirmation, simulated submission, My Complaints.
- The assistant runs CivicSuno's **rule-based engine**, labelled in the UI as “Demo mode · rule-based (no AI)”.
  `GET /api/assistant` returns `{"engine":"demo"}`.
- Complaints are stored in the browser (localStorage); the submission is simulated and never sent to BBMP.

Optional settings (see `.env.example`): create a `.env` file next to `docker-compose.yml`, or pass variables on the
command line. `GEMINI_API_KEY` switches the assistant to Gemini (with automatic fallback to the rule engine);
`SUPABASE_URL` + `SUPABASE_SERVICE_ROLE_KEY` enable central storage.

Voice notes: use Chrome or Edge. Browsers only allow the microphone on `https://` or `http://localhost`, so open the
app as `localhost` on the machine running Docker. On another device via a LAN IP the microphone is blocked and the
app falls back to the typing box.

## Local setup (without Docker)

Node.js 22 or newer (developed on Node 26; the Docker image uses Node 24).

```bash
npm ci
cp .env.example .env.local   # optional: add GEMINI_API_KEY / Supabase
npm run dev                  # http://localhost:3000
```

Use **Chrome or Edge** for voice input (Web Speech API). On Android Chrome, Kannada and Hindi recognition work
best. Text-to-speech uses the voices installed on the device; when no Kannada/Hindi voice is installed, replies
are shown as text and the UI says so.

### Environment variables

| Variable | Required | Purpose |
| --- | --- | --- |
| `CIVICSUNO_PORT` | No | Docker Compose host port. Default `3000` (maps `3000:3000`). |
| `GEMINI_API_KEY` | No | Enables Gemini. Without it the rule-based demo engine runs (labelled “Demo mode”). |
| `GEMINI_MODEL` | No | Defaults to `gemini-3.8-flash`. |
| `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` | No | Server-side only. Stores demo submissions. Run `supabase/schema.sql` first. Without them, records stay in the browser. |
| `NEXT_PUBLIC_OFFICIAL_APP_URL` | No | Optional link to the official BBMP app. |

### Deploying to Vercel

Import the repo, add the variables above in Project → Settings → Environment Variables, deploy. No secrets are
read by client code; only `NEXT_PUBLIC_OFFICIAL_APP_URL` is public.

## Demo scope: simulated submission

CivicSuno does **not** submit to BBMP. We found no published, authorised API for third-party grievance apps
(searched Nov 2026; to be confirmed with BBMP IT), so the demo ends with a clearly labelled simulated submission. The success screen and
My Complaints say "Simulated — not submitted to BBMP". An optional button opens the official
[Namma Bengaluru (Sahaaya 2.0) app](https://play.google.com/store/apps/details?id=com.nammabengaluruNew.org).
A real integration would need BBMP-authorised API access (contact listed on the app: dcio-it@bbmp.gov.in).

## Tests

```bash
npm test     # vitest: engine + intent guard, Zod validation, submission idempotency, speech sessions, AI fallback
```

## Limitations

- Browser speech recognition quality for Kannada/Hindi varies by browser and device; desktop Chrome sends audio
  to Google's servers and needs a connection. The recognizer is behind an interface so a server-side engine
  (e.g. Sarvam AI) can replace it.
- The rule-based demo engine understands common phrasings and ~20 Bengaluru localities; anything else is taken
  verbatim from the citizen's answer to the specific question asked. In demo mode descriptions stay in the
  language spoken (Gemini mode writes an English description for the official form).
- No authentication: “My complaints” is per device. Photos never leave the device.
- Demo references (`CS-DEMO-XXXXXX`) are derived from the complaint ID; they are not official IDs.

## Safety

CivicSuno never asks for OTPs, passwords, UPI PINs or ID numbers, never invents locations or official IDs,
saves only after explicit confirmation, and makes GPS strictly optional.

## Screenshots

_Add screenshots of Home, Voice assistant, Review and Confirmation here._
