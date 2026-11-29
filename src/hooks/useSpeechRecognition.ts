"use client";
import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { createWebSpeechRecognizer, type RecognitionErrorKind, type SpeechRecognizer } from "@/lib/speech";
import type { Language } from "@/types/complaint";

const noop = () => () => {};

// One recognizer per page: browsers allow only one active recognition session anyway.
let shared: SpeechRecognizer | null = null;
function getRecognizer(): SpeechRecognizer | null {
  if (typeof window === "undefined") return null;
  return (shared ??= createWebSpeechRecognizer());
}

export function useSpeechRecognition() {
  const supported = useSyncExternalStore(
    noop,
    () => getRecognizer()?.isSupported() ?? false,
    () => true, // assume supported during SSR to avoid a flash of the fallback UI
  );

  const [listening, setListening] = useState(false);
  const [hearing, setHearing] = useState(false);
  const [interim, setInterim] = useState("");
  const [error, setError] = useState<RecognitionErrorKind | null>(null);

  useEffect(() => () => getRecognizer()?.abort(), []);

  const start = useCallback((lang: Language, onResult: (text: string, confidence: number | null) => void) => {
    const r = getRecognizer();
    if (!r) return;
    setError(null);
    setInterim("");
    setHearing(false);
    setListening(true);
    r.start(lang, {
      onSpeech: () => setHearing(true),
      onInterim: (t) => {
        setHearing(true);
        setInterim(t);
      },
      onFinal: (text, conf) => onResult(text, conf),
      onError: (kind) => setError(kind),
      onEnd: () => {
        setListening(false);
        setHearing(false);
      },
    });
  }, []);

  const stop = useCallback(() => getRecognizer()?.stop(), []);
  const abort = useCallback(() => {
    getRecognizer()?.abort();
    setListening(false);
    setHearing(false);
    setInterim("");
  }, []);
  const clearError = useCallback(() => setError(null), []);

  return { supported, listening, hearing, interim, error, start, stop, abort, clearError };
}
