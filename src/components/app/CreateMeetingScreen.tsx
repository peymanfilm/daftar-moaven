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
import {
  AlertTriangle,
  BookOpen,
  Bookmark,
  Building2,
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronRight,
  Clock,
  Coffee,
  Globe,
  GraduationCap,
  MapPin,
  Network,
  PenLine,
  Plus,
  Repeat,
  ScrollText,
  Settings2,
  Tag,
  Users,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { useApp } from "@/lib/store";
import { usePersonLookup } from "@/hooks/use-people";
import { meetingBadgeLabel } from "@/lib/types";
import { createMeetingTemplate, type MeetingTemplateInput } from "@/lib/endpoints";
import { MEAL_TYPE_LABEL } from "@/lib/sms-templates";
import type { MealType } from "@/lib/types";
import { J_WEEKDAYS, J_WEEKDAYS_SHORT, addDaysKey, fmtJDate, fmtJDateLong } from "@/lib/jalali";
import { fmtTime, fmtDuration, toFa } from "@/lib/format";
import { JalaliDatePicker, TimePickerSheet, Sheet } from "./Pickers";
import { Avatar } from "./Avatar";
import { Switch } from "@/components/shared/Switch";
import {
  CATEGORIES,
  DURATIONS,
  JALASEH_SUBTYPES,
  SUBTYPE_SHORT,
  durationChipLabel,
} from "./create-meeting/config";
import { Section } from "./create-meeting/ui/Section";
import { Choice } from "./create-meeting/ui/Choice";
import { PickerRow } from "./create-meeting/ui/PickerRow";
import { ErrorLine } from "./create-meeting/ui/ErrorLine";
import { LocationSheet } from "./create-meeting/sheets/LocationSheet";
import { MissionSheet } from "./create-meeting/sheets/MissionSheet";
import { PeopleSheet } from "./create-meeting/sheets/PeopleSheet";
import { GuestsSheet } from "./create-meeting/sheets/GuestsSheet";
import { TemplateSheet, meetingToTemplateInput } from "./create-meeting/sheets/TemplateSheet";
import { useCreateMeeting } from "./create-meeting/useCreateMeeting";
import { createOrgUnit } from "@/lib/endpoints";

/** مراحل ویزارد — چیدمان هم‌راستا با فرم وب */
const STEPS = [
  { key: "type", short: "نوع", title: "نوع رویداد", icon: Tag },
  { key: "when", short: "زمان و مکان", title: "زمان و مکان", icon: CalendarDays },
  { key: "people", short: "افراد", title: "حاضرین و مهمانان", icon: Users },
  { key: "extra", short: "تکمیل", title: "تنظیمات و ثبت", icon: Settings2 },
] as const;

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
function StepBar({
  step,
  stepOk,
  onGo,
  optionalIdx,
}: {
  step: number;
  stepOk: boolean[];
  onGo: (i: number) => void;
  /** مرحلهٔ اختیاری — حتی وقتی کامل نشده «مسدود» حساب نمی‌شود */
  optionalIdx?: number;
}) {
  return (
    <nav
      aria-label="مراحل ثبت رویداد"
      className="shrink-0 border-b border-cborder bg-cbg px-4 py-2.5"
    >
      <ol className="flex items-stretch">
        {STEPS.map((s, i) => {
          const active = i === step;
          // مرحلهٔ اختیاری بدون تکمیل هم «آماده» حساب می‌شود
          const done = i < step && (stepOk[i] || i === optionalIdx);
          const blocked = i > step && !stepOk.slice(0, i).every((ok, k) => ok || k === optionalIdx);
          const Icon = s.icon;
          return (
            <li key={s.key} className="flex min-w-0 flex-1 items-center">
              <button
                type="button"
                onClick={() => onGo(i)}
                aria-current={active ? "step" : undefined}
                aria-label={`${s.title}${done ? " — کامل‌شده" : ""}`}
                className={
                  "flex min-w-0 flex-1 cursor-pointer flex-col items-center gap-1 rounded-xl px-1 py-1.5 transition-colors " +
                  (active ? "bg-cprimary-soft" : "hover:bg-ccard2")
                }
              >
                <span
                  className={
                    "flex h-7 w-7 items-center justify-center rounded-full border text-[12px] font-black transition-colors " +
                    (done
                      ? "border-csuccess bg-csuccess/15 text-csuccess"
                      : active
                        ? "border-cprimary bg-cprimary text-white"
                        : "border-cborder bg-ccard2 text-cmuted")
                  }
                  aria-hidden
                >
                  {done ? <Check size={13} /> : toFa(i + 1)}
                </span>
                <span
                  className={
                    "w-full truncate text-center text-[10.5px] font-extrabold leading-4 " +
                    (active ? "text-cprimary" : done ? "text-csuccess" : "text-cmuted")
                  }
                >
                  {s.short}
                </span>
              </button>
              {/* اتصال‌دهندهٔ مراحل — نشانگر پیشرفت خطی */}
              {i < STEPS.length - 1 && (
                <span
                  className="mx-0.5 h-0.5 w-3 shrink-0 rounded-full sm:w-4"
                  style={{
                    background:
                      i < step && (stepOk[i] || i === optionalIdx)
                        ? "var(--success)"
                        : "var(--card-border)",
                  }}
                  aria-hidden
                />
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

/** بستهٔ props ویزارد برای پاس‌دادن تمیز به هر مرحله */
type WizardCtl = ReturnType<typeof useCreateMeeting>;

/* ============ مرحلهٔ ۱ — نوع رویداد ============ */
function TypeStep({ c, onOpenTemplates }: { c: WizardCtl; onOpenTemplates: () => void }) {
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
function WhenStep({ c, showErrors }: { c: WizardCtl; showErrors: boolean }) {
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
function PeopleStep({
  c,
  personById,
}: {
  c: WizardCtl;
  personById: ReturnType<typeof usePersonLookup>;
}) {
  return (
    <>
      <Section
        icon={Users}
        title="حاضرین داخلی"
        aside={
          <button
            type="button"
            onClick={() => c.setPickPeople(true)}
            aria-label="افزودن حاضرین"
            className="flex min-h-[36px] cursor-pointer items-center gap-1 rounded-full border border-cprimary/40 bg-cprimary-soft px-3 py-1.5 text-[12px] font-bold text-cprimary transition-colors hover:bg-cprimary/15"
          >
            <Plus size={12} aria-hidden />
            افزودن
          </button>
        }
      >
        <p className="mb-2 text-[11.5px] text-cmuted">اختیاری — تعیین نقش و حضور اجباری در برگهٔ انتخاب</p>
        {c.participants.length === 0 ? (
          <button
            type="button"
            onClick={() => c.setPickPeople(true)}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-cborder bg-ccard2 px-3 py-4 text-[13px] font-bold text-cmuted transition-colors hover:border-cprimary/50 hover:text-cprimary"
          >
            <Users size={15} aria-hidden />
            هنوز کسی افزوده نشده — انتخاب حاضرین
          </button>
        ) : (
          <div className="flex flex-wrap gap-2">
            {c.participants.map((pid) => {
              const p = personById(pid);
              const required = c.requiredParticipants.includes(pid);
              return (
                <span
                  key={pid}
                  className="flex items-center gap-1.5 rounded-full border border-cborder bg-ccard2 py-1 pl-1 pr-2"
                >
                  <Avatar name={p.name} color={p.color} src={p.photo} size={24} />
                  <span className="text-[13px] font-bold">{p.name}</span>
                  {required && (
                    <span className="rounded-full bg-cwarn/15 px-1.5 py-0.5 text-[10px] font-bold text-cwarn">
                      اجباری
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      c.setParticipants((ps) => ps.filter((x) => x !== pid));
                      c.setRequiredParticipants((rs) => rs.filter((x) => x !== pid));
                    }}
                    className="flex h-9 w-9 items-center justify-center rounded-full text-cmuted transition-colors hover:bg-cdanger/10 hover:text-cdanger"
                    aria-label={`حذف ${p.name}`}
                  >
                    <X size={12} aria-hidden />
                  </button>
                </span>
              );
            })}
          </div>
        )}
      </Section>

      <Section
        icon={Users}
        title="مهمانان بیرونی"
        aside={
          <button
            type="button"
            onClick={() => c.setPickGuests(true)}
            aria-label="افزودن مهمان"
            className="flex min-h-[36px] cursor-pointer items-center gap-1 rounded-full border border-cprimary/40 bg-cprimary-soft px-3 py-1.5 text-[12px] font-bold text-cprimary transition-colors hover:bg-cprimary/15"
          >
            <Plus size={12} aria-hidden />
            افزودن
          </button>
        }
      >
        {c.guests.length === 0 ? (
          <button
            type="button"
            onClick={() => c.setPickGuests(true)}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-cborder bg-ccard2 px-3 py-4 text-[13px] font-bold text-cmuted transition-colors hover:border-cprimary/50 hover:text-cprimary"
          >
            <Users size={15} aria-hidden />
            مهمانی افزوده نشده — از دفترچه، گوشی یا دستی
          </button>
        ) : (
          <div className="space-y-1.5">
            {c.guests.map((g, i) => (
              <div
                key={i}
                className={
                  "flex items-center justify-between gap-2 rounded-xl border bg-ccard2 px-3 py-2 " +
                  (g.name.trim() ? "border-cborder" : "border-cdanger/50")
                }
              >
                <div className="min-w-0">
                  <p className={"truncate text-[13.5px] font-bold " + (g.name.trim() ? "" : "text-cdanger")}>
                    {g.name.trim() || "نام مهمان خالی است"}
                  </p>
                  <p className="truncate text-[11px] text-cmuted">
                    {[g.position, g.org].filter(Boolean).join(" • ")}
                    {g.mobile ? (g.position || g.org ? " • " : "") + g.mobile : ""}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => c.setGuests((prev) => prev.filter((_, gi) => gi !== i))}
                  aria-label={`حذف ${g.name || "مهمان"}`}
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-cmuted transition-colors hover:bg-cdanger/10 hover:text-cdanger"
                >
                  <X size={13} aria-hidden />
                </button>
              </div>
            ))}
            <button
              type="button"
              onClick={() => c.setPickGuests(true)}
              className="flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-xl border border-cborder bg-ccard2 text-[12.5px] font-bold text-csoft"
            >
              <Plus size={12} aria-hidden />
              ویرایش مهمانان
            </button>
          </div>
        )}
      </Section>
    </>
  );
}

/* ============ مرحلهٔ ۴ — تکمیل و تنظیمات + مرور و ثبت ============ */
function ExtraStep({
  c,
  onGoTo,
  onSaveTemplate,
}: {
  c: WizardCtl;
  onGoTo: (i: number) => void;
  onSaveTemplate: () => void;
}) {
  // بازشوندگی گروه‌های کم‌استفاده — پیش‌فرض جمع تا فرم سبک بماند
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>(() => ({
    teaching: c.isTeaching,
    repeat: c.isRecurring,
    meal: c.mealEnabled,
    units: Boolean(c.organizerUnitId || c.hostUnitId || c.relatedUnitIds.length),
    mission: Boolean(c.missionId),
  }));
  const toggleGroup = (k: string) => setOpenGroups((o) => ({ ...o, [k]: !o[k] }));

  const personById = usePersonLookup();

  return (
    <>
      {/* ===== خلاصهٔ مرور — قابل ویرایش با پرش به مرحلهٔ مربوط ===== */}
      <Section icon={CheckCircle2} title="مرور نهایی" aside={<span className="text-[11px] text-cmuted">برای اصلاح، «ویرایش» را بزنید</span>}>
        <div className="overflow-hidden rounded-xl border border-cborder">
          <ReviewRow label="نوع" value={meetingBadgeLabel(c.meetingType)} onEdit={() => onGoTo(0)} />
          <ReviewRow label="عنوان" value={c.title.trim() || "—"} onEdit={() => onGoTo(1)} />
          <ReviewRow
            label="زمان"
            value={`${fmtJDateLong(c.dateKey)} · ${fmtTime(c.start)} تا ${fmtTime(c.end)}`}
            numeric
            onEdit={() => onGoTo(1)}
          />
          <ReviewRow label="مکان" value={c.location.trim() || "—"} onEdit={() => onGoTo(1)} />
          <ReviewRow
            label="حاضرین"
            value={
              c.participants.length
                ? c.participants.map((id) => personById(id).name).join("، ")
                : "بدون حاضرین داخلی"
            }
            onEdit={() => onGoTo(2)}
          />
          <ReviewRow
            label="مهمانان"
            value={c.guests.length ? `${toFa(c.guests.length)} مهمان بیرونی` : "بدون مهمان"}
            onEdit={() => onGoTo(2)}
            last
          />
        </div>

        {!c.editing && (
          <button
            type="button"
            onClick={onSaveTemplate}
            className="mt-2.5 flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-cborder bg-ccard2 text-[13.5px] font-extrabold text-csoft transition-all hover:border-cprimary/40 hover:text-cprimary active:scale-[0.99]"
            aria-label="ذخیرهٔ این تنظیمات به‌عنوان الگو"
          >
            <Bookmark size={15} aria-hidden />
            ذخیره به‌عنوان الگو برای ثبت سریع بعدی
          </button>
        )}
      </Section>

      {/* مشخصات آموزشی — فقط انواع تدریس */}
      {c.isTeaching && (
        <Section icon={GraduationCap} title="مشخصات آموزشی">
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label htmlFor="meeting-term" className="mb-1 block text-[11.5px] text-cmuted">
                ترم
              </label>
              <input
                id="meeting-term"
                value={c.term}
                onChange={(e) => c.setTerm(e.target.value)}
                placeholder="مثال: ۱۴۰۴-۲"
                className="num w-full rounded-xl border border-cborder bg-ccard2 px-3 py-2.5 text-[14.5px] font-bold outline-none placeholder:font-medium placeholder:text-cmuted focus:border-cprimary/60"
              />
            </div>
            <div>
              <label htmlFor="meeting-course" className="mb-1 block text-[11.5px] text-cmuted">
                نام درس
              </label>
              <input
                id="meeting-course"
                value={c.courseName}
                onChange={(e) => c.setCourseName(e.target.value)}
                placeholder="مثال: ریاضی ۲"
                className="w-full rounded-xl border border-cborder bg-ccard2 px-3 py-2.5 text-[14.5px] font-bold outline-none placeholder:font-medium placeholder:text-cmuted focus:border-cprimary/60"
              />
            </div>
          </div>
        </Section>
      )}

      {/* تکرار — گروه بازشونده */}
      <Collapsible
        icon={Repeat}
        title="رویدادٔ تکرارشونده"
        summary={c.isRecurring ? c.recurSummary : undefined}
        open={openGroups.repeat}
        onToggle={() => toggleGroup("repeat")}
      >
        <div className="flex items-center justify-between rounded-xl border border-cborder bg-ccard2 px-3 py-2.5">
          <span className="text-[13px] font-bold text-csoft">فعال‌سازی تکرار هفتگی/ماهانه</span>
          <Switch checked={c.isRecurring} onChange={c.toggleRecurring} />
        </div>
        {c.isRecurring && (
          <div className="mt-2.5 space-y-3">
            <div className="grid grid-cols-2 gap-2">
              <Choice selected={c.recurPattern === "weekly"} onClick={() => c.setRecurPattern("weekly")}>
                هفتگی
              </Choice>
              <Choice selected={c.recurPattern === "monthly"} onClick={() => c.setRecurPattern("monthly")}>
                ماهانه
              </Choice>
            </div>
            {c.recurPattern === "weekly" ? (
              <div>
                <span className="mb-1.5 block text-[12px] text-cmuted">روزهای تکرار</span>
                <div className="flex justify-between gap-1">
                  {J_WEEKDAYS_SHORT.map((lbl, i) => {
                    const sel = c.recurDays.includes(i);
                    return (
                      <button
                        key={i}
                        type="button"
                        onClick={() =>
                          c.setRecurDays((prev) =>
                            prev.includes(i) ? prev.filter((x) => x !== i) : [...prev, i],
                          )
                        }
                        aria-pressed={sel}
                        aria-label={J_WEEKDAYS[i]}
                        className={
                          "flex h-11 w-11 items-center justify-center rounded-full border text-[13px] font-bold transition-colors active:scale-95 focus:outline-none focus:ring-2 focus:ring-cprimary/30 " +
                          (sel
                            ? "border-cprimary bg-cprimary text-white"
                            : "border-cborder bg-ccard2 text-csoft hover:border-cprimary/40")
                        }
                      >
                        {lbl}
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  min={1}
                  max={31}
                  value={c.recurDayOfMonth ?? ""}
                  onChange={(e) => c.setRecurDayOfMonth(e.target.value ? Number(e.target.value) : undefined)}
                  aria-label="روز ماه"
                  placeholder="۱ تا ۳۱"
                  className="num w-24 rounded-xl border border-cborder bg-ccard2 px-3 py-2.5 text-center text-[15px] font-bold outline-none placeholder:text-[12px] placeholder:font-medium placeholder:text-cmuted focus:border-cprimary/60"
                />
                <span className="text-[13px] text-csoft">روز هر ماه</span>
              </div>
            )}
            <PickerRow
              icon={CalendarDays}
              label="تاریخ پایان تکرار"
              value={c.recurEndDateKey ? fmtJDateLong(c.recurEndDateKey) : undefined}
              placeholder="بدون تاریخ پایان"
              onClick={() => c.setPickRecurEnd(true)}
              muted={!c.recurEndDateKey}
            />
            <p className="rounded-lg bg-ccard2 px-3 py-2 text-[12px] text-csoft">{c.recurSummary}</p>
          </div>
        )}
      </Collapsible>

      {/* پذیرایی — گروه بازشونده */}
      <Collapsible
        icon={Coffee}
        title="پذیرایی و وعدهٔ غذایی"
        summary={c.mealEnabled ? MEAL_TYPE_LABEL[c.mealType] : undefined}
        open={openGroups.meal}
        onToggle={() => toggleGroup("meal")}
      >
        <div className="flex items-center justify-between rounded-xl border border-cborder bg-ccard2 px-3 py-2.5">
          <span className="text-[13px] font-bold text-csoft">همراه با پذیرایی/وعدهٔ غذایی</span>
          <Switch checked={c.mealEnabled} onChange={c.setMealEnabled} />
        </div>
        {c.mealEnabled && (
          <div className="mt-2.5 space-y-2.5">
            <div className="flex flex-wrap gap-2">
              {(Object.keys(MEAL_TYPE_LABEL) as MealType[]).map((mt) => (
                <Choice key={mt} selected={c.mealType === mt} onClick={() => c.setMealType(mt)}>
                  {MEAL_TYPE_LABEL[mt]}
                </Choice>
              ))}
            </div>
            <input
              value={c.mealNotes}
              onChange={(e) => c.setMealNotes(e.target.value)}
              placeholder="توضیحات پذیرایی (اختیاری)"
              className="w-full rounded-xl border border-cborder bg-ccard2 px-3 py-2.5 text-[13.5px] font-semibold outline-none placeholder:font-medium placeholder:text-cmuted focus:border-cprimary/60"
            />
          </div>
        )}
      </Collapsible>

      {/* واحدهای سازمانی — گروه بازشونده */}
      <Collapsible
        icon={Network}
        title="واحدهای سازمانی (جلسهٔ مشترک)"
        summary={
          c.organizerUnitId || c.hostUnitId
            ? `${c.units.find((u) => u.id === c.organizerUnitId)?.name ?? ""}${c.hostUnitId ? " / " + c.units.find((u) => u.id === c.hostUnitId)?.name : ""}`
            : undefined
        }
        open={openGroups.units}
        onToggle={() => toggleGroup("units")}
      >
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label htmlFor="unit-organizer" className="mb-1 block text-[11.5px] text-cmuted">برگزارکننده</label>
            <select
              id="unit-organizer"
              value={c.organizerUnitId}
              onChange={(e) => c.setOrganizerUnitId(e.target.value)}
              className="h-[44px] w-full rounded-xl border border-cborder bg-ccard2 px-2 text-[13px] font-bold text-csoft outline-none focus:border-cprimary/60"
            >
              <option value="">—</option>
              {c.units.map((u) => (
                <option key={u.id} value={u.id}>{u.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="unit-host" className="mb-1 block text-[11.5px] text-cmuted">میزبان</label>
            <select
              id="unit-host"
              value={c.hostUnitId}
              onChange={(e) => c.setHostUnitId(e.target.value)}
              className="h-[44px] w-full rounded-xl border border-cborder bg-ccard2 px-2 text-[13px] font-bold text-csoft outline-none focus:border-cprimary/60"
            >
              <option value="">—</option>
              {c.units.map((u) => (
                <option key={u.id} value={u.id}>{u.name}</option>
              ))}
            </select>
          </div>
        </div>
        {c.units.length > 0 && (
          <div className="mt-2.5">
            <span className="mb-1.5 block text-[11.5px] text-cmuted">سایر واحدهای مرتبط</span>
            <div className="flex flex-wrap gap-1.5">
              {c.units
                .filter((u) => u.id !== c.organizerUnitId && u.id !== c.hostUnitId)
                .map((u) => {
                  const on = c.relatedUnitIds.includes(u.id);
                  return (
                    <button
                      key={u.id}
                      type="button"
                      onClick={() =>
                        c.setRelatedUnitIds((prev) =>
                          prev.includes(u.id) ? prev.filter((x) => x !== u.id) : [...prev, u.id],
                        )
                      }
                      aria-pressed={on}
                      className={
                        "rounded-full border px-3 py-1.5 text-[12.5px] font-bold transition-colors " +
                        (on ? "border-cprimary bg-cprimary-soft text-cprimary" : "border-cborder bg-ccard2 text-csoft")
                      }
                    >
                      {u.name}
                    </button>
                  );
                })}
            </div>
          </div>
        )}
        <div className="mt-2.5 flex gap-2">
          <input
            id="new-unit-name"
            placeholder="ثبت واحد جدید — مثال: معاونت برنامه‌ریزی"
            className="min-w-0 flex-1 rounded-xl border border-cborder bg-ccard2 px-3 py-2.5 text-[13.5px] font-semibold outline-none placeholder:font-medium placeholder:text-cmuted focus:border-cprimary/60"
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                const input = e.currentTarget;
                const name = input.value.trim();
                if (name.length < 2) {
                  toast.error("نام واحد را وارد کنید");
                  return;
                }
                void createOrgUnit(name)
                  .then(() => {
                    toast.success(`واحد «${name}» ثبت شد`);
                    input.value = "";
                    c.refreshOrgUnits?.();
                  })
                  .catch((err) => toast.error(err.message ?? "ثبت واحد ناموفق بود"));
              }
            }}
          />
          <button
            type="button"
            onClick={() => {
              const input = document.getElementById("new-unit-name") as HTMLInputElement | null;
              const name = input?.value.trim() ?? "";
              if (name.length < 2) {
                toast.error("نام واحد را وارد کنید");
                return;
              }
              void createOrgUnit(name)
                .then(() => {
                  toast.success(`واحد «${name}» ثبت شد`);
                  if (input) input.value = "";
                  c.refreshOrgUnits?.();
                })
                .catch((err) => toast.error(err.message ?? "ثبت واحد ناموفق بود"));
            }}
            className="flex h-[44px] shrink-0 cursor-pointer items-center gap-1 rounded-xl bg-cprimary px-3.5 text-[13.5px] font-bold text-white transition-transform active:scale-95"
          >
            <Plus size={14} aria-hidden />
            ثبت
          </button>
        </div>
      </Collapsible>

      {/* ماموریت مرتبط — گروه بازشونده */}
      <Collapsible
        icon={MapPin}
        title="مأموریت مرتبط"
        summary={c.selectedMission ? c.selectedMission.title : undefined}
        open={openGroups.mission}
        onToggle={() => toggleGroup("mission")}
      >
        {c.selectedMission ? (
          <div className="flex items-center gap-2 rounded-xl border border-cwarn/30 bg-cwarn/10 px-3 py-2.5">
            <div className="min-w-0 flex-1">
              <p className="truncate text-[14px] font-bold text-cwarn">{c.selectedMission.title}</p>
              <p className="num truncate text-[11.5px] text-csoft">
                {c.selectedMission.destination} — {fmtJDate(c.selectedMission.startDateKey, { withYear: false })} تا{" "}
                {fmtJDate(c.selectedMission.endDateKey, { withYear: false })}
              </p>
            </div>
            <button
              type="button"
              onClick={() => c.setMissionId("")}
              aria-label="حذف مأموریت"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-csoft transition-colors hover:bg-cdanger/10 hover:text-cdanger"
            >
              <X size={14} aria-hidden />
            </button>
          </div>
        ) : (
          <PickerRow
            icon={MapPin}
            label="پیوند به مأموریت"
            placeholder={c.missions?.length ? "انتخاب مأموریت" : "هنوز مأموریتی ثبت نشده"}
            onClick={() => (c.missions?.length ? c.setPickMission(true) : toast.info("مأموریتی ثبت نشده است"))}
            muted
          />
        )}
      </Collapsible>
    </>
  );
}

/** ردیف مرور نهایی — با دکمهٔ پرش به مرحلهٔ ویرایش */
function ReviewRow({
  label,
  value,
  onEdit,
  numeric,
  last,
}: {
  label: string;
  value: string;
  onEdit: () => void;
  numeric?: boolean;
  last?: boolean;
}) {
  return (
    <div
      className={
        "flex items-center gap-2 px-3 py-2 " + (last ? "" : "border-b border-cborder")
      }
      style={{ background: "var(--card-2)" }}
    >
      <span className="w-14 shrink-0 text-[11.5px] font-bold text-cmuted">{label}</span>
      <span
        className={
          "min-w-0 flex-1 truncate text-[13px] font-bold text-ctext " + (numeric ? "num" : "")
        }
      >
        {value}
      </span>
      <button
        type="button"
        onClick={onEdit}
        className="shrink-0 cursor-pointer rounded-full border border-cborder bg-ccard px-2.5 py-1 text-[11px] font-extrabold text-csoft transition-colors hover:border-cprimary/50 hover:text-cprimary"
        aria-label={`ویرایش ${label}`}
      >
        ویرایش
      </button>
    </div>
  );
}

/** گروه بازشوندهٔ تنظیمات کم‌استفاده — جمع پیش‌فرض، باز با یک لمس */
function Collapsible({
  icon,
  title,
  summary,
  open,
  onToggle,
  children,
}: {
  icon: React.ElementType;
  title: string;
  summary?: string;
  open: boolean;
  onToggle: () => void;
  children: React.ReactNode;
}) {
  const Icon = icon;
  return (
    <section className="glass-card overflow-hidden">
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        className="flex w-full items-center gap-2.5 px-4 py-3 text-right"
      >
        <Icon size={15} className="text-cprimary" aria-hidden />
        <span className="min-w-0 flex-1">
          <span className="block text-[14.5px] font-bold text-ctext">{title}</span>
          {summary && !open && (
            <span className="mt-0.5 block truncate text-[11.5px] font-bold text-csuccess">{summary} — فعال</span>
          )}
        </span>
        <span
          className={
            "shrink-0 rounded-full px-2 py-0.5 text-[10.5px] font-extrabold " +
            (summary ? "bg-csuccess/15 text-csuccess" : "bg-ccard2 text-cmuted")
          }
        >
          {summary ? "فعال" : "اختیاری"}
        </span>
        <span
          className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-cmuted transition-transform"
          style={{ transform: open ? "rotate(180deg)" : "none" }}
          aria-hidden
        >
          <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.8">
            <path d="M2 4.5 L6 8.5 L10 4.5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </span>
      </button>
      {open && <div className="space-y-2 border-t border-cborder px-4 py-3">{children}</div>}
    </section>
  );
}
