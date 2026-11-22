"use client";

// کروم دیالوگ ثبت/ویرایش رویداد — سربرگ، نشانگر مراحل و پانوشت چسبان
// از MeetingFormDialog جدا شده (طرح تقسیم، ردیف ۲)

import type { Dispatch, SetStateAction } from "react";
import { Check, ChevronLeft, ChevronRight, X } from "lucide-react";
import { meetingBadgeLabel, type MeetingScope, type MeetingType } from "@/lib/types";
import { fmtJDateLong } from "@/lib/jalali";
import { toFa } from "@/lib/format";
import type { CategoryDef } from "@/components/app/create-meeting/config";
import { ACCENTS, STEPS } from "./constants";
import { AdminButton } from "../../ui";

/** سربرگ دیالوگ — آیکون دسته، عنوان، وضعیت و دکمهٔ بستن */
export function MeetingFormHeader({
  isEdit,
  type,
  scope,
  date,
  activeCategory,
  ActiveCategoryIcon,
  activeTone,
  onClose,
}: {
  isEdit: boolean;
  type: MeetingType;
  scope: MeetingScope;
  date: string;
  activeCategory: CategoryDef;
  ActiveCategoryIcon: React.ElementType;
  activeTone: { color: string; soft: string };
  onClose: () => void;
}) {
  return (
    // ——— سربرگ ———
    <header className="flex shrink-0 items-center gap-3 border-b border-cborder px-3.5 py-3 sm:px-4">
      <span
        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
        style={{ background: activeTone.soft, color: activeTone.color }}
        aria-hidden
      >
        <ActiveCategoryIcon size={18} />
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <h2 id="meeting-form-title" className="truncate text-[16px] font-black text-ctext">
            {isEdit ? "ویرایش رویداد" : "رویداد جدید"}
          </h2>
          <span className="hidden shrink-0 rounded-full border border-cborder bg-ccard2 px-2 py-0.5 text-[11px] font-bold text-csoft sm:inline-flex">
            {meetingBadgeLabel(type)}
          </span>
        </div>
        <p className="mt-0.5 flex items-center gap-1.5 truncate text-[12px] font-semibold text-cmuted">
          <span style={{ color: activeTone.color }}>{activeCategory.label}</span>
          <span aria-hidden>·</span>
          {scope === "internal" ? "درون سازمانی" : "برون سازمانی"}
          <span aria-hidden>·</span>
          <span className="num">{fmtJDateLong(date)}</span>
        </p>
      </div>
      <button
        type="button"
        onClick={onClose}
        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-cborder bg-ccard2 text-cmuted transition-colors hover:text-ctext"
        aria-label="بستن فرم"
      >
        <X size={16} />
      </button>
    </header>
  );
}

/** نشانگر مراحل — با وضعیت واقعی هر مرحله (stepOk) و پرش با اعتبارسنجی */
export function MeetingFormSteps({
  step,
  stepOk,
  goToStep,
}: {
  step: number;
  stepOk: readonly boolean[];
  goToStep: (target: number) => void;
}) {
  return (
    // ——— نشانگر مراحل ———
    <ol
      className="no-scrollbar flex shrink-0 items-stretch gap-1.5 overflow-x-auto border-b border-cborder px-3 py-2 sm:px-4"
      aria-label="مراحل ثبت رویداد"
    >
      {STEPS.map((s, i) => {
        const tone = ACCENTS[s.tone];
        const active = i === step;
        // «کامل‌شده» با وضعیت واقعی فرم — نه فقط ایندکس مرحله
        const done = i < step && stepOk[i];
        const Icon = s.icon;
        return (
          <li key={s.key} className="min-w-0 flex-1">
            <button
              type="button"
              onClick={() => goToStep(i)}
              aria-current={active ? "step" : undefined}
              title={done ? `${s.label} — کامل‌شده` : s.label}
              className={
                "flex w-full items-center gap-2 rounded-xl border px-2.5 py-2 text-right transition-colors " +
                (active ? "bg-ccard2" : "border-transparent hover:bg-ccard2/60")
              }
              style={active ? { borderColor: tone.color, background: tone.soft } : undefined}
            >
              <span
                className="num flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11.5px] font-black"
                style={{
                  background: done ? "color-mix(in srgb, var(--success) 14%, transparent)" : tone.soft,
                  color: done ? "var(--success)" : tone.color,
                }}
                aria-hidden
              >
                {done ? <Check size={12} /> : toFa(i + 1)}
              </span>
              <span
                className={"min-w-0 flex-1 truncate text-[12.5px] font-extrabold " + (active ? "" : "text-csoft")}
                style={active ? { color: tone.color } : undefined}
              >
                {s.label}
              </span>
              <Icon
                size={13}
                className="hidden shrink-0 sm:block"
                style={{ color: active ? tone.color : "var(--muted)" }}
                aria-hidden
              />
            </button>
          </li>
        );
      })}
    </ol>
  );
}

/** پانوشت چسبان — ناوبری مراحل، انصراف و ثبت */
export function MeetingFormFooter({
  step,
  setStep,
  goNext,
  busy,
  submit,
  isEdit,
  onClose,
}: {
  step: number;
  setStep: Dispatch<SetStateAction<number>>;
  goNext: () => void;
  busy: boolean;
  submit: () => Promise<void>;
  isEdit: boolean;
  onClose: () => void;
}) {
  return (
    // ——— پانوشت چسبان ———
    <footer className="shrink-0 border-t border-cborder bg-ccard-solid px-3.5 py-2.5 sm:px-4">
      <div className="flex items-center justify-end gap-1.5">
        {step > 0 && (
          <AdminButton
            onClick={() => setStep((s) => Math.max(0, s - 1))}
            className="min-h-[40px] px-2.5"
            aria-label="مرحلهٔ قبل"
            title="مرحلهٔ قبل"
          >
            <ChevronRight size={16} aria-hidden />
          </AdminButton>
        )}
        <AdminButton onClick={onClose} className="min-h-[40px]">
          انصراف
        </AdminButton>
        {step < STEPS.length - 1 ? (
          <AdminButton tone="primary" onClick={goNext} className="min-h-[40px] px-4">
            مرحلهٔ بعد
            <ChevronLeft size={15} aria-hidden />
          </AdminButton>
        ) : (
          <AdminButton
            tone="primary"
            busy={busy}
            onClick={() => void submit()}
            className="min-h-[40px] px-4"
          >
            <Check size={15} />
            {isEdit ? "ذخیرهٔ تغییرات" : "ثبت رویداد"}
          </AdminButton>
        )}
      </div>
      <p className="mt-1.5 hidden text-[11px] font-semibold text-cmuted sm:block">
        میان‌بر: <span className="rounded border border-cborder bg-ccard2 px-1 py-0.5 text-[10.5px]">Ctrl</span> +{" "}
        <span className="rounded border border-cborder bg-ccard2 px-1 py-0.5 text-[10.5px]">Enter</span> برای ثبت —
        کلید Esc فرم را می‌بندد.
      </p>
    </footer>
  );
}
