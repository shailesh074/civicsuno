"use client";
import { useRef, useState } from "react";
import { Camera, CheckCircle2, ExternalLink, Loader2, MapPin, PencilLine, Square, Trash2, Volume2 } from "lucide-react";
import { CategoryBadge } from "@/components/complaints/CategoryIcon";
import { MicButton } from "@/components/voice/MicButton";
import { CATEGORIES, CATEGORY_LABELS, OFFICIAL_APP_URL } from "@/lib/constants";
import { t } from "@/lib/i18n";
import type { ComplaintDraft, Language, Urgency } from "@/types/complaint";

async function downscale(file: File): Promise<string> {
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, 960 / Math.max(bmp.width, bmp.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bmp.width * scale);
  canvas.height = Math.round(bmp.height * scale);
  canvas.getContext("2d")!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/jpeg", 0.72);
}

export function reviewErrors(d: ComplaintDraft): (keyof ComplaintDraft)[] {
  const e: (keyof ComplaintDraft)[] = [];
  if (!d.category) e.push("category");
  if (!d.description?.trim()) e.push("description");
  if (!d.locality?.trim()) e.push("locality");
  return e;
}

export function ComplaintReview({
  draft,
  lang,
  onChange,
  onConfirm,
  saving,
  reading,
  onReadAloud,
  onStopReading,
  voiceConfirm,
  submitted,
}: {
  draft: ComplaintDraft;
  lang: Language;
  /** True once the demo submission succeeded (button shows "Demo complaint created"). */
  submitted: boolean;
  onChange: (d: ComplaintDraft) => void;
  onConfirm: () => void;
  saving: boolean;
  reading: boolean;
  onReadAloud: () => void;
  onStopReading: () => void;
  voiceConfirm: { supported: boolean; listening: boolean; heard: string | null; onToggle: () => void };
}) {
  const [editing, setEditing] = useState(false);
  const [showErrors, setShowErrors] = useState(false);
  const [photoBusy, setPhotoBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const errors = reviewErrors(draft);

  const set = <K extends keyof ComplaintDraft>(k: K, v: ComplaintDraft[K]) => onChange({ ...draft, [k]: v });

  function confirm() {
    if (errors.length) {
      setShowErrors(true);
      setEditing(true);
      return;
    }
    onConfirm();
  }

  async function onPhoto(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    setPhotoBusy(true);
    try {
      set("photo", await downscale(f));
    } catch {
      /* unsupported image */
    } finally {
      setPhotoBusy(false);
    }
  }

  const urgencies: { v: Urgency; k: "urgHigh" | "urgNormal" | "urgUnknown" }[] = [
    { v: "high", k: "urgHigh" },
    { v: "normal", k: "urgNormal" },
    { v: "not_specified", k: "urgUnknown" },
  ];
  const fieldCls =
    "w-full rounded-2xl bg-canvas px-3.5 py-3 text-[15px] text-navy ring-1 ring-line outline-none focus:ring-2 focus:ring-brand/40";
  const err = (k: keyof ComplaintDraft) => showErrors && errors.includes(k);

  return (
    <div className="animate-fade-up">
      <div className="mb-5">
        <h1 className="text-2xl font-bold tracking-tight text-navy sm:text-3xl">{t(lang, "reviewTitle")}</h1>
        <p className="mt-1.5 text-sm text-muted">{t(lang, "reviewSub")}</p>
      </div>

      <div className="overflow-hidden rounded-3xl bg-white shadow-card ring-1 ring-line/60">
        {!editing ? (
          <div className="divide-y divide-line/70">
            <div className="flex items-center gap-3.5 p-5">
              <CategoryBadge category={draft.category} className="h-12 w-12" />
              <div>
                <div className="text-xs font-medium uppercase tracking-wide text-muted">{t(lang, "fCategory")}</div>
                <div className="text-lg font-semibold text-navy">
                  {draft.category ? CATEGORY_LABELS[draft.category][lang] : "—"}
                </div>
              </div>
              <UrgencyChip urgency={draft.urgency} lang={lang} />
            </div>
            <Row label={t(lang, "fDescription")}>
              <p className="text-[15px] leading-relaxed text-navy">{draft.description || "—"}</p>
            </Row>
            <Row label={t(lang, "fLocality")}>
              <p className="flex items-start gap-2 text-[15px] text-navy">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-brand" />
                <span>
                  {draft.locality || <span className="text-rose-600">{t(lang, "required")}</span>}, {draft.city}
                  {draft.landmark && <span className="block text-sm text-muted">{draft.landmark}</span>}
                </span>
              </p>
              {draft.latitude != null && draft.longitude != null && (
                <p className="mt-1.5 pl-6 font-mono text-xs text-muted">
                  GPS {draft.latitude.toFixed(5)}, {draft.longitude.toFixed(5)}
                </p>
              )}
            </Row>
            <Row label={t(lang, "fPhoto")}>
              <PhotoField
                photo={draft.photo}
                busy={photoBusy}
                lang={lang}
                onPick={() => fileRef.current?.click()}
                onRemove={() => set("photo", null)}
              />
            </Row>
          </div>
        ) : (
          <div className="grid gap-4 p-5">
            <Field label={t(lang, "fCategory")} error={err("category") ? t(lang, "required") : null}>
              <select
                value={draft.category ?? ""}
                onChange={(e) => set("category", (e.target.value || null) as ComplaintDraft["category"])}
                className={fieldCls}
              >
                <option value="">—</option>
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {CATEGORY_LABELS[c][lang]}
                  </option>
                ))}
              </select>
            </Field>
            <Field label={t(lang, "fDescription")} error={err("description") ? t(lang, "required") : null}>
              <textarea
                rows={3}
                value={draft.description ?? ""}
                onChange={(e) => set("description", e.target.value)}
                className={`${fieldCls} resize-none`}
              />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label={t(lang, "fLocality")} error={err("locality") ? t(lang, "required") : null}>
                <input value={draft.locality ?? ""} onChange={(e) => set("locality", e.target.value)} className={fieldCls} />
              </Field>
              <Field label={t(lang, "fLandmark")}>
                <input
                  value={draft.landmark ?? ""}
                  onChange={(e) => set("landmark", e.target.value || null)}
                  className={fieldCls}
                />
              </Field>
            </div>
            <Field label={t(lang, "fUrgency")}>
              <div className="flex flex-wrap gap-2">
                {urgencies.map((u) => (
                  <button
                    key={u.v}
                    type="button"
                    onClick={() => set("urgency", u.v)}
                    className={`min-h-10 rounded-full px-3.5 text-sm font-medium ring-1 transition ${
                      draft.urgency === u.v ? "bg-navy text-white ring-navy" : "bg-white text-muted ring-line hover:text-navy"
                    }`}
                  >
                    {t(lang, u.k)}
                  </button>
                ))}
              </div>
            </Field>
            <Field label={t(lang, "fPhoto")}>
              <PhotoField
                photo={draft.photo}
                busy={photoBusy}
                lang={lang}
                onPick={() => fileRef.current?.click()}
                onRemove={() => set("photo", null)}
              />
            </Field>
            {draft.latitude != null && (
              <div className="flex items-center justify-between rounded-2xl bg-canvas px-3.5 py-2.5 text-xs text-muted ring-1 ring-line">
                <span className="font-mono">
                  GPS {draft.latitude.toFixed(5)}, {draft.longitude?.toFixed(5)}
                </span>
                <button
                  type="button"
                  onClick={() => onChange({ ...draft, latitude: null, longitude: null })}
                  className="font-medium text-rose-600"
                >
                  {t(lang, "removePhoto")}
                </button>
              </div>
            )}
          </div>
        )}
        <input ref={fileRef} type="file" accept="image/*" capture="environment" hidden onChange={onPhoto} />
      </div>

      {/* Actions */}
      <div className="mt-5 grid gap-3">
        <div className="grid grid-cols-2 gap-3">
          <button
            onClick={reading ? onStopReading : onReadAloud}
            className="flex min-h-12 items-center justify-center gap-2 rounded-2xl bg-white text-sm font-semibold text-navy shadow-card ring-1 ring-line/60 transition hover:bg-mist"
          >
            {reading ? <Square className="h-4 w-4 fill-current" /> : <Volume2 className="h-4 w-4" />}
            {reading ? t(lang, "stopReading") : t(lang, "readAloud")}
          </button>
          <button
            onClick={() => setEditing((v) => !v)}
            className="flex min-h-12 items-center justify-center gap-2 rounded-2xl bg-white text-sm font-semibold text-navy shadow-card ring-1 ring-line/60 transition hover:bg-mist"
          >
            <PencilLine className="h-4 w-4" />
            {editing ? t(lang, "doneEditing") : t(lang, "edit")}
          </button>
        </div>
        <button
          onClick={confirm}
          disabled={saving || submitted}
          className="flex min-h-14 items-center justify-center gap-2 rounded-2xl bg-brand text-base font-semibold text-white shadow-float transition hover:bg-brand-600 active:scale-[0.99] disabled:opacity-70"
        >
          {saving ? <Loader2 className="h-5 w-5 animate-spin" /> : <CheckCircle2 className="h-5 w-5" />}
          {t(lang, submitted ? "demoCreatedBtn" : "submitDemo")}
        </button>
        {showErrors && errors.length > 0 && (
          <p className="text-center text-sm text-rose-600">Please fill the required fields before confirming.</p>
        )}

        <div className="rounded-3xl bg-white p-4 text-sm text-slate-600 shadow-card ring-1 ring-line/60">
          <p>{t(lang, "demoExplain")}</p>
          {(

            <a
              href={OFFICIAL_APP_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-3 flex min-h-11 items-center justify-center gap-2 rounded-2xl text-sm font-medium text-muted ring-1 ring-line transition hover:bg-mist hover:text-navy"
            >
              {t(lang, "openSahaaya")}
              <ExternalLink className="h-4 w-4" />
            </a>
          )}
        </div>

        {voiceConfirm.supported && !editing && (
          <div className="mt-2 flex items-center gap-4 rounded-3xl bg-mist/70 p-4 ring-1 ring-brand/10">
            <MicButton
              size="md"
              state={saving ? "disabled" : voiceConfirm.listening ? "listening" : "idle"}
              onClick={voiceConfirm.onToggle}
              label={t(lang, "sayYes")}
            />
            <div className="min-w-0">
              <div className="font-semibold text-navy">{t(lang, "sayYes")}</div>
              <div className="mt-0.5 truncate text-sm text-muted">
                {voiceConfirm.listening ? t(lang, "listening") : voiceConfirm.heard ? `“${voiceConfirm.heard}”` : "ಹೌದು · हाँ · yes"}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="px-5 py-4">
      <div className="mb-1.5 text-xs font-medium uppercase tracking-wide text-muted">{label}</div>
      {children}
    </div>
  );
}

function Field({ label, error, children }: { label: string; error?: string | null; children: React.ReactNode }) {
  return (
    <label className="grid gap-1.5">
      <span className="flex items-center justify-between text-xs font-medium uppercase tracking-wide text-muted">
        {label}
        {error && <span className="normal-case tracking-normal text-rose-600">{error}</span>}
      </span>
      {children}
    </label>
  );
}

function UrgencyChip({ urgency, lang }: { urgency: Urgency; lang: Language }) {
  if (urgency === "not_specified") return null;
  const high = urgency === "high";
  return (
    <span
      className={`ml-auto rounded-full px-2.5 py-1 text-xs font-semibold ${high ? "bg-rose-50 text-rose-600" : "bg-slate-100 text-slate-600"}`}
    >
      {t(lang, high ? "urgHigh" : "urgNormal")}
    </span>
  );
}

function PhotoField({
  photo,
  busy,
  lang,
  onPick,
  onRemove,
}: {
  photo: string | null;
  busy: boolean;
  lang: Language;
  onPick: () => void;
  onRemove: () => void;
}) {
  if (photo)
    return (
      <div className="flex items-end gap-3">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={photo} alt="Attached photo" className="h-28 w-40 rounded-2xl object-cover ring-1 ring-line" />
        <button type="button" onClick={onRemove} className="flex items-center gap-1 text-sm font-medium text-rose-600">
          <Trash2 className="h-4 w-4" /> {t(lang, "removePhoto")}
        </button>
      </div>
    );
  return (
    <button
      type="button"
      onClick={onPick}
      disabled={busy}
      className="flex min-h-11 items-center gap-2 rounded-2xl border border-dashed border-line px-4 text-sm font-medium text-muted transition hover:border-brand/40 hover:text-brand"
    >
      {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Camera className="h-4 w-4" />}
      {t(lang, "addPhoto")}
      <span className="text-xs font-normal">· stays on this device</span>
    </button>
  );
}
