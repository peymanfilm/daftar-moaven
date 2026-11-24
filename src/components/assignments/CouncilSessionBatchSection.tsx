"use client";

// فرم جلسه‌محور «ثبت مصوبات شورا» — نسخهٔ موبایل، بازطراحی‌شده با اسکیل ui-ux-pro-max
// (هم‌تراز با CouncilSessionBatchForm وب):
//  ۱) مشخصات جلسه یک‌بار (چیپ عناوین + دیت‌پیکر شمسی) — پس از تکمیل به نوار فشرده جمع می‌شود
//  ۲) مصوبات به‌صورت ردیف جمع‌شونده (فقط مصوبهٔ در حال ویرایش باز است) — با تعداد زیاد
//     مصوبه، اسکرول کوتاه می‌ماند؛ هر ردیف: وضعیت ✓/⚠ + شماره + موضوع + مهلت
//  ۳) ثبت نهایی یک‌باره با دکمهٔ SubmitBar اورلی (ref) — تراکنش اتمیک سمت سرور.
// ساعت مهلت و درجه اهمیت حذف؛ مهلت فقط دیت‌پیکر شمسی + گزینه‌های سریع.
// قواعد اسکیل: اعتبارسنجی onBlur، role=alert، هدف لمس ≥۴۲px، cursor-pointer،
// transition-colors، آیکن Lucide، prefers-reduced-motion.

import { forwardRef, useImperativeHandle, useRef, useState } from "react";
import { CalendarDays, Check, ChevronDown, CircleAlert, Pencil, Plus, Trash2, UserCheck } from "lucide-react";
import { toast } from "sonner";
import { apiPost } from "@/lib/api";
import { useApp } from "@/lib/store";
import { dateToKey, fmtJDate, fmtJFull } from "@/lib/jalali";
import { toFa } from "@/lib/format";
import type { CouncilSessionResult } from "@/lib/admin-api/assignments";
import { Avatar } from "@/components/app/Avatar";
import { JalaliDatePicker } from "@/components/app/Pickers";
import { QUICK_DEADLINE_LABELS, quickDeadlineKey } from "./new/doc-types";
import type { Candidate, RoleState } from "./new-assignment-meta";
import type { Assignment } from "@/lib/types";
import { updateCouncilFromSession } from "./council-edit";

/** دسترسی SubmitBar اورلی به ثبت فرم */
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
  deadlineDate: string;
  quick: string | null;
}

const mobileInputCls = (err?: string) =>
  "w-full rounded-xl border bg-ccard2 px-3.5 py-3 text-[15.5px] font-semibold outline-none transition-colors placeholder:text-cmuted " +
  (err ? "border-cdanger/60" : "border-cborder focus:border-cprimary/60");

const newRes = (sessionDateKey: string): ResDraft => ({
  id: `r${Math.random().toString(36).slice(2, 9)}`,
  subject: "",
  text: "",
  executors: [],
  cc: [],
  deadlineDate: quickDeadlineKey("۱ هفته", sessionDateKey),
  quick: "۱ هفته",
});

const isComplete = (r: ResDraft): boolean =>
  Boolean(r.subject.trim() && r.text.trim() && r.executors.length > 0);

export const CouncilSessionBatchSection = forwardRef<
  CouncilSessionBatchHandle,
  {
    /** نامندهای مجری/رونوشت — مدیرکل‌های فعال + دفتر (از اورلی می‌آید) */
    candidates: Candidate[];
    councilTitles: string[];
    editing?: Assignment;
    onDone: () => void;
    onBusyChange?: (busy: boolean) => void;
  }
