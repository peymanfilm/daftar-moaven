"use client";

// گام ۱ — نوع رویداد — از CreateMeetingScreen جدا شده (طرح تقسیم، ردیف ۳)
import { Bookmark, Building2, Globe, Tag } from "lucide-react";
import { toFa } from "@/lib/format";
import { CATEGORIES, JALASEH_SUBTYPES, SUBTYPE_SHORT } from "../config";
import { Choice } from "../ui/Choice";
import { Section } from "../ui/Section";
import type { WizardCtl } from "../useCreateMeeting";
import { STEPS } from "./StepBar";
export function TypeStep({ c, onOpenTemplates }: { c: WizardCtl; onOpenTemplates: () => void }) {
  return (
    <>
      {/* مدخل ثبت سریع — الگوهای رویدادهای پرتکرار */}
      <button
        type="button"
        onClick={onOpenTemplates}
        className="flex w-full cursor-pointer items-center gap-3 rounded-2xl border border-cborder bg-ccard px-4 py-3.5 text-right transition-all hover:border-cprimary/40 active:scale-[0.99]"
        aria-label="استفاده از الگوی رویداد پرتکرار"
      >
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-cprimary-soft">
          <Bookmark size={18} className="text-cprimary" aria-hidden />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[14.5px] font-extrabold text-ctext">استفاده از الگو</span>
          <span className="mt-0.5 block text-[11.5px] leading-4 text-cmuted">
            ثبت سریع رویدادهای پرتکرار مثل «شورای مدیران» — عنوان و اعضا از قبل پر می‌شود
          </span>
        </span>
        <span className="shrink-0 rounded-full bg-cprimary-soft px-2 py-1 text-[11px] font-extrabold text-cprimary">
          سریع
        </span>
      </button>

      <Section icon={Tag} title="نوع رویداد" aside={<span className="num text-[12px] font-bold text-csoft">۱ از {toFa(STEPS.length)}</span>}>
        <div className="grid grid-cols-4 gap-2">
          {CATEGORIES.map((cat) => {
            const sel = cat.key === c.topCategory;
            const Icon = cat.icon;
            return (
              <button
                key={cat.key}
                type="button"
                onClick={() => c.applyCategory(cat.key)}
                aria-pressed={sel}
                className={
                  "flex min-h-[62px] flex-col items-center justify-center gap-1.5 rounded-xl border px-1 py-2 text-[12.5px] font-bold transition-colors " +
                  (sel
                    ? "border-cprimary bg-cprimary-soft text-cprimary"
                    : "border-cborder bg-ccard2 text-csoft hover:border-cprimary/40 hover:text-ctext")
                }
              >
                <Icon size={17} aria-hidden />
                {cat.label}
              </button>
            );
          })}
        </div>

        <div className="mt-3 grid grid-cols-2 gap-2">
          <Choice selected={c.scope === "internal"} onClick={() => c.applyScope("internal")} icon={Building2}>
            درون سازمانی
          </Choice>
          <Choice selected={c.scope === "external"} onClick={() => c.applyScope("external")} icon={Globe}>
            برون سازمانی
          </Choice>
        </div>

        {c.topCategory === "jalaseh" && c.scope === "internal" && (
          <div className="mt-3">
            <span className="mb-1.5 block text-[12px] text-cmuted">سطح برگزاری</span>
            <div className="flex flex-wrap gap-2">
              {JALASEH_SUBTYPES.map((t) => (
                <Choice key={t} selected={c.meetingType === t} onClick={() => c.setMeetingType(t)}>
                  {SUBTYPE_SHORT[t]}
                </Choice>
              ))}
            </div>
          </div>
        )}

        <p className="mt-3 text-[11.5px] leading-5 text-cmuted">
          نوع را انتخاب کنید و «مرحلهٔ بعد» را بزنید — عنوان، تاریخ و مکان در مرحلهٔ بعد تکمیل می‌شود.
        </p>
      </Section>
    </>
  );
}

/* ============ مرحلهٔ ۲ — زمان و مکان ============ */
