"use client";

// فرم جلسه‌محور «ثبت مصوبات شورا» — بازطراحی کامل شیوهٔ ثبت مصوبه (وب):
//  ۱) مشخصات جلسه یک‌بار: عنوان جلسه (چیپ عناوین پرتکرار + متن آزاد) و تاریخ برگزاری
//     با دیت‌پیکر شمسی — این دو برای همهٔ مصوبات جلسه مشترک است و تکرار نمی‌شود.
//  ۲) مصوبات تکی: هر مصوبه یک کارت — موضوع، متن مصوبه (همان شرح اقدام مورد انتظار،
//     یک فیلد برای هر دو)، مهلت اقدام فقط با دیت‌پیکر شمسی + گزینه‌های سریع
//     (ساعت مهلت و درجه اهمیت حذف شده‌اند)، مجری/رونوشت با چیپ سه‌حالته.
//     شمارهٔ مصوبه خودکار است (۱، ۲، …) و در ثبت با ارقام فارسی ذخیره می‌شود.
//  ۳) ثبت نهایی یک‌باره: همهٔ مصوبات در یک تراکنش سمت سرور ثبت می‌شوند — یا همه یا هیچ.
//
// اصول همان اسکیل UI UX قبلی دیالوگ تکلیف: تخت، بدون گرادیان/سایه، رنگ فقط از
// توکن‌ها، RTL، افشای تدریجی، خطای درون‌خطی + خلاصهٔ خطای فوکوس‌پذیر، وضعیت در
// متن چیپ نه فقط رنگ، شمارهٔ مصوبه به‌عنوان برچسب کارت (نه فیلد اضافه).