>(function CouncilSessionBatchSection({ candidates, councilTitles, editing, onDone, onBusyChange }, ref) {
  const todayKey = dateToKey(new Date());
  const refresh = useApp((s) => s.refresh);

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
  const [sessionLocked, setSessionLocked] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(resolutions[0].id);
  const errorSummaryRef = useRef<HTMLDivElement>(null);

  const clearError = (key: string) =>
    setErrors((prev) => {
      if (!(key in prev)) return prev;
      const { [key]: _drop, ...rest } = prev;
      return rest;
    });

  const setError = (key: string, msg: string) => setErrors((prev) => ({ ...prev, [key]: msg }));

  const patchRes = (id: string, patch: Partial<ResDraft>) =>
    setResolutions((list) => list.map((r) => (r.id === id ? { ...r, ...patch } : r)));

  // اعتبارسنجی درون‌خطی onBlur (اسکیل: Inline Validation — نه فقط هنگام ثبت)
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

  const addRes = () => {
    const res = newRes(sessionDateKey);
    setResolutions((list) => [...list, res]);
    setExpandedId(res.id);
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

  const applyQuick = (cardId: string, label: string) => {
    const card = resolutions.find((r) => r.id === cardId);
    if (card?.quick === label) {
      patchRes(cardId, { quick: null });
      return;
    }
    patchRes(cardId, { quick: label, deadlineDate: quickDeadlineKey(label, sessionDateKey) });
    clearError(`${cardId}:deadline`);
  };

  const changeSessionDate = (k: string) => {
    setSessionDateKey(k);
    setResolutions((list) =>
      list.map((r) => (r.quick ? { ...r, deadlineDate: quickDeadlineKey(r.quick, k) } : r)),
    );
    setPickSessionDate(false);
    if (sessionTitle.trim().length >= 2) setSessionLocked(true);
  };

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
        await refresh({ silent: true });
        toast.success("مصوبه ویرایش شد");
        onDone();
        return;
      }
      const result = await apiPost<CouncilSessionResult>("/api/assignments/council-session", {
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
      await refresh({ silent: true });
      toast.success(`${toFa(result.created ?? resolutions.length)} مصوبهٔ جلسه ثبت و ابلاغ شد`, {
        description: sessionTitle.trim(),
      });
      onDone();
    } catch {
      toast.error("ثبت جلسه انجام نشد — اتصال را بررسی کنید");
    } finally {
      onBusyChange?.(false);
    }
  };

  useImperativeHandle(ref, () => ({ submit: () => void submit() }));

  const completeCount = resolutions.filter(isComplete).length;
  const incompleteCount = resolutions.length - completeCount;

  return (
    <div className="space-y-3">
      {/* خلاصهٔ خطای فوکوس‌پذیر بالای فرم */}
      {Object.keys(errors).length > 0 && (
        <div
          ref={errorSummaryRef}
          tabIndex={-1}
          role="alert"
          className="rounded-xl border border-cdanger/50 bg-cdanger/5 px-3.5 py-2.5 outline-none"
        >
          <p className="text-[13.5px] font-extrabold text-cdanger">ثبت جلسه ناقص است:</p>
          <ul className="mt-1 space-y-0.5">
            {Object.entries(errors).map(([k, msg]) => (
              <li key={k} className="text-[12.5px] font-bold text-cdanger">
                {msg}
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* ۱) مشخصات جلسه — پس از تکمیل به نوار فشرده جمع می‌شود */}
      <section className="glass-card px-4 py-3.5">
        {sessionLocked ? (
          <div className="flex items-center justify-between gap-2">
            <div className="flex min-w-0 flex-wrap items-center gap-2">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-cprimary-soft text-cprimary">
                <Check size={16} aria-hidden />
              </span>
              <span className="min-w-0 truncate text-[15px] font-extrabold">{sessionTitle.trim()}</span>
              <span className="num shrink-0 rounded-full bg-cprimary-soft px-2.5 py-0.5 text-[12px] font-bold text-cprimary">
                {fmtJDate(sessionDateKey)}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setSessionLocked(false)}
              aria-label="ویرایش مشخصات جلسه"
              className="inline-flex min-h-[42px] cursor-pointer items-center gap-1.5 rounded-xl border border-cborder bg-ccard2 px-3 py-1.5 text-[13px] font-bold text-cmuted transition-colors active:scale-95 hover:border-cprimary/50 hover:text-cprimary"
            >
              <Pencil size={14} aria-hidden />
              ویرایش
            </button>
          </div>
        ) : (
          <>
            <div className="mb-2 flex items-center justify-between">
              <span className="text-[14.5px] font-bold">مشخصات جلسه</span>
              <span className="text-[11.5px] font-bold text-cmuted">یک‌بار برای همهٔ مصوبات</span>
            </div>

            <label htmlFor="m-session-title" className="mb-1.5 block text-[13px] font-bold text-csoft">
              عنوان جلسه <span className="text-cdanger" aria-hidden>*</span>
            </label>
            {councilTitles.length > 0 && (
              <div className="mb-2 flex flex-wrap gap-2" role="group" aria-label="عناوین جلسات پرتکرار">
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
                      "max-w-full min-h-[36px] truncate rounded-full border px-3.5 py-1.5 text-[13px] font-bold transition-all active:scale-95 " +
                      (sessionTitle === t
                        ? "border-cprimary bg-cprimary-soft text-cprimary"
                        : "border-cborder bg-ccard2 text-csoft")
                    }
                  >
                    {sessionTitle === t ? "✓ " : ""}
                    {t}
                  </button>
                ))}
              </div>
            )}
            <input
              id="m-session-title"
              value={sessionTitle}
              onChange={(e) => {
                setSessionTitle(e.target.value);
                clearError("sessionTitle");
              }}
              onBlur={() => {
                if (sessionTitle.trim().length < 2) setError("sessionTitle", "عنوان جلسه را وارد کنید");
                else if (sessionDateKey) setSessionLocked(true);
              }}
              aria-invalid={Boolean(errors.sessionTitle)}
              placeholder="مثال: شورای مدیران"
              className={mobileInputCls(errors.sessionTitle)}
            />
            {errors.sessionTitle && (
              <p role="alert" className="mt-1.5 text-[11.5px] font-bold text-cdanger">
                {errors.sessionTitle}
              </p>
            )}

            <div className="mt-3">
              <span className="mb-1.5 block text-[13px] font-bold text-csoft">تاریخ برگزاری جلسه</span>
              <button
                type="button"
                onClick={() => setPickSessionDate(true)}
                aria-haspopup="dialog"
                className="flex w-full items-center justify-between rounded-xl border border-cborder bg-ccard2 px-3.5 py-3 text-[15px] font-semibold transition-colors focus:border-cprimary/60"
              >
                <CalendarDays size={16} className="text-cprimary" aria-hidden />
                <span className="num truncate font-bold">{fmtJFull(sessionDateKey)}</span>
              </button>
              <p className="mt-1.5 text-[11.5px] text-cmuted">
                روز برگزاری جلسه است و به‌عنوان تاریخ سندِ همهٔ مصوبات این جلسه ثبت می‌شود.
              </p>
              {sessionValid && (
                <button
                  type="button"
                  onClick={() => {
                    setSessionLocked(true);
                    setExpandedId((cur) => cur ?? resolutions[0]?.id ?? null);
                  }}
                  className="mt-3 flex min-h-[42px] w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-cprimary text-[13.5px] font-extrabold text-white transition-all active:scale-[0.98] hover:opacity-90"
                >
                  <ChevronDown size={15} aria-hidden />
                  ثبت جلسه و ادامه به مصوبات
                </button>
              )}
            </div>
          </>
        )}
      </section>

      {/* ۲) مصوبات جلسه — ردیف‌های جمع‌شونده */}
      <section className="space-y-2" aria-live="polite">
        <div className="flex items-center justify-between px-1">
          <span className="text-[14.5px] font-bold">
            مصوبات جلسه
            <span className="num mr-1.5 text-[12.5px] text-cmuted">
              ({toFa(resolutions.length)} مورد — {toFa(completeCount)} کامل
              {incompleteCount > 0 ? `، ${toFa(incompleteCount)} ناقص` : ""})
            </span>
          </span>
        </div>

        {resolutions.map((r, i) => {
          const open = expandedId === r.id;
          const done = isComplete(r);
          const hasServerError = `${r.id}:server` in errors;
          return open ? (
            <article
              key={r.id}
              className={"glass-card px-4 py-3.5 " + (hasServerError ? "border border-cdanger/60" : "border border-cprimary/50")}
            >
              <div className="mb-2.5 flex items-center justify-between">
                <span className="num text-[14px] font-extrabold text-cprimary">
                  مصوبهٔ {toFa(i + 1)}
                </span>
                <div className="flex items-center gap-1.5">
                  {resolutions.length > 1 && (
                    <button
                      type="button"
                      onClick={() => removeRes(r.id)}
                      aria-label={`حذف مصوبهٔ ${toFa(i + 1)}`}
                      className="flex h-10 w-10 items-center justify-center rounded-xl border border-cborder bg-ccard2 text-cmuted transition-colors active:scale-95 hover:border-cdanger/50 hover:text-cdanger"
                    >
                      <Trash2 size={15} aria-hidden />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setExpandedId(null)}
                    aria-label={`بستن ویرایشگر مصوبهٔ ${toFa(i + 1)}`}
                    className="flex h-10 w-10 items-center justify-center rounded-xl border border-cborder bg-ccard2 text-cmuted transition-colors active:scale-95 hover:border-cprimary/50 hover:text-cprimary"
                  >
                    <ChevronDown size={16} aria-hidden />
                  </button>
                </div>
              </div>

              <label htmlFor={`m-res-${r.id}-subject`} className="mb-1.5 block text-[13px] font-bold text-csoft">
                موضوع مصوبه <span className="text-cdanger" aria-hidden>*</span>
              </label>
              <input
                id={`m-res-${r.id}-subject`}
                value={r.subject}
                onChange={(e) => {
                  patchRes(r.id, { subject: e.target.value });
                  clearError(`${r.id}:subject`);
                }}
                onBlur={() => blurValidate(r.id, "subject")}
                aria-invalid={Boolean(errors[`${r.id}:subject`])}
                placeholder="مثال: سامانه‌سازی فرآیند درخواست‌های پژوهشی"
                className={mobileInputCls(errors[`${r.id}:subject`])}
              />
              {errors[`${r.id}:subject`] && (
                <p role="alert" className="mt-1.5 text-[11.5px] font-bold text-cdanger">
                  {errors[`${r.id}:subject`]}
                </p>
              )}

              <div className="mt-3">
                <label htmlFor={`m-res-${r.id}-text`} className="mb-1.5 block text-[13px] font-bold text-csoft">
                  متن مصوبه <span className="text-cdanger" aria-hidden>*</span>
                </label>
                <textarea
                  id={`m-res-${r.id}-text`}
                  value={r.text}
                  onChange={(e) => {
                    patchRes(r.id, { text: e.target.value });
                    clearError(`${r.id}:text`);
                  }}
                  onBlur={() => blurValidate(r.id, "text")}
                  aria-invalid={Boolean(errors[`${r.id}:text`])}
                  rows={3}
                  placeholder="شرح اقدام مورد انتظار از مجری — همان متن مصوبه ثبت می‌شود"
                  className={"slim-scroll min-h-[84px] " + mobileInputCls(errors[`${r.id}:text`])}
                />
                {errors[`${r.id}:text`] && (
                  <p role="alert" className="mt-1.5 text-[11.5px] font-bold text-cdanger">
                    {errors[`${r.id}:text`]}
                  </p>
                )}
              </div>

              <div className="mt-3">
                <span className="mb-1.5 block text-[13px] font-bold text-csoft">مهلت اقدام</span>
                <div className="mb-2 flex flex-wrap gap-2">
                  {QUICK_DEADLINE_LABELS.map((label) => {
                    const on = r.quick === label;
                    return (
                      <button
                        key={label}
                        type="button"
                        aria-pressed={on}
                        onClick={() => applyQuick(r.id, label)}
                        className={
                          "min-h-[36px] rounded-full border px-3.5 py-1.5 text-[13px] font-bold transition-all active:scale-95 " +
                          (on
                            ? "border-cprimary bg-cprimary-soft text-cprimary"
                            : "border-cborder bg-ccard2 text-csoft")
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
                  aria-haspopup="dialog"
                  className="flex w-full items-center justify-between rounded-xl border border-cborder bg-ccard2 px-3.5 py-3 text-[15px] font-semibold transition-colors focus:border-cprimary/60"
                >
                  <CalendarDays size={16} className="text-cprimary" aria-hidden />
                  <span className="num truncate font-bold">{fmtJFull(r.deadlineDate)}</span>
                </button>
                <p className="mt-1.5 text-[11.5px] text-cmuted">
                  فقط تاریخ — نسبت به روز جلسه محاسبه می‌شود؛ ساعت مهلت لازم نیست.
                </p>
              </div>

              <div className="mt-3">
                <div className="mb-2 flex items-center justify-between">
                  <span className="flex items-center gap-2 text-[13px] font-bold text-csoft">
                    <UserCheck size={14} className="text-cprimary" aria-hidden />
                    مجری و رونوشت <span className="text-cdanger" aria-hidden>*</span>
                  </span>
                  <span className="num text-[11.5px] font-bold text-cmuted">
                    مجری: {toFa(r.executors.length)} · رونوشت: {toFa(r.cc.length)}
                  </span>
                </div>
                {candidates.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-cborder px-3 py-2.5 text-center text-[12.5px] font-bold text-cmuted">
                    مدیرکل فعالی ثبت نشده است
                  </p>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {candidates.map((c) => {
                      const state = roleStateOf(r.id, c.id);
                      const cls =
                        state === "exec"
                          ? "border-cprimary bg-cprimary text-white"
                          : state === "cc"
                            ? "border-cprimary/40 bg-cprimary-soft text-cprimary"
                            : "border-cborder bg-ccard2 text-csoft";
                      return (
                        <button
                          key={c.id}
                          type="button"
                          aria-pressed={state !== "none"}
                          onClick={() => cycleRole(r.id, c.id)}
                          className={"flex min-h-[42px] items-center gap-2 rounded-full border px-2.5 py-1.5 text-[12.5px] font-bold transition-all active:scale-95 " + cls}
                        >
                          <Avatar name={c.avatarName} src={c.photo ?? undefined} color={c.color} size={26} />
                          {state === "exec" ? "مجری: " : state === "cc" ? "رونوشت: " : ""}
                          {c.label}
                        </button>
                      );
                    })}
                  </div>
                )}
                {errors[`${r.id}:executors`] && (
                  <p role="alert" className="mt-1.5 text-[11.5px] font-bold text-cdanger">
                    {errors[`${r.id}:executors`]}
                  </p>
                )}
              </div>

              {errors[`${r.id}:server`] && (
                <p role="alert" className="mt-2 text-[11.5px] font-bold text-cdanger">
                  {errors[`${r.id}:server`]}
                </p>
              )}
            </article>
          ) : (
            <button
              key={r.id}
              type="button"
              onClick={() => setExpandedId(r.id)}
              aria-expanded={false}
              aria-label={`ویرایش مصوبهٔ ${toFa(i + 1)}: ${r.subject.trim() || "بدون موضوع"}`}
              className={
                "grid w-full cursor-pointer grid-cols-[auto_auto_minmax(0,1fr)_auto] items-center gap-2 rounded-xl border bg-ccard px-3 py-2.5 text-right transition-colors " +
                (hasServerError
                  ? "border-cdanger/50"
                  : done
                    ? "border-cborder"
                    : "border-cwarn/40")
              }
            >
              <span
                aria-hidden
                className={
                  "flex h-7 w-7 shrink-0 items-center justify-center rounded-full " +
                  (hasServerError
                    ? "bg-cdanger/10 text-cdanger"
                    : done
                      ? "bg-csuccess/10 text-csuccess"
                      : "bg-cwarn/10 text-cwarn")
                }
              >
                {done && !hasServerError ? <Check size={14} /> : <CircleAlert size={14} />}
              </span>
              <span className="num shrink-0 text-[13px] font-extrabold text-cmuted">{toFa(i + 1)}.</span>
              <span className="min-w-0 truncate text-[14px] font-bold text-csoft">
                {r.subject.trim() || <span className="font-normal text-cmuted">موضوع وارد نشده</span>}
              </span>
              <span className="num shrink-0 rounded-full bg-cprimary-soft px-2 py-0.5 text-[11px] font-bold text-cprimary">
                {fmtJDate(r.deadlineDate)}
              </span>
            </button>
          );
        })}

        {!editing && <button
          type="button"
          onClick={addRes}
          className="flex min-h-[48px] w-full cursor-pointer items-center justify-center gap-1.5 rounded-2xl border border-dashed border-cborder bg-ccard2 text-[14px] font-extrabold text-cmuted transition-colors active:scale-[0.98] hover:border-cprimary/50 hover:text-cprimary"
        >
          <Plus size={16} aria-hidden />
          افزودن مصوبهٔ بعدی
        </button>}

        <p className="px-1 text-center text-[11.5px] leading-4 text-cmuted">
          عنوان جلسه، تاریخ و زمینهٔ سند برای همهٔ مصوبات یکسان ثبت می‌شود — فقط محتوای هر مصوبه متفاوت است.
        </p>
      </section>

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
