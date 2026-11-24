"use client";

// فرم جلسه‌محور «ثبت مصوبات شورا» — بازطراحی کامل از صفر با اسکیل ui-ux-pro-max
// (نصب‌شده در skills/ui-ux-pro-max؛ دیزاین‌سیستم پیشنهادی: Data-Dense Dashboard،
// پالت نیوی/آبی پرکنتراست، تایپوگرافی دقیق — هم‌راستا با توکن‌های خود برنامه):
//  - چگالی داده: مصوبات به‌صورت «ردیف جمع‌شونده» (accordion) — فقط مصوبهٔ در
//    حال ویرایش باز است؛ با ۱۰-۲۰ مصوبه هم فرم کوتاه و قابل‌مرور می‌ماند
//  - افشای تدریجی: مشخصات جلسه پس از تکمیل به «نوار فشرده» جمع می‌شود و فضا
//    برای مصوبات آزاد می‌شود؛ ویرایش دوباره با یک لمس
//  - اعتبارسنجی درون‌خطی onBlur (نه فقط هنگام ثبت) + role=alert + خلاصهٔ خطای
//    فوکوس‌پذیر بالای فرم
//  - ستون وضعیت در دسکتاپ: چک‌لیست مصوبات (کامل/ناقص) با پرش مستقیم به هر مورد
//  - قواعد اسکیل: آیکن فقط Lucide، cursor-pointer روی همهٔ قابل‌کلیک،
//    transition-colors (بدون جابه‌جایی چیدمان در hover)، کنتراست ۴٫۵:۱،
//    prefers-reduced-motion، کنترل‌شده بودن ورودی‌ها، label با htmlFor
//
// ۳) ثبت نهایی یک‌باره با دکمهٔ فوتر دیالوگ (handle) — همهٔ مصوبات در یک تراکنش
// سمت سرور. ساعت مهلت و درجه اهمیت حذف؛ مهلت فقط دیت‌پیکر شمسی + گزینه‌های سریع.

import { forwardRef, useImperativeHandle, useRef, useState } from "react";
import { CalendarDays, Check, ChevronDown, CircleAlert, ClipboardList, FileText, Pencil, Plus, Trash2, Users } from "lucide-react";
import { toast } from "sonner";
import { createCouncilSession } from "@/lib/admin-api/assignments";
import { errorMessage } from "@/lib/api";
import { dateToKey, fmtJDate, fmtJFull } from "@/lib/jalali";
import { toFa } from "@/lib/format";
import type { ServerUser } from "@/lib/endpoints";
import type { Assignment } from "@/lib/types";
import { updateCouncilFromSession } from "@/components/assignments/council-edit";
import { AdminInput, AdminTextarea } from "../ui";
import { buildCandidates } from "./create/candidates";
import { QUICK_DEADLINE_LABELS, quickDeadlineKey, type Candidate, type RoleState } from "./create/doc-types";
import { RoleChip } from "./create/shared";
import { dateButtonClass, labelCls, errCls } from "./create/form-classes";
import { AssignmentErrorSummary } from "./AssignmentErrorSummary";
import { JalaliDatePicker } from "@/components/app/Pickers";

/** دسترسی فوتر دیالوگ به ثبت فرم — دکمهٔ «ثبت مصوبات جلسه» در نوار ثابت دیالوگ است */
export interface CouncilSessionBatchHandle {
  submit: () => void;
}

/** پیش‌نویس یک مصوبه در فرم جلسه */
interface ResDraft {
  id: string;
  subject: string;
  text: string;
  executors: string[];
  cc: string[];
  /** مهلت اقدام — dateKey شمسی */
  deadlineDate: string;
  /** گزینهٔ سریع فعال — با تغییر تاریخ جلسه دوباره اعمال می‌شود */
  quick: string | null;
}

const newRes = (sessionDateKey: string): ResDraft => ({
  id: `r${Math.random().toString(36).slice(2, 9)}`,
  subject: "",
  text: "",
  executors: [],
  cc: [],
  deadlineDate: quickDeadlineKey("۱ هفته", sessionDateKey),
  quick: "۱ هفته",
});

