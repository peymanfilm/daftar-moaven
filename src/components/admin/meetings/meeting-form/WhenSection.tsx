"use client";

// مرحلهٔ «زمان و مکان» — عنوان، شرح، تاریخ، ساعت، تداخل‌ها و مکان
// از MeetingFormDialog جدا شده (طرح تقسیم، ردیف ۲)

import type { Dispatch, SetStateAction } from "react";
import { AlertTriangle, CalendarClock, CalendarDays, Clock3 } from "lucide-react";
import type { AdminLocation } from "@/lib/admin-api";
import type { Meeting } from "@/lib/types";
import { clockToMin, fmtTime, minToClock, toFa } from "@/lib/format";
import { fmtJDate, fmtJDateLong } from "@/lib/jalali";
import { dayKeyInTz } from "@/lib/now";
import { DURATIONS, durationChipLabel } from "@/components/app/create-meeting/config";
import { QUICK_DATE_OFFSETS } from "./constants";
import { AdminInput, AdminTextarea, Field, inputClass } from "../../ui";
import { TimeField } from "../../TimeField";
import { ErrorNote, Section } from "./form-fields";
import { LocationCombobox, shiftDayKeys } from "./LocationCombobox";

export function WhenSection({
  step,
  title,
  setTitle,
  agenda,
  setAgenda,
  date,
  setDate,
  start,
  setStart,
  end,
  setEnd,
  showErrors,
  filledRequired,
  requiredChecks,
  conflicts,
  suggestion,
  location,
  setLocation,
  locations,
  locationAddress,
  setLocationAddress,
  setPickDate,
}: {
  step: number;
  title: string;
  setTitle: Dispatch<SetStateAction<string>>;
  agenda: string;
  setAgenda: Dispatch<SetStateAction<string>>;
  date: string;
  setDate: Dispatch<SetStateAction<string>>;
  start: string;
  setStart: Dispatch<SetStateAction<string>>;
  end: string;
  setEnd: Dispatch<SetStateAction<string>>;
  showErrors: boolean;
  filledRequired: number;
  requiredChecks: { key: string; label: string; ok: boolean }[];
  conflicts: Meeting[];
  suggestion: { start: number; end: number } | null;
  location: string;
  setLocation: Dispatch<SetStateAction<string>>;
  locations: AdminLocation[];
  locationAddress: string;
  setLocationAddress: Dispatch<SetStateAction<string>>;
  setPickDate: Dispatch<SetStateAction<boolean>>;
}) {
  return (
    <Section
      id="when"
      open={step === 1}
      tone="info"
      icon={<CalendarClock size={15} />}
      title="زمان و مکان"
      hint="عنوان، تاریخ، ساعت، محل و دستور جلسه"
      status={
        filledRequired === requiredChecks.length ? "کامل" : `${toFa(filledRequired)}/${toFa(requiredChecks.length)}`
      }
    >
      <Field label="عنوان جلسه *">
        <AdminInput
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="مثال: جلسهٔ هم‌اندیشی برنامهٔ عملیاتی"
          aria-invalid={showErrors && title.trim().length < 2}
          className={showErrors && title.trim().length < 2 ? "border-cdanger/60" : ""}
        />
        {showErrors && title.trim().length < 2 && <ErrorNote>عنوان باید حداقل ۲ حرف باشد.</ErrorNote>}
      </Field>

      <Field label="شرح جلسه / دستور جلسه (اختیاری)">
        <AdminTextarea
          value={agenda}
          onChange={(e) => setAgenda(e.target.value)}
          placeholder="مثال: بررسی پیشنهادهای همکاری و تعیین مسئول پیگیری"
        />
      </Field>

      <div>
        <div className="mb-1.5 flex items-center justify-between gap-2">
          <span className="text-[13px] font-bold text-csoft">تاریخ برگزاری</span>
          <div className="flex items-center gap-1.5">
            {QUICK_DATE_OFFSETS.map((q) => {
              // میان‌برهای تاریخ بر مبنای «امروزِ تهران» — هماهنگ با کل برنامه
              const key = shiftDayKeys(dayKeyInTz(new Date()), q.days);
              const selected = key === date;
              return (
                <button
                  key={q.days}
                  type="button"
                  onClick={() => setDate(key)}
                  aria-pressed={selected}
                  className={`rounded-full border px-2.5 py-1 text-[11.5px] font-bold transition-colors ${
                    selected
                      ? "border-cprimary bg-cprimary-soft text-cprimary"
                      : "border-cborder bg-ccard text-cmuted hover:text-ctext"
                  }`}
                >
                  {q.label}
                </button>
              );
            })}
          </div>
        </div>
        <button
          type="button"
          className={inputClass + " flex items-center justify-between gap-2"}
          onClick={() => setPickDate(true)}
        >
          <span className="num">{fmtJDateLong(date)}</span>
          <CalendarDays size={15} className="text-cmuted" aria-hidden />
        </button>
      </div>

      <div className="grid grid-cols-2 gap-2.5">
        <Field label="ساعت شروع">
          <TimeField value={start} onChange={setStart} ariaLabel="ساعت شروع" showPresets={false} />
        </Field>
        <Field label="ساعت پایان">
          <TimeField value={end} onChange={setEnd} ariaLabel="ساعت پایان" showPresets={false} />
        </Field>
      </div>
      {showErrors && clockToMin(end) <= clockToMin(start) && (
        <ErrorNote>ساعت پایان باید بعد از ساعت شروع باشد.</ErrorNote>
      )}

      <div>
        <p className="mb-1.5 text-[12px] font-bold text-cmuted">میان‌بر مدت رویداد</p>
        <div className="no-scrollbar flex gap-2 overflow-x-auto pb-0.5">
          {DURATIONS.map((d) => {
            const selected = clockToMin(end) - clockToMin(start) === d;
            return (
              <button
                key={d}
                type="button"
                onClick={() => setEnd(minToClock(Math.min(24 * 60, clockToMin(start) + d)))}
                aria-pressed={selected}
                className={
                  "min-h-[34px] shrink-0 rounded-full border px-3.5 text-[12.5px] font-bold transition-colors " +
                  (selected
                    ? "border-cprimary bg-cprimary text-white"
                    : "border-cborder bg-ccard text-csoft hover:border-cprimary/40 hover:text-ctext")
                }
              >
                {durationChipLabel(d)}
              </button>
            );
          })}
        </div>
        <p className="mt-1.5 flex items-center gap-1.5 text-[11.5px] font-semibold text-cmuted">
          <Clock3 size={12} aria-hidden />
          مدت این رویداد
          <span className="num font-extrabold text-ctext">
            {toFa(Math.max(0, clockToMin(end) - clockToMin(start)))} دقیقه
          </span>
        </p>
      </div>

      {conflicts.length > 0 && (
        <div className="rounded-xl border border-cwarn/40 bg-cwarn/8 px-3 py-2.5">
          <p className="flex items-center gap-1.5 text-[13px] font-extrabold text-cwarn">
            <AlertTriangle size={14} aria-hidden />
            تداخل زمانی با {toFa(conflicts.length)} رویداد دیگر
          </p>
          <ul className="mt-1.5 space-y-1">
            {conflicts.slice(0, 4).map((c) => (
              <li key={c.id} className="num text-[12px] font-semibold text-csoft">
                {fmtJDate(c.dateKey, { withYear: false })} · {fmtTime(c.start)}–{fmtTime(c.end)} · {c.title}
              </li>
            ))}
          </ul>
          {suggestion && (
            <button
              type="button"
              onClick={() => {
                setStart(minToClock(suggestion.start));
                setEnd(minToClock(suggestion.end));
              }}
              className="mt-2 inline-flex min-h-[34px] items-center gap-1.5 rounded-lg bg-cwarn px-3 text-[12.5px] font-bold text-white transition-opacity hover:opacity-90"
            >
              <Clock3 size={13} aria-hidden />
              استفاده از بازهٔ بدون تداخل: <span className="num">{fmtTime(suggestion.start)}–{fmtTime(suggestion.end)}</span>
            </button>
          )}
        </div>
      )}

      <Field label="مکان رویداد *">
        <LocationCombobox
          value={location}
          onChange={setLocation}
          options={locations}
          invalid={showErrors && !location.trim()}
        />
        {showErrors && !location.trim() ? (
          <ErrorNote>نام مکان الزامی است — از پیشنهادها انتخاب کنید یا نام جدید بنویسید.</ErrorNote>
        ) : (
          locations.length > 0 && (
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              <span className="text-[11px] font-bold text-cmuted">مکان‌های پرکاربرد:</span>
              {locations.slice(0, 4).map((l) => (
                <button
                  key={l.id}
                  type="button"
                  onClick={() => setLocation(l.name)}
                  className={
                    "rounded-full border px-2.5 py-0.5 text-[11.5px] font-bold transition-colors " +
                    (location === l.name
                      ? "border-cprimary bg-cprimary-soft text-cprimary"
                      : "border-cborder bg-ccard text-cmuted hover:text-ctext")
                  }
                >
                  {l.name}
                </button>
              ))}
            </div>
          )
        )}
      </Field>

      <Field label="آدرس مکان (اختیاری)">
        <AdminInput
          value={locationAddress}
          onChange={(e) => setLocationAddress(e.target.value)}
          placeholder="مثال: ساختمان مرکزی، طبقهٔ دوم"
        />
      </Field>
    </Section>
  );
}
