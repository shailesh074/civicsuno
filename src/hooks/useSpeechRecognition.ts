"use client";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import {
  createWebSpeechRecognizer,
  isSpeechRecognitionSupported,
  type RecognitionErrorKind,
  type SpeechRecognizer,
} from "@/lib/speech";
import type { Language } from "@/types/complaint";

const noop = () => () => {};

/**
 * React wrapper around the speech service. The recognizer lives in a persistent ref for the
 * lifetime of the component; every start() gets a token and state updates from any older
 * session are ignored, so a stale `onEnd` can never flip `listening` off mid-turn.
 */
export function useSpeechRecognition() {
  const recognizerRef = useRef<SpeechRecognizer | null>(null);
  const token = useRef(0);

  const getRecognizer = useCallback(() => {
    if (typeof window === "undefined") return null;
    if (recognizerRef.current == null) recognizerRef.current = createWebSpeechRecognizer();
    return recognizerRef.current;
  }, []);

  const supported = useSyncExternalStore(
    noop,
    isSpeechRecognitionSupported,
    () => true, // assume supported during SSR to avoid a flash of the fallback UI
  );

  const [listening, setListening] = useState(false);
  const [hearing, setHearing] = useState(false);
  const [interim, setInterim] = useState("");
  const [error, setError] = useState<RecognitionErrorKind | null>(null);

  useEffect(() => () => recognizerRef.current?.abort(), []);

  const start = useCallback(
    (lang: Language, onResult: (text: string, confidence: number | null) => void) => {
      const r = getRecognizer();
      if (!r) return;
      const my = ++token.current;
      const mine = () => token.current === my;
      setError(null);
      setInterim("");
      setHearing(false);
      setListening(true);
      r.start(lang, {
        onSpeech: () => mine() && setHearing(true),
        onInterim: (t) => {
          if (!mine()) return;
          setHearing(true);
          setInterim(t);
        },
        onFinal: (text, conf) => {
          if (mine()) onResult(text, conf);
        },
        onError: (kind) => mine() && setError(kind),
        onEnd: () => {
          if (!mine()) return;
          setListening(false);
          setHearing(false);
          setInterim("");
        },
      });
    },
    [getRecognizer],
  );

  const stop = useCallback(() => recognizerRef.current?.stop(), []);
  const abort = useCallback(() => {
    token.current++;
    recognizerRef.current?.abort();
    setListening(false);
    setHearing(false);
    setInterim("");
  }, []);
  const clearError = useCallback(() => setError(null), []);

  return { supported, listening, hearing, interim, error, start, stop, abort, clearError };
}
