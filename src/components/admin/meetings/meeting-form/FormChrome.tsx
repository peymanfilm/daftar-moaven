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
    // ——— سربرگ — با هالهٔ رنگی دستهٔ فعال ———
    <header className="relative shrink-0 overflow-hidden border-b border-cborder px-3.5 py-3.5 sm:px-4">
      <div
        className="pointer-events-none absolute inset-0 opacity-[0.08]"
        style={{ background: `radial-gradient(120% 190% at 88% 0%, ${activeTone.color}, transparent 62%)` }}
        aria-hidden
      />
      <div className="relative flex items-center gap-3">
        <span
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl shadow-sm"
          style={{ background: activeTone.soft, color: activeTone.color }}
          aria-hidden
        >
          <ActiveCategoryIcon size={20} />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <h2 id="meeting-form-title" className="truncate text-[17px] font-black text-ctext">
              {isEdit ? "ویرایش رویداد" : "رویداد جدید"}
            </h2>
            <span className="hidden shrink-0 rounded-full px-2 py-0.5 text-[11px] font-bold sm:inline-flex" style={{ background: activeTone.soft, color: activeTone.color }}>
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
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-cborder bg-ccard2 text-cmuted transition-colors hover:border-cdanger/50 hover:bg-cdanger/10 hover:text-cdanger"
          aria-label="بستن فرم"
        >
          <X size={16} />
        </button>
      </div>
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
    // ——— نشانگر مراحل — کنترل پله‌ای با پس‌زمینهٔ ملایم ———
    <ol
      className="no-scrollbar flex shrink-0 items-stretch gap-1.5 overflow-x-auto border-b border-cborder bg-ccard2/50 px-2.5 py-2 sm:px-3"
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
                "flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-right transition-all " +
                (active ? "bg-ccard-solid shadow-sm" : "border border-transparent hover:bg-ccard-solid/60")
              }
              style={active ? { border: `1.5px solid ${tone.color}` } : undefined}
            >
              <span
                className="num flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11.5px] font-black transition-colors"
                style={{
                  background: done ? "color-mix(in srgb, var(--success) 14%, transparent)" : active ? tone.color : tone.soft,
                  color: done ? "var(--success)" : active ? "#fff" : tone.color,
                }}
                aria-hidden
              >
                {done ? <Check size={12} /> : toFa(i + 1)}
              </span>
              <span
                className={
                  "min-w-0 flex-1 truncate text-[12.5px] font-extrabold " +
                  (active ? "text-ctext" : done ? "text-csoft" : "text-cmuted")
                }
              >
                {s.label}
              </span>
              <Icon
                size={13}
                className="hidden shrink-0 sm:block"
                style={{ color: active ? tone.color : done ? "var(--success)" : "var(--muted)" }}
                aria-hidden
              />
            </button>
          </li>
        );
      })}
    </ol>
  );
}

/** پانوشت چسبان — نقطه‌های پیشرفت، ناوبری مراحل، انصراف و ثبت */
export function MeetingFormFooter({
  step,
  stepOk,
  setStep,
  goNext,
  busy,
  submit,
  isEdit,
  onClose,
}: {
  step: number;
  stepOk: readonly boolean[];
  setStep: Dispatch<SetStateAction<number>>;
  goNext: () => void;
  busy: boolean;
  submit: () => Promise<void>;
  isEdit: boolean;
  onClose: () => void;
}) {
  return (
    // ——— پانوشت چسبان — نقطه‌های پیشرفت + ناوبری و ثبت ———
    <footer className="shrink-0 border-t border-cborder bg-ccard-solid px-3.5 py-2.5 sm:px-4">
      <div className="flex items-center justify-between gap-2">
        <div className="hidden min-w-0 items-center gap-1.5 sm:flex" aria-hidden>
          {STEPS.map((s, i) => {
            const done = i < step && stepOk[i];
            return (
              <span
                key={s.key}
                className="h-1.5 rounded-full transition-all"
                style={{
                  width: i === step ? 20 : 7,
                  background:
                    i === step
                      ? ACCENTS[s.tone].color
                      : done
                        ? "var(--success)"
                        : "color-mix(in srgb, var(--muted) 40%, transparent)",
                }}
              />
            );
          })}
        </div>
        <div className="flex flex-1 items-center justify-end gap-1.5 sm:flex-none">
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
      </div>
      <p className="mt-1.5 hidden text-[11px] font-semibold text-cmuted sm:block">
        میان‌بر: <span className="rounded border border-cborder bg-ccard2 px-1 py-0.5 text-[10.5px]">Ctrl</span> +{" "}
        <span className="rounded border border-cborder bg-ccard2 px-1 py-0.5 text-[10.5px]">Enter</span> برای ثبت —
        کلید Esc فرم را می‌بندد.
      </p>
    </footer>
  );
}