import { forwardRef, useImperativeHandle, useRef, useState } from "react";
import { CalendarDays, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { createCouncilSession } from "@/lib/admin-api/assignments";
import { errorMessage } from "@/lib/api";
import { dateToKey, fmtJFull } from "@/lib/jalali";
import { toFa } from "@/lib/format";
import type { ServerUser } from "@/lib/endpoints";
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
  /** مجریان — شناسهٔ مدیرکل/دفتر */
  executors: string[];
  cc: string[];
  /** مهلت اقدام — dateKey شمسی (میلیادی زیرین، نمایش شمسی) */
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

export const CouncilSessionBatchForm = forwardRef<
  CouncilSessionBatchHandle,
  {
    users: ServerUser[];
    councilTitles: string[];
    onDone: () => void;
    /** وضعیت busy برای دکمهٔ ثبت در فوتر دیالوگ */
    onBusyChange?: (busy: boolean) => void;
  }
>(function CouncilSessionBatchForm({ users, councilTitles, onDone, onBusyChange }, ref) {
  const todayKey = dateToKey(new Date());
  const [sessionTitle, setSessionTitle] = useState("");
  const [sessionDateKey, setSessionDateKey] = useState(todayKey);
  const [resolutions, setResolutions] = useState<ResDraft[]>([newRes(todayKey)]);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pickSessionDate, setPickSessionDate] = useState(false);
  /** دیت‌پیکر مهلت — شناسهٔ کارت مصوبهٔ فعال */
  const [deadlinePickerFor, setDeadlinePickerFor] = useState<string | null>(null);
  const errorSummaryRef = useRef<HTMLDivElement>(null);

  const candidates: Candidate[] = buildCandidates(users, undefined);

  const clearError = (key: string) =>
    setErrors((prev) => {
      if (!(key in prev)) return prev;
      const { [key]: _drop, ...rest } = prev;
      return rest;
    });

  const patchRes = (id: string, patch: Partial<ResDraft>) =>
    setResolutions((list) => list.map((r) => (r.id === id ? { ...r, ...patch } : r)));

  const addRes = () => setResolutions((list) => [...list, newRes(sessionDateKey)]);

  const removeRes = (id: string) => {
    setResolutions((list) => (list.length > 1 ? list.filter((r) => r.id !== id) : list));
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
  };

  /** اعتبارسنجی سمت کلاینت — خطای درون‌خطی + خلاصهٔ فوکوس‌پذیر */
  const validate = (): boolean => {
    const next: Record<string, string> = {};
    if (!sessionTitle.trim()) next.sessionTitle = "عنوان جلسه را وارد کنید";
    resolutions.forEach((r, i) => {
      if (!r.subject.trim()) next[`${r.id}:subject`] = `موضوع مصوبهٔ ${toFa(i + 1)} را وارد کنید`;
      if (!r.text.trim()) next[`${r.id}:text`] = `متن مصوبهٔ ${toFa(i + 1)} را وارد کنید`;
      if (r.executors.length === 0) next[`${r.id}:executors`] = `برای مصوبهٔ ${toFa(i + 1)} حداقل یک مجری انتخاب کنید`;
    });
    setErrors(next);
    if (Object.keys(next).length > 0) {
      requestAnimationFrame(() => errorSummaryRef.current?.focus());
      return false;
    }
    return true;
  };

  const submit = async () => {
    if (!validate()) return;
    onBusyChange?.(true);
    try {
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
        // خطاهای ردیفی سرور — روی همان کارت نمایش داده می‌شود
        const next: Record<string, string> = {};
        for (const e of result.errors ?? []) {
          const card = resolutions[e.index];
          if (!card) continue;
          next[`${card.id}:server`] = e.errors.join(" · ");
        }
        setErrors(next);
        toast.error(result.message ?? "برخی مصوبات کامل نیست");
        requestAnimationFrame(() => errorSummaryRef.current?.focus());
        return;
      }
      toast.success(`${toFa(result.created ?? resolutions.length)} مصوبهٔ جلسه ثبت و ابلاغ شد`);
      onDone();
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      onBusyChange?.(false);
    }
  };

  useImperativeHandle(ref, () => ({ submit: () => void submit() }));

  const hasErrors = Object.keys(errors).length > 0;

  return (
    <div className="space-y-4">
      {hasErrors && <AssignmentErrorSummary errors={errors} errorSummaryRef={errorSummaryRef} />}

      {/* ۱) مشخصات جلسه — یک‌بار برای کل جلسه */}
      <section className="rounded-2xl border border-cborder bg-ccard px-3.5 py-3">
        <div className="mb-2.5 flex items-center justify-between">
          <span className="text-[13px] font-extrabold text-csoft">مشخصات جلسه</span>
          <span className="text-[11.5px] font-bold text-cmuted">یک‌بار برای همهٔ مصوبات</span>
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
                  "max-w-full min-h-[32px] cursor-pointer truncate rounded-full border px-3 py-1 text-[12.5px] font-bold transition-colors " +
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
              <CalendarDays size={14} className="text-cprimary" />
            </span>
            <span className="num truncate font-bold">{fmtJFull(sessionDateKey)}</span>
          </button>
          <span className="mt-1 block text-[12px] text-cmuted">
            روز برگزاری جلسه است و به‌عنوان تاریخ سندِ همهٔ مصوبات این جلسه ثبت می‌شود.
          </span>
        </div>
      </section>

      {/* ۲) مصوبات جلسه — هر مصوبه یک کارت */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-[13px] font-extrabold text-csoft">
            مصوبات جلسه <span className="text-cmuted">({toFa(resolutions.length)} مورد)</span>
          </span>
        </div>

        {resolutions.map((r, i) => {
          const cardInvalid = Object.keys(errors).some((k) => k.startsWith(`${r.id}:`));
          return (
            <article
              key={r.id}
              className={
                "rounded-2xl border bg-ccard px-3.5 py-3 " +
                (cardInvalid ? "border-cdanger/60" : "border-cborder")
              }
            >
              <div className="mb-2.5 flex items-center justify-between">
                <span className="num text-[13px] font-extrabold text-cprimary">
                  مصوبهٔ {toFa(i + 1)}
                </span>
                {resolutions.length > 1 && (
                  <button
                    type="button"
                    onClick={() => removeRes(r.id)}
                    aria-label={`حذف مصوبهٔ ${toFa(i + 1)}`}
                    className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-xl border border-cborder bg-ccard2 text-cmuted transition-colors hover:border-cdanger/50 hover:text-cdanger"
                  >
                    <Trash2 size={14} aria-hidden />
                  </button>
                )}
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
                aria-invalid={Boolean(errors[`${r.id}:subject`])}
                placeholder="مثال: سامانه‌سازی فرآیند درخواست‌های پژوهشی"
                className={errors[`${r.id}:subject`] ? "border-cdanger/60" : ""}
              />
              {errors[`${r.id}:subject`] && (
                <p role="alert" className={errCls}>
                  {errors[`${r.id}:subject`]}
                </p>
              )}

              <div className="mt-3">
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

              <div className="mt-3">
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
                          "min-h-[32px] cursor-pointer rounded-full border px-3 py-1 text-[12.5px] font-bold transition-colors " +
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
                    <CalendarDays size={14} className="text-cprimary" />
                  </span>
                  <span className="num truncate font-bold">{fmtJFull(r.deadlineDate)}</span>
                </button>
                <span className="mt-1 block text-[12px] text-cmuted">
                  فقط تاریخ — نسبت به روز جلسه محاسبه می‌شود؛ ساعت مهلت لازم نیست.
                </span>
              </div>

              <div className="mt-3 rounded-xl border border-cborder bg-ccard2 px-3 py-2.5">
                <div className="mb-1 flex items-center justify-between">
                  <span className="text-[13px] font-bold text-csoft">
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
          );
        })}

        <button
          type="button"
          onClick={addRes}
          className="flex min-h-[48px] w-full cursor-pointer items-center justify-center gap-1.5 rounded-2xl border border-dashed border-cborder bg-ccard2 text-[13.5px] font-extrabold text-cmuted transition-colors hover:border-cprimary/50 hover:text-cprimary"
        >
          <Plus size={16} aria-hidden />
          افزودن مصوبهٔ بعدی
        </button>
      </section>

      {/* ۳) ثبت نهایی — دکمه در نوار ثابت فوتر دیالوگ است؛ همهٔ مصوبات با یک ثبت
          و در یک تراکنش سمت سرور ذخیره می‌شوند */}
      <p className="text-center text-[12px] text-cmuted">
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
      {/* کلاس‌های مشترک از create/form-classes می‌آیند */}
    </div>
  );
});
