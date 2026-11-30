"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { AlertTriangle, Check, Keyboard, RotateCcw, Send, Sparkles, Square, Volume2, WifiOff } from "lucide-react";
import { useApp } from "@/components/layout/AppProvider";
import { LanguageSwitcher } from "@/components/layout/LanguageSwitcher";
import { LogoMark } from "@/components/layout/Logo";
import { MicButton, type MicVisual } from "@/components/voice/MicButton";
import { Waveform } from "@/components/voice/Waveform";
import { ComplaintReview, reviewErrors } from "@/components/complaints/ComplaintReview";
import { ComplaintSaved } from "@/components/complaints/ComplaintSaved";
import { useSpeechRecognition } from "@/hooks/useSpeechRecognition";
import { useSpeechSynthesis } from "@/hooks/useSpeechSynthesis";
import { buildSummary, detectYesNo, greetingFor, PHRASES } from "@/lib/complaint-engine";
import { CATEGORY_LABELS, emptyDraft, LANGUAGES } from "@/lib/constants";
import { t } from "@/lib/i18n";
import type { RecognitionErrorKind } from "@/lib/speech";
import { SubmitError, submitDemoComplaint } from "@/lib/storage";
import type {
  AskableField,
  AssistantResponse,
  Category,
  ChatTurn,
  ComplaintDraft,
  EngineMode,
  Language,
  SavedComplaint,
} from "@/types/complaint";

/** Conversation state machine. */
type Status =
  | "idle"
  | "listening"
  | "processing"
  | "awaiting_response"
  | "speaking"
  | "awaiting_user_confirmation"
  | "saving"
  | "submitted"
  | "error";
type Phase = "conversation" | "review" | "saved";
type Purpose = "answer" | "confirm";

const LOW_CONFIDENCE = 0.6;
const AUTO_SEND_SECONDS = 3;

function recognitionMessage(kind: RecognitionErrorKind, lang: Language): string {
  const name = LANGUAGES.find((l) => l.code === lang)?.english ?? "this language";
  switch (kind) {
    case "not-allowed":
      return "Microphone access is blocked. Allow the microphone in your browser's site settings, or type your complaint below.";
    case "audio-capture":
      return "No microphone was found. You can type your complaint below.";
    case "network":
      return "Voice recognition needs an internet connection. Check your connection, or type below.";
    case "language-not-supported":
      return `This browser can't recognise ${name} speech. Try Chrome on Android, switch language, or type below.`;
    case "unsupported":
      return "This browser doesn't support voice input. Use Chrome or Edge for voice — or type your complaint below.";
    default:
      return "Something went wrong with voice input. Tap the mic to try again, or type below.";
  }
}

const normText = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();

/** True when the recogniser most likely picked up the assistant's own spoken reply. */
function isEcho(heard: string, lastAssistant: string): boolean {
  const h = normText(heard);
  const a = normText(lastAssistant);
  if (h.length < 12 || !a) return false;
  return a.includes(h) || h.includes(a.slice(0, Math.min(40, a.length)));
}

