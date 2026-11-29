"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, ShieldCheck } from "lucide-react";
import { useApp } from "@/components/layout/AppProvider";
import { LanguageSwitcher } from "@/components/layout/LanguageSwitcher";
import { LocationCard } from "@/components/home/LocationCard";
import { MicButton } from "@/components/voice/MicButton";
import { CategoryBadge } from "@/components/complaints/CategoryIcon";
import { ComplaintCard } from "@/components/complaints/ComplaintCard";
import { useComplaints } from "@/hooks/useComplaints";
import { HOME_SHORTCUTS } from "@/lib/constants";
import { t } from "@/lib/i18n";
import type { Category } from "@/types/complaint";

export default function Home() {
  const router = useRouter();
  const { language, setPending } = useApp();
  const complaints = useComplaints();

  function begin(category: Category | null) {
    setPending({ category, autostart: true });
    router.push("/voice");
  }

  return (
    <div className="mx-auto w-full max-w-5xl px-4 pb-16 sm:px-6">
      {/* Hero */}
      <section className="flex flex-col items-center pt-8 text-center sm:pt-14">
        <span className="animate-fade-up rounded-full bg-white px-3.5 py-1.5 text-xs font-semibold text-brand shadow-card ring-1 ring-line/60">
          {t(language, "greeting")}
        </span>
        <h1 className="mt-5 max-w-2xl animate-fade-up text-[34px] font-bold leading-[1.15] tracking-tight text-navy [animation-delay:60ms] sm:text-5xl sm:leading-[1.1]">
          {t(language, "heroTitle")}
        </h1>
        <p className="mt-4 max-w-md animate-fade-up text-base text-muted [animation-delay:120ms] sm:text-lg">
          {t(language, "heroSub")}
        </p>

        <div className="mt-7 animate-fade-up [animation-delay:180ms]">
          <LanguageSwitcher />
        </div>

        <div className="mt-10 flex flex-col items-center gap-4 animate-fade-up [animation-delay:240ms]">
          <MicButton state="idle" onClick={() => begin(null)} label={t(language, "tapToSpeak")} />
          <span className="text-base font-semibold text-navy">{t(language, "tapToSpeak")}</span>
        </div>
      </section>

      <div className="mx-auto mt-12 grid max-w-3xl gap-5 md:grid-cols-[1fr_1.1fr]">
        <LocationCard />

        <section className="rounded-3xl bg-white p-4 shadow-card ring-1 ring-line/60 sm:p-5">
          <h2 className="mb-3 text-sm font-semibold text-navy">{t(language, "orCategory")}</h2>
          <div className="grid grid-cols-2 gap-2.5">
            {HOME_SHORTCUTS.map((s) => (
              <button
                key={s.id}
                onClick={() => begin(s.category)}
                className="group flex min-h-14 items-center gap-2.5 rounded-2xl bg-canvas p-2.5 text-left ring-1 ring-line/70 transition hover:bg-mist hover:ring-brand/20"
              >
                <CategoryBadge category={s.category} className="h-9 w-9" />
                <span className="text-sm font-medium leading-tight text-navy">{t(language, `cat_${s.id}`)}</span>
              </button>
            ))}
          </div>
        </section>
      </div>

      <section className="mx-auto mt-10 max-w-3xl">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-navy">{t(language, "recent")}</h2>
          {complaints.length > 0 && (
            <Link href="/complaints" className="flex items-center gap-1 text-sm font-medium text-brand">
              {t(language, "viewAll")} <ArrowRight className="h-4 w-4" />
            </Link>
          )}
        </div>
        {complaints.length === 0 ? (
          <p className="rounded-3xl border border-dashed border-line bg-white/60 p-6 text-center text-sm text-muted">
            {t(language, "noRecent")}
          </p>
        ) : (
          <div className="grid gap-3">
            {complaints.slice(0, 3).map((c) => (
              <ComplaintCard key={c.id} complaint={c} lang={language} />
            ))}
          </div>
        )}
        <p className="mt-6 flex items-start justify-center gap-2 text-center text-xs text-muted">
          <ShieldCheck className="mt-px h-4 w-4 shrink-0" />
          CivicSuno never asks for OTPs, passwords or UPI PINs. Drafts are prepared here; the official submission
          happens on the BBMP grievance platform.
        </p>
      </section>
    </div>
  );
}
