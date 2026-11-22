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
import { Bookmark, CheckCircle2, ChevronRight } from "lucide-react";
import { toast } from "sonner";
import { useApp } from "@/lib/store";
import { usePersonLookup } from "@/hooks/use-people";
import { meetingBadgeLabel } from "@/lib/types";
import { createMeetingTemplate, type MeetingTemplateInput } from "@/lib/endpoints";
import { addDaysKey } from "@/lib/jalali";
import { fmtTime, toFa } from "@/lib/format";
import { JalaliDatePicker, TimePickerSheet, Sheet } from "./Pickers";
import { LocationSheet } from "./create-meeting/sheets/LocationSheet";
import { MissionSheet } from "./create-meeting/sheets/MissionSheet";
import { PeopleSheet } from "./create-meeting/sheets/PeopleSheet";
import { GuestsSheet } from "./create-meeting/sheets/GuestsSheet";
import { TemplateSheet } from "./create-meeting/sheets/TemplateSheet";
import { useCreateMeeting } from "./create-meeting/useCreateMeeting";
import { STEPS, StepBar } from "./create-meeting/steps/StepBar";
import { TypeStep } from "./create-meeting/steps/TypeStep";
import { WhenStep } from "./create-meeting/steps/WhenStep";
import { PeopleStep } from "./create-meeting/steps/PeopleStep";
import { ExtraStep } from "./create-meeting/steps/ExtraStep";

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
  const missions = useApp((s) => s.missions);
  const refreshOrgUnits = useApp((s) => s.syncNow);
  const people = useApp((s) => s.people);
  const me = useApp((s) => s.me);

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
      {/* ===== هدر ===== */}
      <header className="flex shrink-0 items-center gap-2.5 border-b border-cborder px-4 py-3">
        <button
          type="button"
          onClick={onDone}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-cborder bg-ccard2 text-csoft transition-colors hover:text-cprimary active:scale-95"
          aria-label="بستن فرم"
        >
          <ChevronRight size={18} aria-hidden />
        </button>
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-[17px] font-extrabold">
            {c.editing ? "ویرایش رویداد" : c.fromMeeting ? "ثبت دوبارهٔ رویداد" : "ثبت رویداد جدید"}
          </h1>
          <p className="truncate text-[12px] text-cmuted">
            مرحلهٔ {toFa(step + 1)} از {toFa(STEPS.length)} · {activeStep.title}
          </p>
        </div>
        <span className="shrink-0 rounded-full bg-cprimary-soft px-2.5 py-1 text-[13px] font-bold text-cprimary">
          {meetingBadgeLabel(c.meetingType)}
        </span>
      </header>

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

      {/* ===== نوار اقدام ثابت — در جریان flex، هرگز روی محتوا نمی‌افتد ===== */}
      <div
        className="shrink-0 border-t border-cborder bg-cbg px-4 pt-2.5"
        style={{ paddingBottom: "calc(env(safe-area-inset-bottom) + 12px)" }}
      >
        {!isLast && stepOk[step] && (
          <p className="mb-1.5 text-center text-[11.5px] font-bold text-csuccess">
            این مرحله کامل است — به مرحلهٔ بعد بروید
          </p>
        )}
        {!isLast && !stepOk[step] && step > 0 && (
          <p className="mb-1.5 text-center text-[11.5px] font-bold text-cmuted">{c.blockReason ?? "فیلدهای الزامی این مرحله را کامل کنید"}</p>
        )}
        {isLast && c.blockReason && (
          <p className="mb-1.5 text-center text-[11.5px] font-bold text-cmuted">{c.blockReason}</p>
        )}
        <div className="flex items-center gap-2">
          {step > 0 ? (
            <button
              type="button"
              onClick={goPrev}
              className="flex min-h-[50px] shrink-0 cursor-pointer items-center justify-center gap-1 rounded-2xl border border-cborder bg-ccard2 px-4 text-[14.5px] font-extrabold text-csoft transition-transform active:scale-[0.98]"
              aria-label="مرحلهٔ قبل"
            >
              <ChevronRight size={16} aria-hidden />
              قبلی
            </button>
          ) : (
            <button
              type="button"
              onClick={onDone}
              className="flex min-h-[50px] shrink-0 cursor-pointer items-center justify-center rounded-2xl border border-cborder bg-ccard2 px-4 text-[14.5px] font-extrabold text-csoft transition-transform active:scale-[0.98]"
            >
              انصراف
            </button>
          )}
          {!isLast ? (
            <button
              type="button"
              onClick={goNext}
              className="flex min-h-[50px] flex-1 cursor-pointer items-center justify-center gap-2 rounded-2xl bg-cprimary px-4 text-[16px] font-extrabold text-white transition-transform active:scale-[0.99]"
            >
              مرحلهٔ بعد
              <span aria-hidden>←</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={submit}
              disabled={!c.canSubmit || busy}
              className={
                "flex min-h-[50px] flex-1 items-center justify-center gap-2 rounded-2xl px-4 text-[16px] font-extrabold text-white transition-transform active:scale-[0.99] " +
                (c.canSubmit && !busy ? "cursor-pointer bg-cprimary" : "cursor-not-allowed bg-cmuted/40")
              }
              aria-busy={busy}
            >
              <CheckCircle2 size={17} aria-hidden />
              {busy ? "در حال ثبت…" : c.editing ? "ذخیرهٔ تغییرات" : "ثبت رویداد در تقویم"}
              {!busy && (
                <span className="num text-[13px] font-bold opacity-80">
                  {fmtTime(c.start)}–{fmtTime(c.end)}
                </span>
              )}
            </button>
          )}
        </div>
      </div>

      {/* ===== برگه‌های انتخاب ===== */}
      <JalaliDatePicker
        open={c.pickDate}
        onClose={() => c.setPickDate(false)}
        value={c.dateKey}
        onChange={c.setDateKey}
      />
      <TimePickerSheet
        open={c.pickStart}
        onClose={() => c.setPickStart(false)}
        value={c.start}
        onChange={c.setStart}
        showPresets={false}
      />
      <TimePickerSheet
        open={c.pickEnd}
        onClose={() => c.setPickEnd(false)}
        value={c.end}
        onChange={c.setEnd}
        showPresets={false}
      />
      <JalaliDatePicker
        open={c.pickRecurEnd}
        onClose={() => c.setPickRecurEnd(false)}
        value={c.recurEndDateKey || addDaysKey(c.dateKey, 30)}
        onChange={c.setRecurEndDateKey}
      />

      <LocationSheet open={c.pickLoc} onClose={() => c.setPickLoc(false)} value={c.location} onChange={c.setLocation} />

      <MissionSheet open={c.pickMission} onClose={() => c.setPickMission(false)} value={c.missionId} onChange={c.setMissionId} />

      <PeopleSheet
        open={c.pickPeople}
        onClose={() => c.setPickPeople(false)}
        participants={c.participants}
        setParticipants={c.setParticipants}
        requiredParticipants={c.requiredParticipants}
        setRequiredParticipants={c.setRequiredParticipants}
        dateKey={c.dateKey}
        start={c.start}
        end={c.end}
        editingId={c.editing?.id}
      />

      <GuestsSheet open={c.pickGuests} onClose={() => c.setPickGuests(false)} guests={c.guests} setGuests={c.setGuests} />

      {/* کتابخانهٔ الگوها — ثبت سریع رویدادهای پرتکرار */}
      <TemplateSheet
        open={templateOpen}
        onClose={() => setTemplateOpen(false)}
        onSelect={(t) => {
          c.applyTemplate(t);
          toast.success(`الگوی «${t.name}» اعمال شد`, {
            description: "تاریخ و ساعت اجرای جدید را در مرحلهٔ بعد تأیید کنید",
          });
          setShowErrors(false);
          setStep(1); // پرش به زمان برای تأیید تاریخ/ساعت جدید
        }}
      />

      {/* ذخیرهٔ به‌عنوان الگو */}
      <Sheet open={saveTplOpen} onClose={() => setSaveTplOpen(false)} title="ذخیره به‌عنوان الگو">
        <div className="space-y-3 pb-4">
          <p className="text-[12.5px] leading-5 text-cmuted">
            عنوان، اعضا، مکان و تنظیمات فعلی در کتابخانهٔ الگوها ذخیره می‌شود تا ثبت دوبارهٔ
            رویدادهای مشابه در چند ثانیه انجام شود. وضعیت برگزاری، حضور و یادداشت‌های اختصاصی
            هر اجرا در الگو ذخیره نمی‌شود.
          </p>
          <div>
            <label htmlFor="tpl-name" className="mb-1 block text-[11.5px] font-bold text-cmuted">
              نام الگو (مثال: شورای مدیران)
            </label>
            <input
              id="tpl-name"
              value={templateName}
              onChange={(e) => setTemplateName(e.target.value)}
              placeholder="نام نمایشی الگو"
              className="w-full rounded-xl border border-cborder bg-ccard2 px-3.5 py-3 text-right text-[15px] font-bold outline-none placeholder:font-medium placeholder:text-cmuted focus:border-cprimary/60"
            />
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setSaveTplOpen(false)}
              className="min-h-[48px] flex-1 rounded-xl border border-cborder bg-ccard2 text-[14.5px] font-extrabold text-csoft"
            >
              انصراف
            </button>
            <button
              type="button"
              onClick={() => void saveAsTemplate()}
              disabled={savingTpl}
              className="flex min-h-[48px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-cprimary text-[14.5px] font-extrabold text-white disabled:opacity-60"
              aria-busy={savingTpl}
            >
              <Bookmark size={15} aria-hidden />
              {savingTpl ? "در حال ذخیره…" : "ذخیرهٔ الگو"}
            </button>
          </div>
        </div>
      </Sheet>
    </div>
  );
}

/** نوار مراحل — فشرده، بدون بریدگی برچسب‌ها، وضعیت واقعی هر مرحله را نشان می‌دهد */