export function VoiceAssistant() {
  const app = useApp();
  const lang = app.language;
  const rec = useSpeechRecognition();
  const tts = useSpeechSynthesis();

  const [phase, setPhase] = useState<Phase>("conversation");
  const [status, setStatus] = useState<Status>("idle");
  const [turns, setTurns] = useState<ChatTurn[]>([]);
  const [draft, setDraft] = useState<ComplaintDraft>(() => emptyDraft(lang));
  const [asked, setAsked] = useState<AskableField[]>([]);
  const [lastAsked, setLastAsked] = useState<AskableField | null>(null);
  const [heard, setHeard] = useState<{ text: string; confidence: number | null; appended: boolean } | null>(null);
  const [countdown, setCountdown] = useState<number | null>(null);
  const [mode, setMode] = useState<EngineMode | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [typing, setTyping] = useState(false);
  const [typed, setTyped] = useState("");
  const [handsFree, setHandsFree] = useState(true);
  const [saved, setSaved] = useState<SavedComplaint | null>(null);
  const [confirmHeard, setConfirmHeard] = useState<string | null>(null);
  const [online, setOnline] = useState(true);

  const gen = useRef(0); // bumps on reset; stale async flows check it and bail
  const interrupted = useRef(false);
  const savingRef = useRef(false);
  const silentRetries = useRef(0);
  const complaintId = useRef("");
  const scroller = useRef<HTMLDivElement>(null);

  // Latest values for async flows.
  const latest = useRef({ lang, draft, turns, asked, lastAsked, handsFree, phase, typing, heard });
  useEffect(() => {
    latest.current = { lang, draft, turns, asked, lastAsked, handsFree, phase, typing, heard };
  });

  // ------------------------------------------------------------------ speech helpers
  /** Speak, with the mic off. Resolves true if it finished without being interrupted. */
  const say = useCallback(
    async (text: string) => {
      rec.abort(); // never listen while the assistant is talking
      interrupted.current = false;
      setStatus("speaking");
      await tts.speak(text, latest.current.lang);
      return !interrupted.current;
    },
    [rec, tts],
  );

  const stopSpeaking = useCallback(() => {
    interrupted.current = true;
    tts.stop();
  }, [tts]);

  const onHeardRef = useRef<(text: string, conf: number | null, purpose: Purpose) => void>(() => {});

  const listen = useCallback(
    (purpose: Purpose) => {
      if (!rec.supported) {
        setTyping(true);
        setProblem(recognitionMessage("unsupported", latest.current.lang));
        return;
      }
      interrupted.current = true;
      tts.stop();
      setProblem(null);
      setCountdown(null); // keep any unsent transcript; new speech is appended to it
      if (purpose === "answer") setStatus("listening");
      else setConfirmHeard(null);
      rec.start(latest.current.lang, (text, conf) => onHeardRef.current(text, conf, purpose));
    },
    [rec, tts],
  );

  // ------------------------------------------------------------------ flow
  const begin = useCallback(
    async (category: Category | null, autostart: boolean) => {
      const my = ++gen.current;
      const L = latest.current;
      rec.abort();
      tts.stop();
      savingRef.current = false;
      silentRetries.current = 0;
      const d: ComplaintDraft = {
        ...emptyDraft(L.lang),
        category,
        locality: app.locality.trim() || null,
        latitude: app.coords?.latitude ?? null,
        longitude: app.coords?.longitude ?? null,
      };
      const greet = greetingFor(L.lang, category);
      setPhase("conversation");
      setDraft(d);
      setTurns([{ role: "assistant", text: greet }]);
      setAsked([]);
      setLastAsked(null);
      setHeard(null);
      setCountdown(null);
      setProblem(null);
      setNotice(null);
      setSaved(null);
      setTyped("");
      setStatus("idle");
      if (!autostart) return;
      const finished = await say(greet);
      if (gen.current !== my) return;
      setStatus("awaiting_response");
      if (finished) listen("answer");
    },
    [app.coords, app.locality, listen, rec, say, tts],
  );

  const readBack = useCallback(
    async (d: ComplaintDraft, summary: string | null, my: number) => {
      const L = latest.current;
      const finished = await say(`${summary ?? buildSummary(d, L.lang)} ${PHRASES.confirmPrompt[L.lang]}`);
      if (gen.current !== my || latest.current.phase !== "review") return;
      setStatus("awaiting_user_confirmation");
      if (finished && latest.current.handsFree && rec.supported) listen("confirm");
    },
    [listen, rec.supported, say],
  );

  const send = useCallback(
    async (raw: string, lowConfidence: boolean) => {
      const text = raw.trim();
      if (!text) return;
      const my = gen.current;
      const L = latest.current;
      setHeard(null);
      setCountdown(null);
      setTyped("");
      setProblem(null);
      silentRetries.current = 0;
      // Append: the whole conversation is kept and sent with every turn.
      const newTurns: ChatTurn[] = [...L.turns, { role: "user", text }];
      setTurns(newTurns);
      setStatus("processing");

      let data: AssistantResponse;
      try {
        const res = await fetch("/api/assistant", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            language: L.lang,
            turns: newTurns,
            draft: { ...L.draft, photo: null },
            askedFields: L.asked,
            lastAsked: L.lastAsked,
            lowConfidence,
          }),
        });
        if (!res.ok) throw new Error(String(res.status));
        data = (await res.json()) as AssistantResponse;
      } catch {
        if (gen.current !== my) return;
        setTurns(L.turns);
        setHeard({ text, confidence: null, appended: false });
        setStatus("error");
        setProblem(
          navigator.onLine
            ? "CivicSuno couldn't process that just now. Your words are kept below — tap Send to try again."
            : "You're offline. Reconnect, then tap Send — your words are kept below.",
        );
        return;
      }
      if (gen.current !== my) return;

      // Off-topic / unclear replies come back with the draft unchanged.
      const nextDraft: ComplaintDraft = {
        ...data.draft,
        photo: L.draft.photo,
        latitude: L.draft.latitude,
        longitude: L.draft.longitude,
      };
      setMode(data.mode);
      setNotice(data.notice);
      setDraft(nextDraft);
      setAsked(data.askedFields);
      setLastAsked(data.nextField);
      setTurns([...newTurns, { role: "assistant", text: data.reply }]);

      if (data.intent === "cancel") {
        await say(data.reply);
        if (gen.current === my) void begin(null, false);
        return;
      }

      if (data.ready) {
        const finished = await say(data.reply);
        if (gen.current !== my) return;
        complaintId.current = crypto.randomUUID();
        setPhase("review");
        latest.current.phase = "review";
        if (finished) await readBack(nextDraft, data.summary, my);
        else setStatus("awaiting_user_confirmation");
        return;
      }

      const finished = await say(data.reply);
      if (gen.current !== my || latest.current.phase !== "conversation") return;
      setStatus("awaiting_response");
      if (finished && latest.current.handsFree && !latest.current.typing && rec.supported) listen("answer");
    },
    [begin, listen, readBack, rec.supported, say],
  );

  const confirmSubmit = useCallback(async () => {
    const d = latest.current.draft;
    if (savingRef.current || reviewErrors(d).length) return; // duplicate-click guard
    savingRef.current = true;
    setStatus("saving");
    setProblem(null);
    rec.abort();
    stopSpeaking();
    try {
      const s = await submitDemoComplaint(d, complaintId.current || crypto.randomUUID(), new Date().toISOString());
      setSaved(s);
      setStatus("submitted");
      await new Promise((r) => setTimeout(r, 900)); // let the "Demo complaint created" button register
      setPhase("saved");
      window.scrollTo({ top: 0, behavior: "smooth" });
      void say(`${t(latest.current.lang, "demoCreatedTitle")} ${t(latest.current.lang, "simulatedNote")}`);
    } catch (e) {
      savingRef.current = false; // same id on retry → still exactly one record
      setStatus("error");
      setProblem(e instanceof SubmitError ? e.message : "Something went wrong. Please try again.");
    }
  }, [rec, say, stopSpeaking]);

  // What to do with recognised speech.
  useEffect(() => {
    onHeardRef.current = (text, conf, purpose) => {
      const L = latest.current;
      const lastAssistant = [...L.turns].reverse().find((x) => x.role === "assistant")?.text ?? "";
      if (purpose === "confirm") {
        if (!text) return setStatus("awaiting_user_confirmation");
        setConfirmHeard(text);
        const yn = detectYesNo(text);
        if (yn === "yes") void confirmSubmit();
        else if (yn === "no") setProblem("Okay — tap “Edit details” to change anything, then submit.");
        else setProblem("I didn't catch a yes or no. Tap the mic and say “yes”, or use the buttons.");
        return;
      }
      if (!text) {
        // The session ended without speech. In hands-free mode, give it one more chance.
        if (L.handsFree && silentRetries.current < 1 && !L.heard) {
          silentRetries.current++;
          listen("answer");
          return;
        }
        setStatus("awaiting_response");
        setProblem("I didn't hear anything that time. Tap the mic and speak, or type below.");
        return;
      }
      if (isEcho(text, lastAssistant)) {
        setStatus("awaiting_response");
        setProblem(PHRASES.echo[L.lang]);
        return;
      }
      // Append to an unsent transcript instead of replacing it.
      const prev = L.heard?.text.trim();
      setHeard({ text: prev ? `${prev} ${text}` : text, confidence: conf, appended: Boolean(prev) });
      setStatus("awaiting_response");
      setCountdown(conf !== null && conf < LOW_CONFIDENCE ? null : AUTO_SEND_SECONDS);
    };
  }, [confirmSubmit, listen]);

  // Visible auto-send countdown; editing the text cancels it.
  useEffect(() => {
    if (countdown === null) return;
    if (countdown <= 0) {
      const h = heard;
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setCountdown(null);
      if (h) void send(h.text, false);
      return;
    }
    const id = setTimeout(() => setCountdown((c) => (c === null ? null : c - 1)), 1000);
    return () => clearTimeout(id);
  }, [countdown, heard, send]);

  // Recognition errors.
  useEffect(() => {
    if (!rec.error) return;
    /* eslint-disable react-hooks/set-state-in-effect */
    if (latest.current.phase === "review") {
      setProblem(
        rec.error === "not-allowed"
          ? "Microphone access is blocked, so voice confirmation is off. Use the Submit button below."
          : "Voice confirmation didn't work this time. Use the Submit button below.",
      );
      return;
    }
    setProblem(recognitionMessage(rec.error, lang));
    if (rec.error !== "network") setTyping(true);
    setStatus("error");
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [rec.error, lang]);

  // Mount: consume the hand-off from the home screen.
  useEffect(() => {
    const p = app.pending;
    app.setPending(null);
    // Mount-time initialisation of the conversation (also kicks off speech).
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void begin(p?.category ?? null, p?.autostart ?? false);
    fetch("/api/assistant")
      .then((r) => r.json())
      .then((d: { engine: EngineMode }) => setMode((m) => m ?? d.engine))
      .catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Language switch before the conversation starts: re-greet in the new language.
  useEffect(() => {
    setTurns((ts) =>
      ts.length === 1 && ts[0].role === "assistant"
        ? [{ role: "assistant", text: greetingFor(lang, latest.current.draft.category) }]
        : ts,
    );
  }, [lang]);

  useEffect(() => {
    const up = () => setOnline(navigator.onLine);
    up();
    window.addEventListener("online", up);
    window.addEventListener("offline", up);
    return () => {
      window.removeEventListener("online", up);
      window.removeEventListener("offline", up);
    };
  }, []);

  useEffect(() => {
    scroller.current?.scrollTo({ top: scroller.current.scrollHeight, behavior: "smooth" });
  }, [turns, heard, rec.interim, status]);

  // ------------------------------------------------------------------ UI handlers
  function onMic() {
    if (rec.listening) return rec.stop(); // manual stop: deliver what was heard
    silentRetries.current = 1; // a manual tap is not auto-retried
    listen("answer");
  }

  const micState: MicVisual = rec.listening
    ? "listening"
    : status === "processing"
      ? "processing"
      : tts.speaking
        ? "speaking"
        : "idle";

  const statusLabel =
    rec.listening
      ? t(lang, "listening")
      : status === "processing"
        ? t(lang, "processing")
        : tts.speaking
          ? t(lang, "speaking")
          : status === "error"
            ? "Needs attention"
            : turns.length > 1
              ? t(lang, "tapToReply")
              : t(lang, "tapToSpeak");

  const lastAssistant = [...turns].reverse().find((x) => x.role === "assistant")?.text ?? "";
  const lowConf = heard?.confidence != null && heard.confidence < LOW_CONFIDENCE;
  const noVoice = tts.supported && !tts.hasVoice(lang);
  const langName = LANGUAGES.find((l) => l.code === lang)?.english;

  // ------------------------------------------------------------------ review / saved
  if (phase === "saved" && saved) {
    return (
      <div className="mx-auto w-full max-w-xl px-4 py-8 sm:px-6 sm:py-12">
        <ComplaintSaved complaint={saved} lang={lang} onAnother={() => void begin(null, true)} />
      </div>
    );
  }

  if (phase === "review") {
    return (
      <div className="mx-auto w-full max-w-xl px-4 py-8 sm:px-6 sm:py-12">
        <button
          onClick={() => {
            stopSpeaking();
            rec.abort();
            setPhase("conversation");
            setStatus("awaiting_response");
          }}
          className="mb-4 text-sm font-medium text-muted hover:text-navy"
        >
          ← Back to conversation
        </button>
        {problem && (
          <div className="mb-4">
            <Banner tone="warn">{problem}</Banner>
          </div>
        )}
        <ComplaintReview
          draft={draft}
          lang={lang}
          onChange={setDraft}
          onConfirm={() => void confirmSubmit()}
          saving={status === "saving"}
          submitted={status === "submitted"}
          reading={tts.speaking}
          onReadAloud={() => void say(`${buildSummary(draft, lang)} ${PHRASES.confirmPrompt[lang]}`)}
          onStopReading={stopSpeaking}
          voiceConfirm={{
            supported: rec.supported && rec.error !== "not-allowed" && rec.error !== "audio-capture",
            listening: rec.listening,
            heard: confirmHeard,
            onToggle: () => (rec.listening ? rec.stop() : listen("confirm")),
          }}
        />
      </div>
    );
  }

  // ------------------------------------------------------------------ conversation
  return (
    <div className="mx-auto grid w-full max-w-5xl gap-5 px-4 py-6 sm:px-6 lg:grid-cols-[minmax(0,1fr)_300px] lg:py-10">
      <section className="flex min-h-[calc(100dvh-9rem)] flex-col overflow-hidden rounded-[28px] bg-white shadow-card ring-1 ring-line/60 lg:min-h-[640px]">
        {/* top bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line/70 px-4 py-3 sm:px-5">
          <div className="flex items-center gap-2.5" data-status={status}>
            <span
              className={`h-2.5 w-2.5 rounded-full ${
                rec.listening ? "animate-pulse bg-rose-500" : status === "processing" ? "animate-pulse bg-amber-400" : tts.speaking ? "bg-brand" : "bg-slate-300"
              }`}
            />
            <span className="text-sm font-semibold text-navy">{statusLabel}</span>
          </div>
          <div className="flex items-center gap-2">
            <ModeBadge mode={mode} />
            <button
              onClick={() => void begin(null, false)}
              className="flex h-9 items-center gap-1.5 rounded-full px-3 text-xs font-medium text-muted ring-1 ring-line hover:text-navy"
              title={t(lang, "startOver")}
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{t(lang, "startOver")}</span>
            </button>
          </div>
        </div>

        {/* banners */}
        <div className="grid gap-2 px-4 pt-3 empty:hidden sm:px-5">
          {!online && (
            <Banner tone="warn" icon={<WifiOff className="h-4 w-4" />}>
              You&apos;re offline. Voice recognition and the assistant need a connection.
            </Banner>
          )}
          {notice && <Banner tone="info">{notice}</Banner>}
          {noVoice && (
            <Banner tone="info">
              No {langName} text-to-speech voice is installed on this device, so replies are shown as text only.
            </Banner>
          )}
        </div>

        {/* messages */}
        <div ref={scroller} className="flex-1 space-y-4 overflow-y-auto px-4 py-5 sm:px-5" aria-live="polite">
          {turns.map((m, i) => (
            <Bubble key={i} turn={m} />
          ))}
          {rec.listening && (
            <div className="flex justify-end">
              <div className="max-w-[85%] rounded-3xl rounded-br-lg bg-mist px-4 py-3 text-[15px] italic text-navy/70">
                {rec.interim || t(lang, "listening")}
              </div>
            </div>
          )}
          {status === "processing" && (
            <div className="flex items-center gap-2.5">
              <LogoMark className="h-7 w-7" />
              <span className="flex gap-1">
                {[0, 1, 2].map((i) => (
                  <span key={i} className="h-2 w-2 animate-bounce rounded-full bg-brand/60" style={{ animationDelay: `${i * 0.15}s` }} />
                ))}
              </span>
            </div>
          )}
        </div>

        {/* dock */}
        <div className="border-t border-line/70 bg-gradient-to-b from-white to-canvas/60 px-4 pb-5 pt-4 sm:px-5">
          {problem && (
            <div className="mb-3">
              <Banner tone="warn" icon={<AlertTriangle className="h-4 w-4" />}>
                {problem}
              </Banner>
            </div>
          )}

          {heard && !rec.listening && (
            <div className="mb-4 rounded-2xl bg-canvas p-3 ring-1 ring-line">
              <div className="mb-1.5 flex items-center justify-between text-xs font-medium text-muted">
                <span>
                  {t(lang, "weHeard")}
                  {heard.appended && <span className="ml-1 text-brand">· {t(lang, "heardAppend")}</span>}
                </span>
                {heard.confidence != null && <span>{Math.round(heard.confidence * 100)}% confidence</span>}
              </div>
              <textarea
                value={heard.text}
                aria-label={t(lang, "weHeard")}
                onFocus={() => setCountdown(null)}
                onChange={(e) => {
                  setCountdown(null);
                  setHeard({ ...heard, text: e.target.value });
                }}
                rows={2}
                className="w-full resize-none bg-transparent text-[15px] text-navy outline-none"
              />
              <div className="mt-2 flex items-center justify-between gap-3">
                <span className={`text-xs ${lowConf ? "font-medium text-amber-700" : "text-muted"}`}>
                  {lowConf
                    ? t(lang, "lowConfidence")
                    : countdown !== null
                      ? t(lang, "sendingIn", { n: countdown })
                      : t(lang, "checkTranscript")}
                </span>
                <button
                  onClick={() => void send(heard.text, lowConf)}
                  disabled={!heard.text.trim() || status === "processing"}
                  className="flex min-h-10 shrink-0 items-center gap-1.5 rounded-full bg-brand px-4 text-sm font-semibold text-white disabled:opacity-50"
                >
                  <Send className="h-4 w-4" /> {t(lang, "send")}
                </button>
              </div>
            </div>
          )}

          <div className="flex flex-col items-center">
            <Waveform active={rec.listening || tts.speaking} loud={rec.hearing || tts.speaking} tone={rec.listening ? "rose" : "brand"} />
            <div className="mt-3 flex w-full items-center justify-between">
              <button
                onClick={() => setTyping((v) => !v)}
                className={`flex h-12 w-12 items-center justify-center rounded-full ring-1 transition ${
                  typing ? "bg-navy text-white ring-navy" : "bg-white text-muted ring-line hover:text-navy"
                }`}
                aria-label={t(lang, "typeInstead")}
                title={t(lang, "typeInstead")}
              >
                <Keyboard className="h-5 w-5" />
              </button>
              <MicButton
                size="md"
                state={rec.supported ? micState : "disabled"}
                onClick={onMic}
                label={rec.listening ? t(lang, "stop") : t(lang, "tapToSpeak")}
              />
              <button
                onClick={() => (tts.speaking ? stopSpeaking() : void say(lastAssistant))}
                disabled={!lastAssistant || noVoice}
                className="flex h-12 w-12 items-center justify-center rounded-full bg-white text-muted ring-1 ring-line transition hover:text-navy disabled:opacity-40"
                aria-label={tts.speaking ? t(lang, "stop") : t(lang, "replay")}
                title={tts.speaking ? t(lang, "stop") : t(lang, "replay")}
              >
                {tts.speaking ? <Square className="h-4 w-4 fill-current" /> : <Volume2 className="h-5 w-5" />}
              </button>
            </div>
            <p className="mt-2 text-sm font-medium text-navy">
              {rec.listening ? t(lang, "stop") : rec.supported ? t(lang, "tapToSpeak") : t(lang, "typeInstead")}
            </p>
          </div>

          {typing && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void send(typed, false);
              }}
              className="mt-4 flex items-center gap-2 rounded-2xl bg-white p-1.5 ring-1 ring-line focus-within:ring-2 focus-within:ring-brand/40"
            >
              <input
                value={typed}
                onChange={(e) => setTyped(e.target.value)}
                placeholder={t(lang, "typePlaceholder")}
                className="min-w-0 flex-1 bg-transparent px-3 py-2.5 text-[15px] outline-none"
                autoFocus
              />
              <button
                type="submit"
                disabled={!typed.trim() || status === "processing"}
                className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-brand text-white disabled:opacity-40"
                aria-label={t(lang, "send")}
              >
                <Send className="h-4 w-4" />
              </button>
            </form>
          )}

          <label className="mt-4 flex items-center justify-center gap-2 text-xs text-muted">
            <input type="checkbox" checked={handsFree} onChange={(e) => setHandsFree(e.target.checked)} className="accent-brand" />
            Hands-free: listen automatically after each reply
          </label>
        </div>
      </section>

      <aside className="grid min-w-0 grid-cols-[minmax(0,1fr)] content-start gap-4">
        <div className="rounded-3xl bg-white p-4 shadow-card ring-1 ring-line/60">
          <div className="mb-2 text-xs font-medium uppercase tracking-wide text-muted">Language</div>
          <LanguageSwitcher size="sm" />
        </div>
        <ExtractionPanel draft={draft} lang={lang} lastAsked={lastAsked} asked={asked} />
      </aside>
    </div>
  );
}

