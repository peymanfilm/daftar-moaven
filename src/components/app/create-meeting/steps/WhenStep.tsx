"use client";

// گام ۲ — زمان و مکان — از CreateMeetingScreen جدا شده (طرح تقسیم، ردیف ۳)
import { AlertTriangle, CalendarDays, Clock, MapPin, PenLine, ScrollText } from "lucide-react";
import { usePersonLookup } from "@/hooks/use-people";
import { fmtDuration, fmtTime, toFa } from "@/lib/format";
import { fmtJDateLong } from "@/lib/jalali";
import { DURATIONS, durationChipLabel } from "../config";
import { Choice } from "../ui/Choice";
import { ErrorLine } from "../ui/ErrorLine";
import { PickerRow } from "../ui/PickerRow";
import { Section } from "../ui/Section";
import type { WizardCtl } from "../useCreateMeeting";
export function WhenStep({ c, showErrors }: { c: WizardCtl; showErrors: boolean }) {
  const personById = usePersonLookup();
  return (
    <>
      {/* عنوان — الزامی */}
      <Section icon={PenLine} title="نام رویداد" htmlFor="meeting-title" required>
        <input
          id="meeting-title"
          value={c.title}
          onChange={(e) => {
            c.setTitle(e.target.value);
            if (c.titleError && e.target.value.trim()) c.setTitleError(null);
          }}
          onBlur={() => c.setTitleError(c.title.trim() ? null : "عنوان رویداد را وارد کنید")}
          dir="rtl"
          aria-invalid={!!c.titleError}
          aria-describedby={c.titleError ? "meeting-title-error" : "meeting-title-hint"}
          placeholder="مثال: جلسهٔ هماهنگی معاونین"
          className={
            "w-full rounded-xl border bg-ccard2 px-3.5 py-3 text-right text-[16px] font-bold outline-none transition-colors placeholder:font-medium placeholder:text-cmuted focus:border-cprimary/60 " +
            (c.titleError ? "border-cdanger" : "border-cborder")
          }
        />
        {c.titleError ? (
          <ErrorLine id="meeting-title-error">{c.titleError}</ErrorLine>
        ) : (
          <p id="meeting-title-hint" className="mt-1.5 text-[11.5px] text-cmuted">
            همین عنوان در تقویم و کارتابل حاضرین نمایش داده می‌شود.
          </p>
        )}
        <div className="mt-3">
          <label htmlFor="meeting-agenda" className="mb-1 flex items-center gap-1.5 text-[11.5px] text-cmuted">
            <ScrollText size={12} aria-hidden />
            شرح جلسه / دستور جلسه (اختیاری)
          </label>
          <textarea
            id="meeting-agenda"
            value={c.agenda}
            onChange={(e) => c.setAgenda(e.target.value)}
            rows={2}
            placeholder="مثال: بررسی پیشنهادهای همکاری و تعیین مسئول پیگیری"
            className="w-full resize-none rounded-xl border border-cborder bg-ccard2 px-3.5 py-2.5 text-[14px] font-semibold leading-6 outline-none placeholder:font-medium placeholder:text-cmuted focus:border-cprimary/60"
          />
        </div>
      </Section>

      <Section
        icon={CalendarDays}
        title="تاریخ و زمان"
        required
        aside={<span className="num text-[12px] font-bold text-csoft">{fmtDuration(c.end - c.start)}</span>}
      >
        <div className="mb-2 flex gap-2">
          {c.dateShortcuts.map((d) => (
            <Choice key={d.key} selected={c.dateKey === d.key} onClick={() => c.setDateKey(d.key)} className="flex-1">
              {d.label}
            </Choice>
          ))}
        </div>

        <PickerRow
          icon={CalendarDays}
          label="تاریخ برگزاری"
          value={fmtJDateLong(c.dateKey)}
          placeholder="انتخاب تاریخ"
          onClick={() => c.setPickDate(true)}
        />

        <div className="mt-2 grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => c.setPickStart(true)}
            className="flex min-h-[52px] items-center gap-2 rounded-xl border border-cborder bg-ccard2 px-3 py-2 text-right transition-colors hover:border-cprimary/40"
            aria-label="انتخاب ساعت شروع"
          >
            <Clock size={15} className="text-cprimary" aria-hidden />
            <span>
              <span className="block text-[11px] text-cmuted">شروع</span>
              <span className="num block text-[15.5px] font-extrabold">{fmtTime(c.start)}</span>
            </span>
          </button>
          <button
            type="button"
            onClick={() => c.setPickEnd(true)}
            className="flex min-h-[52px] items-center gap-2 rounded-xl border border-cborder bg-ccard2 px-3 py-2 text-right transition-colors hover:border-cprimary/40"
            aria-label="انتخاب ساعت پایان"
          >
            <Clock size={15} className="text-cprimary" aria-hidden />
            <span>
              <span className="block text-[11px] text-cmuted">پایان</span>
              <span className="num block text-[15.5px] font-extrabold">{fmtTime(c.end)}</span>
            </span>
          </button>
        </div>

        {c.timeError && <ErrorLine id="meeting-time-error">{c.timeError}</ErrorLine>}

        <span className="mb-1.5 mt-3 block text-[12px] text-cmuted">مدت رویداد</span>
        <div className="no-scrollbar flex gap-2 overflow-x-auto pb-0.5">
          {DURATIONS.map((d) => (
            <Choice
              key={d}
              selected={c.end - c.start === d}
              onClick={() => c.setEnd(Math.min(24 * 60, c.start + d))}
              className="shrink-0"
            >
              {durationChipLabel(d)}
            </Choice>
          ))}
        </div>

        {c.isRecurring && (
          <p className="mt-2 text-[11.5px] text-cmuted">
            تاریخ و ساعت بالا برای نخستین تکرار ثبت می‌شود.
          </p>
        )}

        {/* هشدار تداخل — با پیشنهاد بازهٔ آزاد */}
        {c.conflicts.length > 0 && (
          <div className="mt-3 rounded-xl border border-cdanger/40 bg-cdanger/10 px-3 py-2.5">
            <p className="flex items-center gap-1.5 text-[13px] font-bold text-cdanger">
              <AlertTriangle size={13} aria-hidden />
              تداخل با {toFa(c.conflicts.length)} رویدادٔ دیگر
            </p>
            <ul className="mt-1 space-y-0.5">
              {c.conflicts.slice(0, 2).map((cf: { personId: string; meeting: { id: string; title: string; start: number; end: number } }) => (
                <li key={cf.meeting.id} className="truncate text-[11.5px] text-csoft">
                  {personById(cf.personId).name} — {cf.meeting.title} (
                  <span className="num">
                    {fmtTime(cf.meeting.start)}–{fmtTime(cf.meeting.end)}
                  </span>
                  )
                </li>
              ))}
            </ul>
            {c.suggested && (
              <button
                type="button"
                onClick={c.applySuggested}
                className="num mt-2 flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-lg border border-cdanger/40 bg-ccard px-2 py-1.5 text-[12.5px] font-bold text-cdanger transition-colors hover:bg-cdanger/10"
              >
                <Clock size={12} aria-hidden />
                استفاده از بازهٔ آزاد {fmtTime(c.suggested.start)}–{fmtTime(c.suggested.end)}
              </button>
            )}
          </div>
        )}
      </Section>

      <Section icon={MapPin} title="محل برگزاری" required>
        <PickerRow
          icon={MapPin}
          label="مکان"
          value={c.location || undefined}
          placeholder="انتخاب محل"
          onClick={() => c.setPickLoc(true)}
          muted={!c.location}
        />
        {showErrors && !c.location.trim() && (
          <ErrorLine id="meeting-location-error">مکان رویداد را انتخاب کنید</ErrorLine>
        )}
        {/* جزئیات مکان — گزینهٔ کم‌استفاده در بخش بازشونده */}
        <details className="mt-2 rounded-xl border border-cborder bg-ccard2">
          <summary className="flex cursor-pointer select-none items-center gap-2 px-3 py-2.5 text-[12.5px] font-bold text-csoft">
            <MapPin size={13} className="text-cmuted" aria-hidden />
            آدرس و توضیحات مکان (اختیاری)
          </summary>
          <div className="grid grid-cols-1 gap-2 px-3 pb-3">
            <input
              value={c.locationAddress}
              onChange={(e) => c.setLocationAddress(e.target.value)}
              placeholder="آدرس — مثال: ساختمان مرکزی، طبقهٔ دوم"
              className="w-full rounded-xl border border-cborder bg-ccard px-3 py-2.5 text-[13.5px] font-semibold outline-none placeholder:font-medium placeholder:text-cmuted focus:border-cprimary/60"
            />
            <input
              value={c.locationNotes}
              onChange={(e) => c.setLocationNotes(e.target.value)}
              placeholder="توضیح — مثال: از در ورودی شمالی"
              className="w-full rounded-xl border border-cborder bg-ccard px-3 py-2.5 text-[13.5px] font-semibold outline-none placeholder:font-medium placeholder:text-cmuted focus:border-cprimary/60"
            />
          </div>
        </details>
      </Section>
    </>
  );
}

/* ============ مرحلهٔ ۳ — افراد ============ */
