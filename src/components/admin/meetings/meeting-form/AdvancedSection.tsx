"use client";

// مرحلهٔ «تنظیمات پیشرفته» — پیوند ماموریت، تکرار، یادداشت محرمانه و ذخیره به‌عنوان الگو
// از MeetingFormDialog جدا شده (طرح تقسیم، ردیف ۲)

import type { Dispatch, SetStateAction } from "react";
import { Bookmark, CalendarDays, Repeat, Settings2 } from "lucide-react";
import { J_WEEKDAYS, fmtJDateLong, jalaliDow, keyToDate } from "@/lib/jalali";
import type { Mission } from "@/lib/types";
import { AdminInput, AdminSelect, AdminTextarea, Field, inputClass } from "../../ui";
import { ErrorNote, Section, ToggleRow } from "./form-fields";

export function AdvancedSection({
  step,
  missionOptions,
  missionId,
  setMissionId,
  recurring,
  setRecurring,
  recurPattern,
  setRecurPattern,
  recurDays,
  setRecurDays,
  recurDayOfMonth,
  setRecurDayOfMonth,
  recurEnd,
  setRecurEnd,
  setPickRecurEnd,
  date,
  note,
  setNote,
  showErrors,
  isEdit,
  tplName,
  setTplName,
  tplSaving,
  saveTemplateFromForm,
}: {
  step: number;
  missionOptions: Mission[];
  missionId: string;
  setMissionId: Dispatch<SetStateAction<string>>;
  recurring: boolean;
  setRecurring: Dispatch<SetStateAction<boolean>>;
  recurPattern: "weekly" | "monthly";
  setRecurPattern: Dispatch<SetStateAction<"weekly" | "monthly">>;
  recurDays: number[];
  setRecurDays: Dispatch<SetStateAction<number[]>>;
  recurDayOfMonth: number;
  setRecurDayOfMonth: Dispatch<SetStateAction<number>>;
  recurEnd: string;
  setRecurEnd: Dispatch<SetStateAction<string>>;
  setPickRecurEnd: Dispatch<SetStateAction<boolean>>;
  date: string;
  note: string;
  setNote: Dispatch<SetStateAction<string>>;
  showErrors: boolean;
  isEdit: boolean;
  tplName: string;
  setTplName: Dispatch<SetStateAction<string>>;
  tplSaving: boolean;
  saveTemplateFromForm: () => Promise<void>;
}) {
  return (
    <Section
      id="advanced"
      open={step === 3}
      tone="neutral"
      icon={<Settings2 size={15} />}
      title="تنظیمات پیشرفته"
      hint="ماموریت، تکرار و یادداشت محرمانه"
      status={recurring ? (recurPattern === "weekly" ? "تکرار هفتگی" : "تکرار ماهانه") : undefined}
    >
      {/* پیوند ماموریت — فقط وقتی ماموریت جاری/آینده وجود دارد نمایش داده می‌شود */}
      {missionOptions.length > 0 && (
        <Field label="پیوند ماموریت (اختیاری)">
          <AdminSelect value={missionId} onChange={(e) => setMissionId(e.target.value)}>
            <option value="">—</option>
            {missionOptions.map((m) => (
              <option key={m.id} value={m.id}>
                {m.title}
              </option>
            ))}
          </AdminSelect>
        </Field>
      )}

      <ToggleRow
        checked={recurring}
        onChange={(v) => {
          setRecurring(v);
          if (v && recurDays.length === 0) setRecurDays([jalaliDow(keyToDate(date))]);
        }}
        icon={<Repeat size={15} />}
        label="تکرار رویداد"
        description="برای جلسات دوره‌ای — هفتگی یا ماهانه"
      />

      {recurring && (
        <div className="space-y-2.5 rounded-xl border border-cborder bg-ccard2 p-2.5">
          <div className="flex rounded-lg border border-cborder bg-ccard p-1">
            {(
              [
                { key: "weekly", label: "هفتگی" },
                { key: "monthly", label: "ماهانه" },
              ] as { key: "weekly" | "monthly"; label: string }[]
            ).map((p) => (
              <button
                key={p.key}
                type="button"
                onClick={() => setRecurPattern(p.key)}
                aria-pressed={recurPattern === p.key}
                className={`min-h-[32px] flex-1 rounded-md text-[12.5px] font-bold transition-colors ${
                  recurPattern === p.key ? "bg-cprimary text-white" : "text-cmuted hover:text-ctext"
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>

          {recurPattern === "weekly" ? (
            <div className="flex flex-wrap gap-1.5">
              {J_WEEKDAYS.map((d, i) => {
                const on = recurDays.includes(i);
                return (
                  <button
                    key={d}
                    type="button"
                    onClick={() =>
                      setRecurDays((prev) => (prev.includes(i) ? prev.filter((x) => x !== i) : [...prev, i]))
                    }
                    aria-pressed={on}
                    className={`min-h-[34px] rounded-lg border px-3 text-[12.5px] font-bold transition-colors ${
                      on ? "border-cprimary bg-cprimary text-white" : "border-cborder bg-ccard text-cmuted"
                    }`}
                  >
                    {d}
                  </button>
                );
              })}
              {showErrors && recurDays.length === 0 && <ErrorNote>حداقل یک روز هفته را انتخاب کنید.</ErrorNote>}
            </div>
          ) : (
            <Field label="روز ماه">
              <AdminInput
                dir="ltr"
                className="num text-left"
                type="number"
                min={1}
                max={31}
                value={recurDayOfMonth}
                onChange={(e) => setRecurDayOfMonth(Math.min(31, Math.max(1, Number(e.target.value) || 1)))}
              />
            </Field>
          )}

          <Field label="تاریخ پایان تکرار (اختیاری)">
            <button
              type="button"
              className={inputClass + " flex items-center justify-between gap-2"}
              onClick={() => setPickRecurEnd(true)}
            >
              <span className="num">{recurEnd ? fmtJDateLong(recurEnd) : "بدون پایان"}</span>
              <CalendarDays size={15} className="text-cmuted" aria-hidden />
            </button>
          </Field>
        </div>
      )}

      <Field label="یادداشت محرمانه">
        <AdminTextarea value={note} onChange={(e) => setNote(e.target.value)} />
      </Field>

      {/* ذخیره به‌عنوان الگو — برای ثبت سریع رویدادهای پرتکرار با تاریخ نامنظم */}
      {!isEdit && (
        <div className="rounded-xl border border-cborder bg-ccard2 p-2.5">
          <p className="mb-1.5 flex items-center gap-1.5 text-[12.5px] font-extrabold text-csoft">
            <Bookmark size={14} className="text-cprimary" aria-hidden />
            ذخیره به‌عنوان الگو
          </p>
          <p className="mb-2 text-[11px] leading-4 text-cmuted">
            عنوان، اعضا، مکان و تنظیمات فعلی برای ثبت سریع دوباره ذخیره می‌شود — وضعیت
            برگزاری، پاسخ حاضرین و یادداشت محرمانه در الگو ذخیره نمی‌شود.
          </p>
          <div className="flex items-center gap-1.5">
            <input
              value={tplName}
              onChange={(e) => setTplName(e.target.value)}
              placeholder="نام الگو — مثال: شورای مدیران"
              className="min-w-0 flex-1 rounded-lg border border-cborder bg-ccard px-2.5 py-2 text-[12.5px] font-bold outline-none placeholder:text-cmuted focus:border-cprimary/60"
            />
            <button
              type="button"
              onClick={() => void saveTemplateFromForm()}
              disabled={tplSaving}
              className="flex h-[38px] shrink-0 items-center gap-1 rounded-lg bg-cprimary px-3 text-[12.5px] font-extrabold text-white transition-transform active:scale-95 disabled:opacity-60"
              aria-busy={tplSaving}
            >
              <Bookmark size={13} aria-hidden />
              {tplSaving ? "…" : "ذخیره"}
            </button>
          </div>
        </div>
      )}
    </Section>
  );
}
