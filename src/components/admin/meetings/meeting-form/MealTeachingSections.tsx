"use client";

// مرحله‌های «پذیرایی» و «مشخصات آموزشی» — از MeetingFormDialog جدا شده (طرح تقسیم، ردیف ۲)

import type { Dispatch, SetStateAction } from "react";
import { Coffee, GraduationCap } from "lucide-react";
import { MEAL_TYPE_LABEL } from "@/lib/sms-templates";
import type { MealType } from "@/lib/types";
import { AdminInput, Field } from "../../ui";
import { Section, ToggleRow } from "./form-fields";
import { MEAL_TYPES } from "./constants";

/** پذیرایی و وعدهٔ غذایی — اختیاری */
export function MealSection({
  step,
  mealEnabled,
  setMealEnabled,
  mealType,
  setMealType,
  mealNotes,
  setMealNotes,
}: {
  step: number;
  mealEnabled: boolean;
  setMealEnabled: Dispatch<SetStateAction<boolean>>;
  mealType: MealType;
  setMealType: Dispatch<SetStateAction<MealType>>;
  mealNotes: string;
  setMealNotes: Dispatch<SetStateAction<string>>;
}) {
  return (
    <Section
      id="meal"
      open={step === 3}
      tone="primary"
      icon={<Coffee size={15} />}
      title="پذیرایی و وعدهٔ غذایی"
      hint="اختیاری — فقط رویدادهای همراه وعده"
      status={mealEnabled ? MEAL_TYPE_LABEL[mealType] : undefined}
    >
      <ToggleRow
        checked={mealEnabled}
        onChange={setMealEnabled}
        icon={<Coffee size={15} />}
        label="این رویداد همراه با وعدهٔ غذایی است"
        description="با فعال‌کردن، نوع وعده و توضیحات پذیرایی نمایش داده می‌شود"
      />

      {mealEnabled && (
        <>
          <div className="flex flex-wrap gap-2">
            {MEAL_TYPES.map((mt) => (
              <button
                key={mt}
                type="button"
                onClick={() => setMealType(mt)}
                aria-pressed={mealType === mt}
                className={`min-h-[36px] rounded-xl border px-3.5 text-[12.5px] font-bold transition-colors ${
                  mealType === mt
                    ? "border-cprimary bg-cprimary-soft text-cprimary"
                    : "border-cborder bg-ccard text-csoft hover:border-cprimary/40"
                }`}
              >
                {MEAL_TYPE_LABEL[mt]}
              </button>
            ))}
          </div>
          <AdminInput
            value={mealNotes}
            onChange={(e) => setMealNotes(e.target.value)}
            placeholder="توضیحات پذیرایی — مثال: رستوران طبقهٔ همکف"
            aria-label="توضیحات پذیرایی"
          />
        </>
      )}
    </Section>
  );
}

/** مشخصات آموزشی — فقط برای رویدادهای تدریس */
export function TeachingSection({
  step,
  term,
  setTerm,
  courseName,
  setCourseName,
  className,
  setClassName,
  sessionNumber,
  setSessionNumber,
}: {
  step: number;
  term: string;
  setTerm: Dispatch<SetStateAction<string>>;
  courseName: string;
  setCourseName: Dispatch<SetStateAction<string>>;
  className: string;
  setClassName: Dispatch<SetStateAction<string>>;
  sessionNumber: string;
  setSessionNumber: Dispatch<SetStateAction<string>>;
}) {
  return (
    <Section
      id="teaching"
      open={step === 3}
      tone="warn"
      icon={<GraduationCap size={15} />}
      title="مشخصات آموزشی"
      hint="فقط برای رویدادهای تدریس"
      status={courseName.trim() ? courseName.trim() : undefined}
    >
      <div className="grid grid-cols-2 gap-2.5">
        <Field label="ترم">
          <AdminInput value={term} onChange={(e) => setTerm(e.target.value)} placeholder="مثال: ۱۴۰۴-۲" />
        </Field>
        <Field label="نام درس">
          <AdminInput value={courseName} onChange={(e) => setCourseName(e.target.value)} />
        </Field>
        <Field label="کلاس/رشته">
          <AdminInput
            value={className}
            onChange={(e) => setClassName(e.target.value)}
            placeholder="مثال: دهم ریاضی"
          />
        </Field>
        <Field label="شماره جلسه">
          <AdminInput
            dir="ltr"
            className="num text-left"
            value={sessionNumber}
            onChange={(e) => setSessionNumber(e.target.value)}
            placeholder="1"
          />
        </Field>
      </div>
    </Section>
  );
}
