"use client";
/**
 * Speech-recognition service. The UI talks to the `SpeechRecognizer` interface only, so the
 * browser Web Speech implementation can be swapped for a server-backed engine (e.g. Sarvam AI)
 * without touching components.
 *
 * Reliability rules (each one fixes a multi-turn bug seen in v1):
 *  - ONE native recognition instance is created and reused for every turn.
 *  - Every start() opens a numbered session. Events are routed only to the session that is
 *    currently active, so a late `onend`/`onresult` from an aborted turn can never leak into
 *    the next turn (v1 shared one `discard` flag, which the next start() reset too early).
 *  - Each session delivers its final transcript exactly once, and each final result index is
 *    appended exactly once (Android Chrome can repeat final results).
 *  - Two sessions never run at once: start() while a session is active aborts it and queues
 *    the new session until the old one has really ended.
 */
import type { Language } from "@/types/complaint";

export type RecognitionErrorKind =
  | "not-allowed"
  | "no-speech"
  | "network"
  | "audio-capture"
  | "language-not-supported"
  | "unsupported"
  | "unknown";

export interface RecognitionHandlers {
  onStart?: () => void;
  onSpeech?: () => void;
  onInterim?: (text: string) => void;
  /** Called at most once per session. `text` is "" when nothing was recognised. */
  onFinal: (text: string, confidence: number | null) => void;
  onError?: (kind: RecognitionErrorKind) => void;
  /** Called exactly once per session, after onFinal/onError. */
  onEnd?: () => void;
}

export interface SpeechRecognizer {
  readonly name: string;
  isSupported(): boolean;
  start(lang: Language, handlers: RecognitionHandlers): void;
  /** Stop listening and deliver what was heard so far. */
  stop(): void;
  /** Stop listening and discard. */
  abort(): void;
  /** True while a session is open (including one waiting to start). */
  isActive(): boolean;
}

// Minimal typings: the Web Speech API is not in TypeScript's DOM lib.
interface WSResult {
  readonly isFinal: boolean;
  readonly length: number;
  [i: number]: { transcript: string; confidence: number };
}
export interface WSEvent {
  readonly resultIndex: number;
  readonly results: { readonly length: number; [i: number]: WSResult };
}
export interface WSRecognition {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onstart: (() => void) | null;
  onspeechstart: (() => void) | null;
  onresult: ((e: WSEvent) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}
export type WSCtor = new () => WSRecognition;

function getCtor(): WSCtor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { SpeechRecognition?: WSCtor; webkitSpeechRecognition?: WSCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export function isSpeechRecognitionSupported(): boolean {
  return getCtor() !== null;
}

function mapError(code: string): RecognitionErrorKind | null {
  switch (code) {
    case "not-allowed":
    case "service-not-allowed":
      return "not-allowed";
    case "no-speech":
      return "no-speech";
    case "network":
      return "network";
    case "audio-capture":
      return "audio-capture";
    case "language-not-supported":
      return "language-not-supported";
    case "aborted":
      return null;
    default:
      return "unknown";
  }
}

interface Session {
  id: number;
  lang: Language;
  h: RecognitionHandlers;
  finals: Map<number, string>;
  confSum: number;
  confN: number;
  errored: boolean;
  discard: boolean;
  delivered: boolean;
  ended: boolean;
}

/** How long to wait for a real `onend` after abort() before treating the session as ended. */
const ABORT_GRACE_MS = 800;

export function createWebSpeechRecognizer(): SpeechRecognizer {
  let native: WSRecognition | null = null;
  let current: Session | null = null;
  let queued: { lang: Language; h: RecognitionHandlers } | null = null;
  let seq = 0;

  function finish(s: Session) {
    if (s.ended) return;
    s.ended = true;
    if (current === s) current = null;
    if (!s.errored && !s.discard && !s.delivered) {
      s.delivered = true;
      const text = [...s.finals.entries()].sort((a, b) => a[0] - b[0]).map(([, t]) => t).join(" ").trim();
      s.h.onFinal(text, s.confN ? s.confSum / s.confN : null);
    }
    s.h.onEnd?.();
    if (queued && !current) {
      const q = queued;
      queued = null;
      launch(q.lang, q.h);
    }
  }

  function ensureNative(Ctor: WSCtor): WSRecognition {
    if (native) return native;
    const r = new Ctor();
    r.continuous = false;
    r.interimResults = true;
    r.maxAlternatives = 1;
    r.onstart = () => current?.h.onStart?.();
    r.onspeechstart = () => current?.h.onSpeech?.();
    r.onresult = (e) => {
      const s = current;
      if (!s || s.discard) return;
      let interim = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const res = e.results[i];
        const alt = res[0];
        if (!alt) continue;
        if (res.isFinal) {
          if (!s.finals.has(i)) {
            s.finals.set(i, alt.transcript.trim());
            if (alt.confidence > 0) {
              s.confSum += alt.confidence;
              s.confN++;
            }
          }
        } else interim += alt.transcript;
      }
      const finalSoFar = [...s.finals.values()].join(" ");
      s.h.onInterim?.(`${finalSoFar} ${interim}`.trim());
    };
    r.onerror = (e) => {
      const s = current;
      if (!s) return;
      const kind = mapError(e.error);
      if (kind && kind !== "no-speech" && !s.discard) {
        s.errored = true;
        s.h.onError?.(kind);
      }
    };
    r.onend = () => {
      if (current) finish(current);
    };
    native = r;
    return r;
  }

  function launch(lang: Language, h: RecognitionHandlers) {
    const Ctor = getCtor();
    if (!Ctor) {
      h.onError?.("unsupported");
      h.onEnd?.();
      return;
    }
    const r = ensureNative(Ctor);
    const s: Session = {
      id: ++seq,
      lang,
      h,
      finals: new Map(),
      confSum: 0,
      confN: 0,
      errored: false,
      discard: false,
      delivered: false,
      ended: false,
    };
    current = s;
    r.lang = lang;
    try {
      r.start();
    } catch {
      // InvalidStateError: the engine is still busy. Report and close this session cleanly.
      s.errored = true;
      h.onError?.("unknown");
      finish(s);
    }
  }

  function abortCurrent() {
    const s = current;
    if (!s) return;
    s.discard = true;
    native?.abort();
    // Some engines never fire onend after abort(); don't let that wedge the queue.
    setTimeout(() => {
      if (current === s) finish(s);
    }, ABORT_GRACE_MS);
  }

  return {
    name: "web-speech",
    isSupported: () => getCtor() !== null,
    isActive: () => current !== null || queued !== null,
    start(lang, h) {
      if (current) {
        queued = { lang, h };
        abortCurrent();
        return;
      }
      launch(lang, h);
    },
    stop() {
      queued = null;
      native?.stop();
    },
    abort() {
      queued = null;
      abortCurrent();
    },
  };
}