// ------------------------------------------------------------------ small pieces

function Bubble({ turn }: { turn: ChatTurn }) {
  if (turn.role === "assistant")
    return (
      <div className="flex animate-fade-up items-start gap-2.5" data-role="assistant">
        <LogoMark className="mt-0.5 h-7 w-7 shrink-0" />
        <div className="max-w-[85%] rounded-3xl rounded-tl-lg bg-canvas px-4 py-3 text-[15px] leading-relaxed text-navy ring-1 ring-line/70">
          {turn.text}
        </div>
      </div>
    );
  return (
    <div className="flex animate-fade-up justify-end" data-role="user">
      <div className="max-w-[85%] rounded-3xl rounded-br-lg bg-brand px-4 py-3 text-[15px] leading-relaxed text-white">
        {turn.text}
      </div>
    </div>
  );
}

function Banner({ children, tone, icon }: { children: React.ReactNode; tone: "warn" | "info"; icon?: React.ReactNode }) {
  return (
    <div
      role={tone === "warn" ? "alert" : "status"}
      className={`flex items-start gap-2 rounded-2xl px-3.5 py-2.5 text-sm ${
        tone === "warn" ? "bg-amber-50 text-amber-800 ring-1 ring-amber-200/70" : "bg-mist text-slate-700 ring-1 ring-brand/10"
      }`}
    >
      {icon && <span className="mt-0.5 shrink-0">{icon}</span>}
      <span>{children}</span>
    </div>
  );
}

