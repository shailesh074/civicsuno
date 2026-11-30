"use client";
import { CloudCheck, FlaskConical, MapPin, Smartphone } from "lucide-react";
import { CategoryBadge } from "@/components/complaints/CategoryIcon";
import { CATEGORY_LABELS } from "@/lib/constants";
import { t } from "@/lib/i18n";
import type { Language, SavedComplaint } from "@/types/complaint";

export function formatDate(iso: string, lang: Language) {
  try {
    return new Intl.DateTimeFormat(lang, { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }).format(
      new Date(iso),
    );
  } catch {
    return iso.slice(0, 10);
  }
}

export function SimulatedBadge({ lang }: { lang: Language }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-800">
      <FlaskConical className="h-3.5 w-3.5" />
      {t(lang, "statusSimulated")}
    </span>
  );
}

export function ComplaintCard({
  complaint: c,
  lang,
  children,
}: {
  complaint: SavedComplaint;
  lang: Language;
  children?: React.ReactNode;
}) {
  return (
    <article className="rounded-3xl bg-white p-4 shadow-card ring-1 ring-line/60 sm:p-5">
      <div className="flex gap-3.5">
        <CategoryBadge category={c.category} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
            <h3 className="font-semibold text-navy">{c.category ? CATEGORY_LABELS[c.category][lang] : "—"}</h3>
            <span className="font-mono text-xs font-medium text-muted">{c.reference}</span>
          </div>
          <p className="mt-1 line-clamp-2 text-sm text-slate-600">{c.description}</p>
          <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted">
            <span className="flex items-center gap-1">
              <MapPin className="h-3.5 w-3.5" />
              {[c.landmark, c.locality].filter(Boolean).join(", ")}
            </span>
            <span>{formatDate(c.createdAt, lang)}</span>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            <SimulatedBadge lang={lang} />
            <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-medium text-slate-600">
              {c.storedIn === "supabase" ? <CloudCheck className="h-3 w-3" /> : <Smartphone className="h-3 w-3" />}
              {c.storedIn === "supabase" ? "CivicSuno demo database" : "Saved on this device"}
            </span>
          </div>
          {children}
        </div>
      </div>
    </article>
  );
}
