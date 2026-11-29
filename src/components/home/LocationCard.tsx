"use client";
import { useState } from "react";
import { Check, LocateFixed, MapPin, X } from "lucide-react";
import { useApp } from "@/components/layout/AppProvider";
import { DEMO_CITY } from "@/lib/constants";
import { t } from "@/lib/i18n";

export function LocationCard() {
  const { language, locality, setLocality, coords, setCoords } = useApp();
  const [gpsState, setGpsState] = useState<"idle" | "asking" | "denied">("idle");

  function requestGps() {
    if (!("geolocation" in navigator)) return setGpsState("denied");
    setGpsState("asking");
    navigator.geolocation.getCurrentPosition(
      (p) => {
        setCoords({ latitude: p.coords.latitude, longitude: p.coords.longitude });
        setGpsState("idle");
      },
      () => setGpsState("denied"),
      { enableHighAccuracy: true, timeout: 10000 },
    );
  }

  return (
    <section className="rounded-3xl bg-white p-4 shadow-card ring-1 ring-line/60 sm:p-5">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-sm font-semibold text-navy">{t(language, "location")}</h2>
        <span className="rounded-full bg-mist px-2.5 py-1 text-xs font-semibold text-brand">{DEMO_CITY}</span>
      </div>
      <label className="flex min-h-12 items-center gap-2.5 rounded-2xl bg-canvas px-3.5 ring-1 ring-line focus-within:ring-2 focus-within:ring-brand/40">
        <MapPin className="h-4 w-4 shrink-0 text-muted" />
        <input
          value={locality}
          onChange={(e) => setLocality(e.target.value)}
          placeholder={t(language, "localityPlaceholder")}
          aria-label={t(language, "localityPlaceholder")}
          className="w-full bg-transparent py-3 text-[15px] text-navy outline-none placeholder:text-slate-400"
        />
      </label>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        {coords ? (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-green-50 px-3 py-2 text-xs font-medium text-success">
            <Check className="h-3.5 w-3.5" />
            {t(language, "gpsAttached")} · {coords.latitude.toFixed(4)}, {coords.longitude.toFixed(4)}
            <button onClick={() => setCoords(null)} aria-label="Remove GPS" className="ml-1 rounded-full p-0.5 hover:bg-green-100">
              <X className="h-3.5 w-3.5" />
            </button>
          </span>
        ) : (
          <button
            onClick={requestGps}
            disabled={gpsState === "asking"}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-full px-3 py-2 text-xs font-medium text-brand ring-1 ring-brand/20 transition hover:bg-mist disabled:opacity-60"
          >
            <LocateFixed className={`h-3.5 w-3.5 ${gpsState === "asking" ? "animate-pulse" : ""}`} />
            {t(language, "useGps")}
          </button>
        )}
        {gpsState === "denied" && <span className="text-xs text-muted">{t(language, "gpsDenied")}</span>}
      </div>
    </section>
  );
}