function ModeBadge({ mode }: { mode: EngineMode | null }) {
  if (!mode) return null;
  const ai = mode === "gemini";
  return (
    <span
      className={`inline-flex h-7 items-center gap-1.5 rounded-full px-2.5 text-[11px] font-semibold ${
        ai ? "bg-mist text-brand" : "bg-slate-100 text-slate-600"
      }`}
      title={ai ? "Replies generated by Gemini" : "Rule-based demo engine — no AI model is used"}
    >
      {ai && <Sparkles className="h-3 w-3" />}
      {ai ? "Gemini AI" : mode === "demo_fallback" ? "AI unavailable · rule-based fallback" : "Demo mode · rule-based (no AI)"}
    </span>
  );
}

function ExtractionPanel({
  draft,
  lang,
  lastAsked,
  asked,
}: {
  draft: ComplaintDraft;
  lang: Language;
  lastAsked: AskableField | null;
  asked: AskableField[];
}) {
  const rows: { key: AskableField | "description"; label: string; value: string | null }[] = [
    { key: "category", label: t(lang, "fCategory"), value: draft.category ? CATEGORY_LABELS[draft.category][lang] : null },
    { key: "description", label: t(lang, "fDescription"), value: draft.description },
    { key: "locality", label: t(lang, "fLocality"), value: draft.locality },
    {
      key: "landmark",
      label: t(lang, "fLandmark"),
      value: draft.landmark ?? (asked.includes("landmark") && lastAsked !== "landmark" ? "—" : null),
    },
    {
      key: "urgency",
      label: t(lang, "fUrgency"),
      value: draft.urgency === "high" ? t(lang, "urgHigh") : draft.urgency === "normal" ? t(lang, "urgNormal") : null,
    },
  ];
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { photo, ...json } = draft;
  const missing = rows.filter((r) => !r.value && r.key !== "urgency").map((r) => r.key);

  return (
    <div className="rounded-3xl bg-white p-4 shadow-card ring-1 ring-line/60">
      <div className="mb-3 flex items-center justify-between">
        <span className="text-xs font-medium uppercase tracking-wide text-muted">Complaint so far</span>
        <span className="text-[11px] text-muted">{draft.city}</span>
      </div>
      <ul className="grid gap-2.5">
        {rows.map((r) => {
          const asking = lastAsked === r.key || (lastAsked === "locality" && r.key === "landmark" && !draft.landmark);
          return (
            <li key={r.key} className="flex items-start gap-2.5">
              <span
                className={`mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full ${
                  r.value ? "bg-success text-white" : asking ? "bg-brand/15 ring-2 ring-brand/30" : "bg-slate-100"
                }`}
              >
                {r.value && <Check className="h-3 w-3" strokeWidth={3} />}
              </span>
              <div className="min-w-0">
                <div className="text-xs font-medium text-muted">{r.label}</div>
                <div className={`truncate text-sm ${r.value ? "text-navy" : asking ? "font-medium text-brand" : "text-slate-400"}`}>
                  {r.value ?? (asking ? "Asking now…" : "Waiting")}
                </div>
              </div>
            </li>
          );
        })}
      </ul>
      <details className="mt-4 rounded-2xl bg-canvas ring-1 ring-line/70">
        <summary className="cursor-pointer px-3 py-2 text-xs font-medium text-muted">Structured data (JSON)</summary>
        <pre className="max-h-64 overflow-auto px-3 pb-3 text-[11px] leading-relaxed text-slate-700">
          {JSON.stringify({ intent: draft.category ? "civic_complaint" : null, ...json, missing_fields: missing }, null, 2)}
        </pre>
      </details>
    </div>
  );
}
