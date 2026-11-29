"use client";
/**
 * Speech-recognition service. The UI talks to the `SpeechRecognizer` interface only, so the
 * browser Web Speech implementation can be swapped for a server-backed engine (e.g. Sarvam AI)
 * without touching components.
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
  /** Called once per session. `text` may be empty when nothing was recognised. */
  onFinal: (text: string, confidence: number | null) => void;
  onError?: (kind: RecognitionErrorKind) => void;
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
}

// Minimal typings: the Web Speech API is not in TypeScript's DOM lib.
interface WSResult {
  readonly isFinal: boolean;
  readonly length: number;
  [i: number]: { transcript: string; confidence: number };
}
interface WSEvent {
  readonly resultIndex: number;
  readonly results: { readonly length: number; [i: number]: WSResult };
}
interface WSRecognition {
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
type WSCtor = new () => WSRecognition;

function getCtor(): WSCtor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { SpeechRecognition?: WSCtor; webkitSpeechRecognition?: WSCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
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

export function createWebSpeechRecognizer(): SpeechRecognizer {
  let rec: WSRecognition | null = null;
  let discard = false;

  return {
    name: "web-speech",
    isSupported: () => getCtor() !== null,
    start(lang, h) {
      const Ctor = getCtor();
      if (!Ctor) {
        h.onError?.("unsupported");
        h.onEnd?.();
        return;
      }
      rec?.abort();
      const r = new Ctor();
      rec = r;
      discard = false;
      r.lang = lang;
      r.continuous = false;
      r.interimResults = true;
      r.maxAlternatives = 1;

      let finalText = "";
      let confSum = 0;
      let confN = 0;
      let errored = false;

      r.onstart = () => h.onStart?.();
      r.onspeechstart = () => h.onSpeech?.();
      r.onresult = (e) => {
        let interim = "";
        for (let i = e.resultIndex; i < e.results.length; i++) {
          const res = e.results[i];
          const alt = res[0];
          if (res.isFinal) {
            finalText += (finalText ? " " : "") + alt.transcript.trim();
            if (alt.confidence > 0) {
              confSum += alt.confidence;
              confN++;
            }
          } else interim += alt.transcript;
        }
        h.onInterim?.((finalText + " " + interim).trim());
      };
      r.onerror = (e) => {
        const kind = mapError(e.error);
        if (kind && kind !== "no-speech") {
          errored = true;
          h.onError?.(kind);
        }
      };
      r.onend = () => {
        if (rec === r) rec = null;
        if (!errored && !discard) h.onFinal(finalText.trim(), confN ? confSum / confN : null);
        h.onEnd?.();
      };
      try {
        r.start();
      } catch {
        h.onError?.("unknown");
        h.onEnd?.();
      }
    },
    stop() {
      rec?.stop();
    },
    abort() {
      discard = true;
      rec?.abort();
    },
  };
}
