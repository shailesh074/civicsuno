"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import type { Language } from "@/types/complaint";

function pickVoice(voices: SpeechSynthesisVoice[], lang: Language): SpeechSynthesisVoice | null {
  const norm = (l: string) => l.replace("_", "-").toLowerCase();
  const want = lang.toLowerCase();
  const base = want.slice(0, 2);
  return (
    voices.find((v) => norm(v.lang) === want && /google|natural|online/i.test(v.name)) ??
    voices.find((v) => norm(v.lang) === want) ??
    voices.find((v) => norm(v.lang).startsWith(base)) ??
    null
  );
}

/** Split long text into sentence chunks: Chrome cuts off utterances longer than ~15s. */
function chunks(text: string): string[] {
  const parts = text.match(/[^.!?।]+[.!?।]*/g) ?? [text];
  const out: string[] = [];
  for (const p of parts.map((s) => s.trim()).filter(Boolean)) {
    if (out.length && (out[out.length - 1] + " " + p).length < 160) out[out.length - 1] += " " + p;
    else out.push(p);
  }
  return out;
}

export function useSpeechSynthesis() {
  const [supported, setSupported] = useState(true);
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [speaking, setSpeaking] = useState(false);
  const runId = useRef(0);

  useEffect(() => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setSupported(false);
      return;
    }
    const load = () => setVoices(window.speechSynthesis.getVoices());
    load();
    window.speechSynthesis.addEventListener("voiceschanged", load);
    return () => {
      window.speechSynthesis.removeEventListener("voiceschanged", load);
      window.speechSynthesis.cancel();
    };
  }, []);

  const hasVoice = useCallback(
    (lang: Language) => supported && (voices.length === 0 || pickVoice(voices, lang) !== null),
    [supported, voices],
  );

  const stop = useCallback(() => {
    runId.current++;
    if (typeof window !== "undefined" && "speechSynthesis" in window) window.speechSynthesis.cancel();
    setSpeaking(false);
  }, []);

  /** Resolves when speech finishes, is stopped, or immediately if no voice is available. */
  const speak = useCallback(
    async (text: string, lang: Language): Promise<void> => {
      if (!supported || !text.trim()) return;
      const synth = window.speechSynthesis;
      const list = voices.length ? voices : synth.getVoices();
      const voice = pickVoice(list, lang);
      if (!voice && list.length > 0) return; // no voice for this language: text only

      const id = ++runId.current;
      synth.cancel();
      setSpeaking(true);
      await new Promise((r) => setTimeout(r, 60)); // Chrome drops speak() issued right after cancel()

      for (const part of chunks(text)) {
        if (runId.current !== id) return;
        await new Promise<void>((resolve) => {
          const u = new SpeechSynthesisUtterance(part);
          u.lang = lang;
          if (voice) u.voice = voice;
          u.rate = lang === "en-IN" ? 1 : 0.95;
          const safety = setTimeout(resolve, 4000 + part.length * 120);
          u.onend = u.onerror = () => {
            clearTimeout(safety);
            resolve();
          };
          synth.speak(u);
        });
      }
      // Echo guard: never hand the mic back while audio may still be playing.
      for (let i = 0; i < 20 && synth.speaking && runId.current === id; i++) {
        await new Promise((r) => setTimeout(r, 100));
      }
      await new Promise((r) => setTimeout(r, 300));
      if (runId.current === id) setSpeaking(false);
    },
    [supported, voices],
  );

  return { supported, speaking, speak, stop, hasVoice };
}