/** آیا یک مصوبه برای ثبت کامل است؟ (موضوع، متن، مجری) */
const isComplete = (r: ResDraft): boolean =>
  Boolean(r.subject.trim() && r.text.trim() && r.executors.length > 0);

export const CouncilSessionBatchForm = forwardRef<
  CouncilSessionBatchHandle,
  {
    users: ServerUser[];
    councilTitles: string[];
    editing?: Assignment;
    onDone: () => void;
    /** وضعیت busy برای دکمهٔ ثبت در فوتر دیالوگ */
    onBusyChange?: (busy: boolean) => void;
  }
>(function CouncilSessionBatchForm({ users, councilTitles, editing, onDone, onBusyChange }, ref) {
  const todayKey = dateToKey(new Date());
  const [sessionTitle, setSessionTitle] = useState(editing?.docContext || editing?.council?.authority || "");
  const [sessionDateKey, setSessionDateKey] = useState(editing?.council?.adoptedDateKey ?? editing?.regDateKey ?? todayKey);
  const [resolutions, setResolutions] = useState<ResDraft[]>([editing ? {
    ...newRes(todayKey), subject: editing.council?.subject || editing.title,
    text: editing.council?.text || editing.expectedAction,
    executors: editing.mainDgIds?.length ? editing.mainDgIds : [editing.mainDgId],
    cc: editing.ccDgIds ?? [], deadlineDate: editing.deadlineDateKey, quick: null,
  } : newRes(todayKey)]);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pickSessionDate, setPickSessionDate] = useState(false);
  const [deadlinePickerFor, setDeadlinePickerFor] = useState<string | null>(null);
  /** نوار جلسه پس از تکمیل به حالت فشرده می‌رود — ویرایش با دکمهٔ مداد */
  const [sessionLocked, setSessionLocked] = useState(false);
  /** فقط یک مصوبه باز است — بقیه ردیف فشرده (Data-Dense) */
  const [expandedId, setExpandedId] = useState<string | null>(resolutions[0].id);
  const errorSummaryRef = useRef<HTMLDivElement>(null);

  const candidates: Candidate[] = buildCandidates(users, editing);

  const clearError = (key: string) =>
    setErrors((prev) => {
      if (!(key in prev)) return prev;
      const { [key]: _drop, ...rest } = prev;
      return rest;
    });

  const setError = (key: string, msg: string) => setErrors((prev) => ({ ...prev, [key]: msg }));

  const patchRes = (id: string, patch: Partial<ResDraft>) =>
    setResolutions((list) => list.map((r) => (r.id === id ? { ...r, ...patch } : r)));

  // ---------------- اعتبارسنجی درون‌خطی onBlur (اسکیل: Inline Validation) ----------------

  const blurValidate = (cardId: string, field: "subject" | "text" | "executors") => {
    const r = resolutions.find((x) => x.id === cardId);
    if (!r) return;
    const key = `${cardId}:${field}`;
    if (field === "subject") {
      if (r.subject.trim().length < 2) setError(key, "موضوع مصوبه را وارد کنید");
      else clearError(key);
    } else if (field === "text") {
      if (r.text.trim().length < 2) setError(key, "متن مصوبه را وارد کنید");
      else clearError(key);
    } else {
      if (r.executors.length === 0) setError(key, "حداقل یک مجری انتخاب کنید");
      else clearError(key);
    }
  };

  const sessionValid = sessionTitle.trim().length >= 2 && Boolean(sessionDateKey);

  // ---------------- مصوبات: افزودن/حذف/نقش‌ها ----------------

  const addRes = () => {
    const res = newRes(sessionDateKey);
    setResolutions((list) => [...list, res]);
    setExpandedId(res.id);
    clearError("resolutions");
  };

  const removeRes = (id: string) => {
    setResolutions((list) => (list.length > 1 ? list.filter((r) => r.id !== id) : list));
    setExpandedId((cur) => (cur === id ? null : cur));
    setErrors((prev) => {
      const rest = { ...prev };
      for (const k of Object.keys(rest)) if (k.startsWith(`${id}:`)) delete rest[k];
      return rest;
    });
  };

  /** چرخش نقش چیپ داخل یک کارت: بدون نقش ← مجری ← رونوشت ← بدون نقش */
  const cycleRole = (cardId: string, userId: string) => {
    const card = resolutions.find((r) => r.id === cardId);
    if (!card) return;
    const isExec = card.executors.includes(userId);
    const isCc = card.cc.includes(userId);
    if (!isExec && !isCc) {
      patchRes(cardId, { executors: [...card.executors, userId] });
      clearError(`${cardId}:executors`);
    } else if (isExec) {
      patchRes(cardId, {
        executors: card.executors.filter((x) => x !== userId),
        cc: card.cc.includes(userId) ? card.cc : [...card.cc, userId],
      });
    } else {
      patchRes(cardId, { cc: card.cc.filter((x) => x !== userId) });
    }
  };
  const roleStateOf = (cardId: string, userId: string): RoleState => {
    const card = resolutions.find((r) => r.id === cardId);
    if (!card) return "none";
    return card.executors.includes(userId) ? "exec" : card.cc.includes(userId) ? "cc" : "none";
  };

  /** گزینهٔ سریع مهلت یک کارت — نسبت به تاریخ برگزاری جلسه */
  const applyQuick = (cardId: string, label: string) => {
    const card = resolutions.find((r) => r.id === cardId);
    if (card?.quick === label) {
      patchRes(cardId, { quick: null });
      return;
    }
    patchRes(cardId, { quick: label, deadlineDate: quickDeadlineKey(label, sessionDateKey) });
    clearError(`${cardId}:deadline`);
  };

  /** تغییر تاریخ جلسه — گزینه‌های سریعِ فعال هر کارت دوباره اعمال می‌شود */
  const changeSessionDate = (k: string) => {
    setSessionDateKey(k);
    setResolutions((list) =>
      list.map((r) => (r.quick ? { ...r, deadlineDate: quickDeadlineKey(r.quick, k) } : r)),
    );
    setPickSessionDate(false);
    if (sessionTitle.trim().length >= 2) setSessionLocked(true);
  };

  // ---------------- ثبت نهایی ----------------

  const submit = async () => {
    const next: Record<string, string> = {};
    if (!sessionValid) next.sessionTitle = "عنوان جلسه را وارد کنید";
    resolutions.forEach((r, i) => {
      if (!r.subject.trim()) next[`${r.id}:subject`] = `موضوع مصوبهٔ ${toFa(i + 1)} را وارد کنید`;
      if (!r.text.trim()) next[`${r.id}:text`] = `متن مصوبهٔ ${toFa(i + 1)} را وارد کنید`;
      if (r.executors.length === 0)
        next[`${r.id}:executors`] = `برای مصوبهٔ ${toFa(i + 1)} حداقل یک مجری انتخاب کنید`;
    });
    setErrors(next);
    if (Object.keys(next).length > 0) {
      // نخستین مصوبهٔ ناقص باز می‌شود تا کاربر مستقیم روی مورد برسد
      const firstBad = resolutions.find((r) => Object.keys(next).some((k) => k.startsWith(`${r.id}:`)));
      if (firstBad) setExpandedId(firstBad.id);
      setSessionLocked(false);
      requestAnimationFrame(() => errorSummaryRef.current?.focus());
      return;
    }

    onBusyChange?.(true);
    try {
      if (editing) {
        await updateCouncilFromSession(editing, sessionTitle, sessionDateKey, resolutions[0]);
        toast.success("مصوبه ویرایش شد");
        onDone();
        return;
      }
      const result = await createCouncilSession({
        sessionTitle: sessionTitle.trim(),
        sessionDateKey,
        resolutions: resolutions.map((r) => ({
          subject: r.subject.trim(),
          text: r.text.trim(),
          mainDgIds: r.executors,
          cc: r.cc,
          deadlineDateKey: r.deadlineDate,
        })),
      });
      if (!result.ok) {
        const rowErrors: Record<string, string> = {};
        for (const e of result.errors ?? []) {
          const card = resolutions[e.index];
          if (!card) continue;
          rowErrors[`${card.id}:server`] = e.errors.join(" · ");
        }
        setErrors(rowErrors);
        const firstBad = resolutions.find((r) => `${r.id}:server` in rowErrors);
        if (firstBad) setExpandedId(firstBad.id);
        toast.error(result.message ?? "برخی مصوبات کامل نیست");
        requestAnimationFrame(() => errorSummaryRef.current?.focus());
        return;
      }
      toast.success(`${toFa(result.created ?? resolutions.length)} مصوبهٔ جلسه ثبت و ابلاغ شد`, {
        description: sessionTitle.trim(),
      });
      onDone();
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      onBusyChange?.(false);
    }
  };

  useImperativeHandle(ref, () => ({ submit: () => void submit() }));

  const completeCount = resolutions.filter(isComplete).length;
  const incompleteCount = resolutions.length - completeCount;

  // ---------------- بج کوچک مشترک ردیف‌ها ----------------

  const RowBadge = ({ children, tone = "neutral" }: { children: React.ReactNode; tone?: "neutral" | "primary" | "success" | "warn" }) => (
    <span
      className={
        "inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[11.5px] font-bold num " +
        (tone === "success"
          ? "bg-csuccess/10 text-csuccess"
          : tone === "warn"
            ? "bg-cwarn/10 text-cwarn"
            : tone === "primary"
              ? "bg-cprimary-soft text-cprimary"
              : "bg-cmuted/10 text-cmuted")
      }
    >
      {children}
    </span>
  );

  return (
    <div className="space-y-5" dir="rtl">
      {Object.keys(errors).length > 0 && (
        <AssignmentErrorSummary errors={errors} errorSummaryRef={errorSummaryRef} />
      )}

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1fr)_220px]">
        {/* ستون اصلی — جلسه + مصوبات */}
        <div className="min-w-0 space-y-5">
          {/* ۱) نوار جلسه — پس از تکمیل فشرده می‌شود (افشای تدریجی) */}
          <section className="overflow-hidden rounded-2xl border border-cprimary/20 bg-cprimary-soft/40 p-4 sm:p-5">
            {sessionLocked ? (
              /* حالت فشرده — خلاصهٔ جلسه در یک ردیف */
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex min-w-0 flex-wrap items-center gap-2">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-cprimary-soft text-cprimary">
                    <Check size={15} aria-hidden />
                  </span>
                  <span className="min-w-0 truncate text-[14px] font-extrabold text-csoft">
                    {sessionTitle.trim()}
                  </span>
                  <RowBadge tone="primary">{fmtJDate(sessionDateKey)}</RowBadge>
                </div>
                <button
                  type="button"
                  onClick={() => setSessionLocked(false)}
                  aria-label="ویرایش مشخصات جلسه"
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-cborder bg-ccard2 px-2.5 py-1.5 text-[12.5px] font-bold text-cmuted transition-colors duration-200 hover:border-cprimary/50 hover:text-cprimary motion-reduce:transition-none"
                >
                  <Pencil size={13} aria-hidden />
                  ویرایش
                </button>
              </div>
            ) : (
              <>
                <div className="mb-5 flex items-start gap-3 border-b border-cborder pb-4">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-cprimary-soft text-cprimary"><CalendarDays size={21} aria-hidden /></span>
                  <div className="min-w-0">
                    <h3 className="text-base font-extrabold text-ctext">مشخصات جلسه</h3>
                    <p className="mt-1 text-[13px] leading-6 text-cmuted">اطلاعات مشترک همهٔ مصوبات این جلسه را وارد کنید.</p>
                  </div>
                </div>

                <label htmlFor="f-session-title" className={labelCls}>
                  عنوان جلسه <span className="text-cdanger" aria-hidden>*</span>
                </label>
                {councilTitles.length > 0 && (
                  <div className="mb-2 flex flex-wrap gap-1.5" role="group" aria-label="عناوین جلسات پرتکرار">
                    {councilTitles.map((t) => (
                      <button
                        key={t}
                        type="button"
                        aria-pressed={sessionTitle === t}
                        onClick={() => {
                          setSessionTitle(sessionTitle === t ? "" : t);
                          clearError("sessionTitle");
                        }}
                        className={
                          "max-w-full min-h-[32px] cursor-pointer truncate rounded-full border px-3 py-1 text-[12.5px] font-bold transition-colors duration-200 motion-reduce:transition-none " +
                          (sessionTitle === t
                            ? "border-cprimary bg-cprimary-soft text-cprimary"
                            : "border-cborder bg-ccard2 text-cmuted hover:border-cprimary/40 hover:text-csoft")
                        }
                      >
                        {sessionTitle === t ? "✓ " : ""}
                        {t}
                      </button>
                    ))}
                  </div>
                )}
                <AdminInput
                  id="f-session-title"
                  value={sessionTitle}
                  onChange={(e) => {
                    setSessionTitle(e.target.value);
                    clearError("sessionTitle");
                  }}
                  onBlur={() => {
                    if (sessionTitle.trim().length < 2) setError("sessionTitle", "عنوان جلسه را وارد کنید");
                  }}
                  aria-invalid={Boolean(errors.sessionTitle)}
                  placeholder="مثال: شورای مدیران"
                  className={errors.sessionTitle ? "border-cdanger/60" : ""}
                />
                {errors.sessionTitle && (
                  <p role="alert" className={errCls}>
                    {errors.sessionTitle}
                  </p>
                )}
                {councilTitles.length > 0 && (
                  <span className="mt-1 block text-[12px] text-cmuted">
                    عناوین پرتکرار در «تنظیمات ← عناوین جلسات» مدیریت می‌شود.
                  </span>
                )}

                <div className="mt-3">
                  <span className={labelCls}>تاریخ برگزاری جلسه</span>
                  <button type="button" onClick={() => setPickSessionDate(true)} className={dateButtonClass} aria-haspopup="dialog">
                    <span className="text-cmuted">
                      <CalendarDays size={14} className="text-cprimary" aria-hidden />
                    </span>
                    <span className="num truncate font-bold">{fmtJFull(sessionDateKey)}</span>
                  </button>
                  <span className="mt-1 block text-[12px] text-cmuted">
                    روز برگزاری جلسه است و به‌عنوان تاریخ سندِ همهٔ مصوبات این جلسه ثبت می‌شود.
                  </span>
                </div>

                {sessionValid && (
                  <button
                    type="button"
                    onClick={() => {
                      setSessionLocked(true);
                      setExpandedId((cur) => cur ?? resolutions[0]?.id ?? null);
                    }}
                    className="mt-4 inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-xl bg-cprimary px-4 text-[13px] font-extrabold text-white transition-colors duration-200 hover:opacity-90 motion-reduce:transition-none"
                  >
                    <ChevronDown size={14} aria-hidden />
                    ثبت جلسه و ادامه به مصوبات
                  </button>
                )}
              </>
            )}
          </section>

          {/* ۲) مصوبات — ردیف‌های جمع‌شونده (Data-Dense) */}
          <section className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3 px-1">
              <div className="flex items-center gap-3">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-cprimary-soft text-cprimary"><ClipboardList size={21} aria-hidden /></span>
                <div>
                  <h3 className="text-base font-extrabold text-ctext">مصوبات جلسه</h3>
                  <p className="num mt-1 text-[12px] text-cmuted">{toFa(resolutions.length)} مصوبه · {toFa(completeCount)} آمادهٔ ثبت</p>
                </div>
              </div>
              {!editing && <button
                type="button"
                onClick={addRes}
                className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border border-cprimary/40 bg-cprimary-soft px-4 text-[13px] font-bold text-cprimary transition-colors duration-200 hover:border-cprimary motion-reduce:transition-none"
              >
                <Plus size={13} aria-hidden />
                مصوبهٔ جدید
              </button>}
            </div>

            {resolutions.map((r, i) => {
              const open = expandedId === r.id;
              const done = isComplete(r);
              const hasServerError = `${r.id}:server` in errors;
              return open ? (
                /* ---------- مصوبهٔ باز (ویرایشگر) ---------- */
                <article
                  key={r.id}
                  className={"overflow-hidden rounded-2xl border bg-ccard p-4 sm:p-5 " + (hasServerError ? "border-cdanger/60" : "border-cborder")}
                >
                  <div className="mb-5 flex items-center justify-between gap-3 border-b border-cborder pb-4">
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="num flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-cprimary-soft text-sm font-extrabold text-cprimary">{toFa(i + 1)}</span>
                      <div><h4 className="text-[15px] font-extrabold text-ctext">جزئیات مصوبه</h4><p className="mt-1 text-[12px] text-cmuted">موضوع، متن و مسئولان اجرا</p></div>
                    </div>
                    <div className="flex items-center gap-1">
                      {resolutions.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removeRes(r.id)}
                          aria-label={`حذف مصوبهٔ ${toFa(i + 1)}`}
                          className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-xl border border-cborder bg-ccard2 text-cmuted transition-colors duration-200 hover:border-cdanger/50 hover:text-cdanger motion-reduce:transition-none"
                        >
                          <Trash2 size={14} aria-hidden />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setExpandedId(null)}
                        aria-label={`بستن ویرایشگر مصوبهٔ ${toFa(i + 1)}`}
                        className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-xl border border-cborder bg-ccard2 text-cmuted transition-colors duration-200 hover:border-cprimary/50 hover:text-cprimary motion-reduce:transition-none"
                      >
                        <ChevronDown size={15} aria-hidden />
                      </button>
                    </div>
                  </div>

                  <label htmlFor={`f-res-${r.id}-subject`} className={labelCls}>
                    موضوع مصوبه <span className="text-cdanger" aria-hidden>*</span>
                  </label>
                  <AdminInput
                    id={`f-res-${r.id}-subject`}
                    value={r.subject}
                    onChange={(e) => {
                      patchRes(r.id, { subject: e.target.value });
                      clearError(`${r.id}:subject`);
                    }}
                    onBlur={() => blurValidate(r.id, "subject")}
                    aria-invalid={Boolean(errors[`${r.id}:subject`])}
                    placeholder="مثال: سامانه‌سازی فرآیند درخواست‌های پژوهشی"
                    className={errors[`${r.id}:subject`] ? "border-cdanger/60" : ""}
                  />
                  {errors[`${r.id}:subject`] && (
                    <p role="alert" className={errCls}>
                      {errors[`${r.id}:subject`]}
                    </p>
                  )}

                  <div className="mt-5">
                    <label htmlFor={`f-res-${r.id}-text`} className={labelCls}>
                      متن مصوبه <span className="text-cdanger" aria-hidden>*</span>
                    </label>
                    <AdminTextarea
                      id={`f-res-${r.id}-text`}
                      value={r.text}
                      onChange={(e) => {
                        patchRes(r.id, { text: e.target.value });
                        clearError(`${r.id}:text`);
                      }}
                      onBlur={() => blurValidate(r.id, "text")}
                      aria-invalid={Boolean(errors[`${r.id}:text`])}
                      placeholder="شرح اقدام مورد انتظار از مجری — همان متن مصوبه ثبت می‌شود"
                      className={errors[`${r.id}:text`] ? "border-cdanger/60" : ""}
                    />
                    {errors[`${r.id}:text`] && (
                      <p role="alert" className={errCls}>
                        {errors[`${r.id}:text`]}
                      </p>
                    )}
                  </div>

                  <div className="mt-5 rounded-xl border border-cwarn/25 bg-cwarn/10 p-4">
                    <span className={labelCls}>مهلت اقدام</span>
                    <div className="mb-2 flex flex-wrap gap-1.5">
                      {QUICK_DEADLINE_LABELS.map((label) => {
                        const on = r.quick === label;
                        return (
                          <button
                            key={label}
                            type="button"
                            aria-pressed={on}
                            onClick={() => applyQuick(r.id, label)}
                            className={
                              "min-h-[32px] cursor-pointer rounded-full border px-3 py-1 text-[12.5px] font-bold transition-colors duration-200 motion-reduce:transition-none " +
                              (on
                                ? "border-cprimary bg-cprimary-soft text-cprimary"
                                : "border-cborder bg-ccard2 text-cmuted hover:border-cprimary/40 hover:text-csoft")
                            }
                          >
                            {label}
                          </button>
                        );
                      })}
                    </div>
                    <button
                      type="button"
                      onClick={() => setDeadlinePickerFor(r.id)}
                      className={dateButtonClass}
                      aria-haspopup="dialog"
                    >
                      <span className="text-cmuted">
                        <CalendarDays size={14} className="text-cprimary" aria-hidden />
                      </span>
                      <span className="num truncate font-bold">{fmtJFull(r.deadlineDate)}</span>
                    </button>
                    <span className="mt-1 block text-[12px] text-cmuted">
                      فقط تاریخ — نسبت به روز جلسه محاسبه می‌شود؛ ساعت مهلت لازم نیست.
                    </span>
                  </div>

                  <div className="mt-4 rounded-xl border border-cprimary/20 bg-cprimary-soft/40 p-4">
                    <div className="mb-1 flex items-center justify-between">
                      <span className="flex items-center gap-2 text-[13px] font-bold text-csoft">
                        <Users size={16} className="text-cprimary" aria-hidden />
                        مجری و رونوشت <span className="text-cdanger" aria-hidden>*</span>
                      </span>
                      <span className="num text-[12px] font-bold text-cmuted">
                        مجری {toFa(r.executors.length)} · رونوشت {toFa(r.cc.length)}
                      </span>
                    </div>
                    <p className="mb-2 text-[12px] leading-5 text-cmuted">
                      هر اداره کل با یک لمس نقش می‌گیرد: مجری ← رونوشت ← بدون نقش. «دفتر» هم می‌تواند مجری باشد.
                    </p>
                    {candidates.length === 0 ? (
                      <p className="rounded-xl border border-dashed border-cborder px-3 py-2.5 text-center text-[12.5px] font-bold text-cmuted">
                        مدیرکل فعالی ثبت نشده است — از بخش کاربران اضافه کنید
                      </p>
                    ) : (
                      <div className="flex flex-wrap gap-1.5">
                        {candidates.map((c) => (
                          <RoleChip
                            key={c.id}
                            candidate={c}
                            state={roleStateOf(r.id, c.id)}
                            onCycle={() => cycleRole(r.id, c.id)}
                          />
                        ))}
                      </div>
                    )}
                    {errors[`${r.id}:executors`] && (
                      <p role="alert" className={errCls}>
                        {errors[`${r.id}:executors`]}
                      </p>
                    )}
                  </div>

                  {errors[`${r.id}:server`] && (
                    <p role="alert" className={errCls}>
                      {errors[`${r.id}:server`]}
                    </p>
                  )}
                </article>
              ) : (
                /* ---------- ردیف فشرده (جمع‌شده) ---------- */
                <button
                  key={r.id}
                  type="button"
                  onClick={() => setExpandedId(r.id)}
                  aria-expanded={false}
                  aria-label={`ویرایش مصوبهٔ ${toFa(i + 1)}: ${r.subject.trim() || "بدون موضوع"}`}
                  className={
                    "grid min-h-[64px] w-full cursor-pointer grid-cols-[auto_auto_minmax(0,1fr)_auto_auto] items-center gap-3 rounded-2xl border bg-ccard px-4 py-3 text-right transition-colors duration-200 motion-reduce:transition-none " +
                    (hasServerError
                      ? "border-cdanger/50 hover:border-cdanger"
                      : done
                        ? "border-cborder hover:border-cprimary/50"
                        : "border-cwarn/40 hover:border-cwarn")
                  }
                >
                  <span
                    aria-hidden
                    className={
                      "flex h-6 w-6 shrink-0 items-center justify-center rounded-full " +
                      (hasServerError
                        ? "bg-cdanger/10 text-cdanger"
                        : done
                          ? "bg-csuccess/10 text-csuccess"
                          : "bg-cwarn/10 text-cwarn")
                    }
                  >
                    {done && !hasServerError ? <Check size={13} /> : <CircleAlert size={13} />}
                  </span>
                  <span className="num shrink-0 text-[12.5px] font-extrabold text-cmuted">
                    {toFa(i + 1)}.
                  </span>
                  <span className="min-w-0 truncate text-[13.5px] font-bold text-csoft">
                    {r.subject.trim() || <span className="font-normal text-cmuted">موضوع وارد نشده</span>}
                  </span>
                  <span className="hidden shrink-0 items-center gap-1.5 sm:flex">
                    <RowBadge tone={r.executors.length > 0 ? "neutral" : "warn"}>
                      مجری {toFa(r.executors.length)}
                    </RowBadge>
                    <RowBadge tone="primary">{fmtJDate(r.deadlineDate)}</RowBadge>
                  </span>
                  <ChevronDown size={15} aria-hidden className="shrink-0 text-cmuted" />
                </button>
              );
            })}

            {!editing && <button
              type="button"
              onClick={addRes}
              className="flex min-h-[46px] w-full cursor-pointer items-center justify-center gap-1.5 rounded-2xl border border-dashed border-cborder bg-ccard2 text-[13.5px] font-extrabold text-cmuted transition-colors duration-200 hover:border-cprimary/50 hover:text-cprimary motion-reduce:transition-none"
            >
              <Plus size={16} aria-hidden />
              افزودن مصوبهٔ بعدی
            </button>}
          </section>
        </div>

        {/* ستون وضعیت — فقط دسکتاپ (Data-Dense aside) */}
        <aside className="hidden xl:block">
          <div className="sticky top-0 space-y-3">
            <section className="rounded-2xl border border-cborder bg-ccard p-4">
              <p className="mb-4 flex items-center gap-2 text-[13px] font-extrabold text-ctext"><FileText size={16} className="text-cprimary" aria-hidden /> وضعیت ثبت</p>
              <dl className="space-y-1.5 text-[12px]">
                <div className="flex items-center justify-between">
                  <dt className="text-cmuted">مصوبات جلسه</dt>
                  <dd className="num font-extrabold text-csoft">{toFa(resolutions.length)}</dd>
                </div>
                <div className="flex items-center justify-between">
                  <dt className="text-cmuted">کامل</dt>
                  <dd className="num font-extrabold text-csuccess">{toFa(completeCount)}</dd>
                </div>
                <div className="flex items-center justify-between">
                  <dt className="text-cmuted">ناقص</dt>
                  <dd className={"num font-extrabold " + (incompleteCount > 0 ? "text-cwarn" : "text-csoft")}>
                    {toFa(incompleteCount)}
                  </dd>
                </div>
              </dl>
            </section>

            <section className="rounded-2xl border border-cborder bg-ccard px-3 py-2.5">
              <p className="mb-1.5 text-[12.5px] font-extrabold text-csoft">مصوبات</p>
              <ul className="space-y-1">
                {resolutions.map((r, i) => {
                  const done = isComplete(r);
                  return (
                    <li key={r.id}>
                      <button
                        type="button"
                        onClick={() => setExpandedId(r.id)}
                        className="flex w-full cursor-pointer items-center gap-1.5 rounded-lg px-1.5 py-1 text-right transition-colors duration-200 hover:bg-ccard2 motion-reduce:transition-none"
                      >
                        <span
                          aria-hidden
                          className={"h-1.5 w-1.5 shrink-0 rounded-full " + (done ? "bg-csuccess" : "bg-cwarn")}
                        />
                        <span className="num shrink-0 text-[11.5px] font-bold text-cmuted">{toFa(i + 1)}.</span>
                        <span className="min-w-0 truncate text-[12px] font-bold text-csoft">
                          {r.subject.trim() || "بدون موضوع"}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </section>

          </div>
        </aside>
      </div>

      <p className="text-center text-[12px] leading-6 text-cmuted">
        عنوان جلسه، تاریخ و زمینهٔ سند برای همهٔ مصوبات یکسان ثبت می‌شود — فقط محتوای هر مصوبه متفاوت است.
      </p>

      {/* دیت‌پیکرهای شمسی — جلسه + مهلت کارت فعال */}
      <JalaliDatePicker
        open={pickSessionDate}
        onClose={() => setPickSessionDate(false)}
        value={sessionDateKey}
        onChange={changeSessionDate}
      />
      <JalaliDatePicker
        open={deadlinePickerFor !== null}
        onClose={() => setDeadlinePickerFor(null)}
        value={resolutions.find((r) => r.id === deadlinePickerFor)?.deadlineDate ?? sessionDateKey}
        onChange={(k) => {
          if (deadlinePickerFor) patchRes(deadlinePickerFor, { deadlineDate: k, quick: null });
          setDeadlinePickerFor(null);
        }}
      />
    </div>
  );
});
