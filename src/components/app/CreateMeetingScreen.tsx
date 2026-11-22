"use client";

// صفحهٔ ثبت/ویرایش رویداد — ویزارد چهارمرحله‌ای، هم‌راستا با فرم وب و متناسب با موبایل
//
//   ۱) نوع رویداد (+ مدخل «استفاده از الگو» برای ثبت سریع رویدادهای پرتکرار)
//   ۲) زمان و مکان — عنوان، تاریخ/ساعت، مدت، مکان؛ جزئیات مکان در بخش بازشونده
//   ۳) افراد — حاضرین داخلی و مهمانان بیرونی
//   ۴) تکمیل و تنظیمات — تکرار/پذیرایی/واحدها/ماموریت (گزینه‌های کم‌استفاده) + خلاصهٔ مرور
//
// نوار پیشرفت با «وضعیت واقعی فرم» هماهنگ است: مرحلهٔ کامل‌شده = اعتبارسنجی همان
// مرحله پاس شده؛ بازگشت آزاد، ورود به جلو فقط با رعایت قواعد اعتبارسنجی؛ خطای ثبت
// کاربر را به مرحله و فیلد مربوط هدایت می‌کند. رفت‌وبرگشت داده‌ها را پاک نمی‌کند
// (وضعیت در useCreateMeeting و بالای ویزارد زندگی می‌کند).

import { useState } from "react";
import { toast } from "sonner";
import { usePersonLookup } from "@/hooks/use-people";
import { createMeetingTemplate, type MeetingTemplateInput } from "@/lib/endpoints";
import { useCreateMeeting } from "./create-meeting/useCreateMeeting";
import { STEPS, StepBar } from "./create-meeting/steps/StepBar";
import { TypeStep } from "./create-meeting/steps/TypeStep";
import { WhenStep } from "./create-meeting/steps/WhenStep";
import { PeopleStep } from "./create-meeting/steps/PeopleStep";
import { ExtraStep } from "./create-meeting/steps/ExtraStep";
import { ScreenHeader } from "./create-meeting/ScreenHeader";
import { ActionBar } from "./create-meeting/ActionBar";
import { ScreenSheets } from "./create-meeting/ScreenSheets";
import { SaveTemplateSheet } from "./create-meeting/SaveTemplateSheet";

