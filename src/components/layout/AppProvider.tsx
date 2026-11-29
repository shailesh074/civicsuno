"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type { Category, Language } from "@/types/complaint";

interface Coords {
  latitude: number;
  longitude: number;
}

interface AppState {
  language: Language;
  setLanguage: (l: Language) => void;
  locality: string;
  setLocality: (s: string) => void;
  coords: Coords | null;
  setCoords: (c: Coords | null) => void;
  /** Hand-off from the home screen to the assistant. Consumed once. */
  pending: { category: Category | null; autostart: boolean } | null;
  setPending: (p: AppState["pending"]) => void;
}

const Ctx = createContext<AppState | null>(null);
const PREFS = "civicsuno:prefs";

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [language, setLanguageState] = useState<Language>("kn-IN");
  const [locality, setLocalityState] = useState("");
  const [coords, setCoords] = useState<Coords | null>(null);
  const [pending, setPending] = useState<AppState["pending"]>(null);

  useEffect(() => {
    try {
      const p = JSON.parse(localStorage.getItem(PREFS) || "{}");
      /* eslint-disable react-hooks/set-state-in-effect */
      if (p.language === "kn-IN" || p.language === "hi-IN" || p.language === "en-IN") setLanguageState(p.language);
      if (typeof p.locality === "string") setLocalityState(p.locality);
      /* eslint-enable react-hooks/set-state-in-effect */
    } catch {
      /* ignore */
    }
  }, []);

  const persist = useCallback((patch: Record<string, string>) => {
    try {
      const p = JSON.parse(localStorage.getItem(PREFS) || "{}");
      localStorage.setItem(PREFS, JSON.stringify({ ...p, ...patch }));
    } catch {
      /* ignore */
    }
  }, []);

  const setLanguage = useCallback(
    (l: Language) => {
      setLanguageState(l);
      persist({ language: l });
      document.documentElement.lang = l.slice(0, 2);
    },
    [persist],
  );
  const setLocality = useCallback(
    (s: string) => {
      setLocalityState(s);
      persist({ locality: s });
    },
    [persist],
  );

  useEffect(() => {
    document.documentElement.lang = language.slice(0, 2);
  }, [language]);

  const value = useMemo(
    () => ({ language, setLanguage, locality, setLocality, coords, setCoords, pending, setPending }),
    [language, setLanguage, locality, setLocality, coords, pending],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useApp(): AppState {
  const v = useContext(Ctx);
  if (!v) throw new Error("useApp must be used inside <AppProvider>");
  return v;
}