export function CreateMeetingScreen({
  onDone,
  editId,
  initialMissionId,
  fromId,
}: {
  onDone: () => void;
  editId?: string;
  initialMissionId?: string;
  /** ثبت دوباره از روی رویداد قبلی */
  fromId?: string;
}) {
  const personById = usePersonLookup();

  const c = useCreateMeeting({ onDone, editId, initialMissionId, fromId });

  // ---- وضعیت ویزارد ----
  const [step, setStep] = useState(0);
  const [showErrors, setShowErrors] = useState(false);
  const [busy, setBusy] = useState(false);
  const [templateOpen, setTemplateOpen] = useState(false);
  const [saveTplOpen, setSaveTplOpen] = useState(false);
  const [templateName, setTemplateName] = useState("");
  const [savingTpl, setSavingTpl] = useState(false);

  // ---- وضعیت واقعی هر مرحله — نوار پیشرفت با فرم واقعی هماهنگ است ----
  const requiredOk =
    c.title.trim().length >= 2 && c.end > c.start && c.location.trim().length > 0;
  const stepOk: boolean[] = [
    true, // نوع — پیش‌فرض معتبر دارد
    requiredOk, // زمان و مکان — الزامی‌ها
    true, // افراد — اختیاری
    requiredOk, // ثبت — نیاز به الزامی‌ها
  ];

  const goNext = () => {
    if (!stepOk[step]) {
      setShowErrors(true);
      toast.info("ابتدا فیلدهای الزامی این مرحله را کامل کنید");
      return;
    }
    setShowErrors(false);
    setStep((s) => Math.min(STEPS.length - 1, s + 1));
  };

  const goPrev = () => {
    setShowErrors(false);
    setStep((s) => Math.max(0, s - 1));
  };

  /** پرش با لمس مرحله — عقب آزاد، جلو فقط اگر مراحل بین راه معتبر باشند */
  const goTo = (target: number) => {
    if (target === step) return;
    if (target < step) {
      setShowErrors(false);
      setStep(target);
      return;
    }
    for (let k = step; k < target; k++) {
      if (!stepOk[k]) {
        setShowErrors(true);
        toast.info(`برای رفتن به «${STEPS[target].title}» ابتدا «${STEPS[k].short}» را کامل کنید`);
        setStep(k); // هدایت به اولین مرحلهٔ ناقص در مسیر
        return;
      }
    }
    setShowErrors(false);
    setStep(target);
  };

  const submit = () => {
    setShowErrors(true);
    if (c.title.trim().length < 2) {
      toast.error("عنوان رویداد را وارد کنید");
      setStep(1);
      c.focusTitle();
      return;
    }
    if (c.end <= c.start) {
      toast.error("ساعت پایان باید بعد از شروع باشد");
      setStep(1);
      return;
    }
    if (!c.location.trim()) {
      toast.error("مکان رویداد را وارد کنید");
      setStep(1);
      return;
    }
    if (c.guests.some((g) => !g.name.trim())) {
      toast.error("نام همهٔ مهمانان الزامی است — ردیف‌های خالی را حذف کنید");
      setStep(2);
      return;
    }
    if (c.isRecurring && c.recurPattern === "weekly" && c.recurDays.length === 0) {
      toast.error("برای تکرار هفتگی حداقل یک روز هفته را انتخاب کنید");
      setStep(3);
      return;
    }
    // جلوگیری از ثبت تکراری با چند لمس — دکمه تا پایان پردازش قفل می‌شود
    setBusy(true);
    c.handleSubmit();
  };

  // ---- ذخیرهٔ الگو از وضعیت فعلی فرم ----
  const saveAsTemplate = async () => {
    const name = templateName.trim() || c.title.trim();
    if (name.length < 2) {
      toast.error("نام الگو را وارد کنید");
      return;
    }
    if (c.end <= c.start) {
      toast.error("ساعت پایان باید بعد از شروع باشد");
      return;
    }
    setSavingTpl(true);
    try {
      const input: MeetingTemplateInput = {
        name,
        title: c.title.trim(),
        type: c.meetingType,
        start: c.start,
        end: c.end,
        location: c.location.trim(),
        locationAddress: c.locationAddress.trim() || null,
        locationNotes: c.locationNotes.trim() || null,
        agenda: c.agenda.trim() || null,
        mealEnabled: c.mealEnabled,
        mealType: c.mealEnabled ? c.mealType : null,
        mealNotes: c.mealEnabled && c.mealNotes.trim() ? c.mealNotes.trim() : null,
        term: c.isTeaching && c.term.trim() ? c.term.trim() : null,
        courseName: c.isTeaching && c.courseName.trim() ? c.courseName.trim() : null,
        participants: c.participants.map((id) => ({ userId: id })),
        guests: c.guests
          .filter((g) => g.name.trim())
          .map((g) => ({
            name: g.name.trim(),
            position: g.position.trim() || null,
            org: g.org.trim() || null,
            mobile: g.mobile.trim() || null,
            role: g.role,
            contactId: g.contactId ?? null,
          })),
        organizerUnitId: c.organizerUnitId || null,
        hostUnitId: c.hostUnitId || null,
        relatedUnitIds: c.relatedUnitIds.filter((id) => id && id !== c.organizerUnitId && id !== c.hostUnitId),
      };
      await createMeetingTemplate(input);
      toast.success(`الگوی «${name}» ذخیره شد`, {
        description: "دفعهٔ بعد از دکمهٔ «استفاده از الگو» در چند ثانیه ثبت کنید",
      });
      setSaveTplOpen(false);
      setTemplateName("");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "ذخیرهٔ الگو ناموفق بود");
    } finally {
      setSavingTpl(false);
    }
  };

  const isLast = step === STEPS.length - 1;
  const activeStep = STEPS[step];

  return (
    <div className="slide-in flex h-full flex-col bg-cbg">
      <ScreenHeader onDone={onDone} c={c} step={step} activeStep={activeStep} />

      {/* ===== نوار مراحل — با وضعیت واقعی فرم هماهنگ، بدون بریدگی/اسکرول افقی ===== */}
      <StepBar
        step={step}
        stepOk={stepOk}
        onGo={goTo}
        optionalIdx={2}
      />

      {/* ===== بدنهٔ مرحلهٔ جاری ===== */}
      <div className="slim-scroll min-h-0 flex-1 space-y-3 overflow-y-auto px-4 pb-6 pt-3" key={step}>
        {step === 0 && (
          <TypeStep
            c={c}
            onOpenTemplates={() => setTemplateOpen(true)}
          />
        )}

        {step === 1 && <WhenStep c={c} showErrors={showErrors} />}

        {step === 2 && <PeopleStep c={c} personById={personById} />}

        {step === 3 && (
          <ExtraStep
            c={c}
            onGoTo={goTo}
            onSaveTemplate={() => {
              setTemplateName(c.title.trim());
              setSaveTplOpen(true);
            }}
          />
        )}
      </div>

      <ActionBar
        isLast={isLast}
        step={step}
        stepOk={stepOk}
        busy={busy}
        c={c}
        goPrev={goPrev}
        goNext={goNext}
        submit={submit}
        onDone={onDone}
      />

      <ScreenSheets
        c={c}
        templateOpen={templateOpen}
        setTemplateOpen={setTemplateOpen}
        setShowErrors={setShowErrors}
        setStep={setStep}
      />

      <SaveTemplateSheet
        saveTplOpen={saveTplOpen}
        setSaveTplOpen={setSaveTplOpen}
        templateName={templateName}
        setTemplateName={setTemplateName}
        savingTpl={savingTpl}
        saveAsTemplate={saveAsTemplate}
      />
    </div>
  );
}

/** نوار مراحل — فشرده، بدون بریدگی برچسب‌ها، وضعیت واقعی هر مرحله را نشان می‌دهد */
