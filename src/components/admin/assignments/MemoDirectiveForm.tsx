"use client";

// فرم «ثبت ابلاغیه» اداره‌کل‌محور — بازطراحی هم‌ساختار با فرم «ثبت مصوبات شورا»
// (همان زبان طراحی Data-Dense و توکن‌های c*):
//  - «اداره کل» نخستین فیلد الزامی است؛ «دفتر» هم در همین انتخاب‌گر موجود است —
//    ابلاغیه می‌تواند به اداره کل یا دفتر ابلاغ شود
//  - مشخصات مشترک ابلاغیه فقط دو فیلد است: اداره کل/دفتر + تاریخ ابلاغ (شمسی، بدون ساعت)
//  - بندهای ابلاغیه پویا هستند و هر بند فقط سه فیلد الزامی دارد:
//    «موضوع ابلاغیه»، «شرح اقدام مورد انتظار»، «مهلت اقدام» (شمسی بدون ساعت)
//  - هر بند به‌صورت یک تکلیف مستقل با شناسهٔ جدا ثبت می‌شود (شمارهٔ بند: ۱، ۲، …)
//  - ردیف‌های جمع‌شونده (accordion) — فقط بندِ در حال ویرایش باز است؛ مشخصات مشترک
//    پس از تکمیل به «نوار فشرده» جمع می‌شود؛ اعتبارسنجی درون‌خطی onBlur + خلاصهٔ خطای
//    فوکوس‌پذیر؛ ثبت نهایی یک‌باره و اتمیک (/api/assignments/memo-directive)

import { forwardRef, useImperativeHandle, useRef, useState } from "react";
import { CalendarDays, Check, ChevronDown, CircleAlert, FileText, ListOrdered, Megaphone, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { createMemoDirectives, updateAssignment } from "@/lib/admin-api/assignments";
import { errorMessage } from "@/lib/api";
import { dateToKey, fmtJDate, fmtJFull } from "@/lib/jalali";
import { toFa } from "@/lib/format";
import type { ServerUser } from "@/lib/endpoints";
import type { Assignment } from "@/lib/types";
import { AdminInput, AdminTextarea } from "../ui";
import { buildCandidates } from "./create/candidates";
import { QUICK_DEADLINE_LABELS, quickDeadlineKey } from "./create/doc-types";
import { dateButtonClass, labelCls, errCls } from "./create/form-classes";
import { AssignmentErrorSummary } from "./AssignmentErrorSummary";
import { JalaliDatePicker } from "@/components/app/Pickers";

/** دسترسی فوتر دیالوگ به ثبت فرم — دکمهٔ «ثبت ابلاغیه» در نوار ثابت دیالوگ است */
export interface MemoDirectiveHandle {
  submit: () => void;
}

/** پیش‌نویس یک بند ابلاغیه در فرم — هر بند یک تکلیف مستقل می‌شود */
interface ClauseDraft {
  id: string;
  /** موضوع ابلاغیه */
  subject: string;
  /** شرح اقدام مورد انتظار */
  expectedAction: string;
  /** مهلت اقدام — dateKey شمسی */
  deadlineDateKey: string;
  /** گزینهٔ سریع فعال — با تغییر تاریخ ابلاغ دوباره اعمال می‌شود */
  quick: string | null;
}

const newClause = (publishDateKey: string): ClauseDraft => ({
  id: `cl${Math.random().toString(36).slice(2, 9)}`,
  subject: "",
  expectedAction: "",
  deadlineDateKey: quickDeadlineKey("۱ هفته", publishDateKey),
  quick: "۱ هفته",
});

/** کامل بودن بند — هر سه فیلد الزامی پر شده باشد */
const isComplete = (c: ClauseDraft): boolean =>
  c.subject.trim().length >= 2 && c.expectedAction.trim().length >= 2 && Boolean(c.deadlineDateKey);

export const MemoDirectiveForm = forwardRef<
  MemoDirectiveHandle,
  {
    users: ServerUser[];
    editing?: Assignment;
    onDone: () => void;
    /** وضعیت busy برای دکمهٔ ثبت در فوتر دیالوگ */
    onBusyChange?: (busy: boolean) => void;
  }
>(function MemoDirectiveForm({ users, editing, onDone, onBusyChange }, ref) {
  const todayKey = dateToKey(new Date());
  // نامندگان «اداره کل / دفتر» — مدیرکل‌های فعال + دفتر (+ حفاظت گزینهٔ زمان ثبت در ویرایش)
  const owners = buildCandidates(users, editing);
  const editingOwnerId = editing ? (editing.mainDgIds?.[0] ?? editing.mainDgId) : undefined;

  const [ownerId, setOwnerId] = useState(editingOwnerId ?? "");
  const [publishDateKey, setPublishDateKey] = useState(
    editing?.circular?.publishDateKey ?? editing?.regDateKey ?? todayKey,
  );
  // در ویرایش فقط همان بند/تکلیف در حال ویرایش در فرم است (مثل ویرایش مصوبهٔ جلسه)
  const [clauses, setClauses] = useState<ClauseDraft[]>(
    editing
      ? [
          {
            id: editing.id,
            subject: editing.title ?? "",
            expectedAction: editing.expectedAction ?? "",
            deadlineDateKey: editing.deadlineDateKey ?? quickDeadlineKey("۱ هفته", todayKey),
            quick: null,
          },
        ]
      : [newClause(todayKey)],
  );
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pickPublishDate, setPickPublishDate] = useState(false);
  /** بندی که دیت‌پیکر مهلتش باز است — یک نمونهٔ دیت‌پیکر برای همهٔ بندها */
  const [pickDeadlineClauseId, setPickDeadlineClauseId] = useState<string | null>(null);
  /** نوار مشخصات مشترک پس از تکمیل به حالت فشرده می‌رود — ویرایش با دکمهٔ مداد */
  const [headerLocked, setHeaderLocked] = useState(false);
  /** فقط یک بند باز است — بقیه ردیف فشرده (Data-Dense) */
  const [expandedId, setExpandedId] = useState<string | null>(clauses[0]?.id ?? null);
  const errorSummaryRef = useRef<HTMLDivElement>(null);

  const clearError = (key: string) =>
    setErrors((prev) => {
      if (!(key in prev)) return prev;
      const { [key]: _drop, ...rest } = prev;
      return rest;
    });

  const setError = (key: string, msg: string) => setErrors((prev) => ({ ...prev, [key]: msg }));

  const patchClause = (id: string, patch: Partial<ClauseDraft>) =>
    setClauses((list) => list.map((c) => (c.id === id ? { ...c, ...patch } : c)));

  // ---------------- اعتبارسنجی درون‌خطی onBlur ----------------

  const blurValidate = (clauseId: string, field: "subject" | "expectedAction") => {
    const c = clauses.find((x) => x.id === clauseId);
    if (!c) return;
    const key = `${clauseId}:${field}`;
    const msg =
      field === "subject"
        ? "موضوع ابلاغیه را وارد کنید"
        : "شرح اقدام مورد انتظار را وارد کنید";
    if (c[field].trim().length < 2) setError(key, msg);
    else clearError(key);
  };

  const headerValid = Boolean(ownerId) && Boolean(publishDateKey);

  // ---------------- بندها: افزودن/حذف ----------------

  const addClause = () => {
    const clause = newClause(publishDateKey);
    setClauses((list) => [...list, clause]);
    setExpandedId(clause.id);
    clearError("clauses");
  };

  const removeClause = (id: string) => {
    setClauses((list) => (list.length > 1 ? list.filter((c) => c.id !== id) : list));
    setExpandedId((cur) => (cur === id ? null : cur));
    setErrors((prev) => {
      const rest = { ...prev };
      for (const k of Object.keys(rest)) if (k.startsWith(`${id}:`)) delete rest[k];
      return rest;
    });
  };

  /** گزینهٔ سریع مهلت یک بند — نسبت به تاریخ ابلاغ */
  const applyQuick = (clauseId: string, label: string) => {
    const c = clauses.find((x) => x.id === clauseId);
    if (!c) return;
    if (c.quick === label) {
      patchClause(clauseId, { quick: null });
      return;
    }
    patchClause(clauseId, { quick: label, deadlineDateKey: quickDeadlineKey(label, publishDateKey) });
    clearError(`${clauseId}:deadline`);
  };

  /** تغییر تاریخ ابلاغ — گزینه‌های سریعِ فعال همهٔ بندها دوباره اعمال می‌شوند */
  const changePublishDate = (k: string) => {
    setPublishDateKey(k);
    setClauses((list) =>
      list.map((c) => (c.quick ? { ...c, deadlineDateKey: quickDeadlineKey(c.quick, k) } : c)),
    );
    setPickPublishDate(false);
    if (ownerId) setHeaderLocked(true);
  };

  // ---------------- ثبت نهایی ----------------

  const submit = async () => {
    const next: Record<string, string> = {};
    if (!ownerId) next.ownerId = "اداره کل یا دفتر را انتخاب کنید";
    if (!publishDateKey) next.publishDateKey = "تاریخ ابلاغ را انتخاب کنید";
    const filled = clauses.filter((c) => isComplete(c));
    if (filled.length === 0) next.clauses = "حداقل یک بند کامل (موضوع، شرح اقدام و مهلت) وارد کنید";
    clauses.forEach((c, i) => {
      if (!c.subject.trim()) next[`${c.id}:subject`] = `موضوع بند ${toFa(i + 1)} را وارد کنید`;
      else if (c.subject.trim().length < 2) next[`${c.id}:subject`] = `موضوع بند ${toFa(i + 1)} کوتاه است`;
      if (!c.expectedAction.trim()) next[`${c.id}:action`] = `شرح اقدام بند ${toFa(i + 1)} را وارد کنید`;
      else if (c.expectedAction.trim().length < 2) next[`${c.id}:action`] = `شرح اقدام بند ${toFa(i + 1)} کوتاه است`;
      if (!c.deadlineDateKey) next[`${c.id}:deadline`] = `مهلت اقدام بند ${toFa(i + 1)} را انتخاب کنید`;
    });
    setErrors(next);
    if (Object.keys(next).length > 0) {
      // نخستین بند ناقص باز می‌شود تا کاربر مستقیم روی مورد برسد
      const firstBad = clauses.find((c) => Object.keys(next).some((k) => k.startsWith(`${c.id}:`)));
      if (firstBad) setExpandedId(firstBad.id);
      setHeaderLocked(false);
      requestAnimationFrame(() => errorSummaryRef.current?.focus());
      return;
    }

    onBusyChange?.(true);
    try {
      if (editing) {
        // ویرایش همان بند/تکلیف — مسیر استاندارد PATCH (بدون circular تا رسید گیرندگان بازنشانه نشود)
        const clause = filled[0] ?? clauses[0];
        await updateAssignment(editing.id, {
          title: clause.subject.trim(),
          regDate: publishDateKey,
          mainDgIds: [ownerId],
          cc: editing.ccDgIds ?? [],
          deadlineDate: clause.deadlineDateKey,
          expectedAction: clause.expectedAction.trim(),
          ...(editing.followUpDateKey === editing.deadlineDateKey
            ? { followUpDate: clause.deadlineDateKey }
            : {}),
        });
        toast.success("ابلاغیه ویرایش شد", { description: clause.subject.trim() });
        onDone();
        return;
      }
      const result = await createMemoDirectives({
        directives: [
          {
            ownerId,
            publishDateKey,
            clauses: filled.map((c) => ({
              subject: c.subject.trim(),
              expectedAction: c.expectedAction.trim(),
              deadlineDateKey: c.deadlineDateKey,
            })),
          },
        ],
      });
      if (!result.ok) {
        const rowErrors: Record<string, string> = {};
        for (const e of result.errors ?? []) rowErrors.server = e.errors.join(" · ");
        setErrors(rowErrors);
        toast.error(result.message ?? "ثبت ابلاغیه کامل نشد");
        requestAnimationFrame(() => errorSummaryRef.current?.focus());
        return;
      }
      toast.success("ابلاغیه ثبت و ابلاغ شد", {
        description: `${filled.length} بند — ${owners.find((o) => o.id === ownerId)?.label ?? ""}`,
      });
      onDone();
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      onBusyChange?.(false);
    }
  };

  useImperativeHandle(ref, () => ({ submit: () => void submit() }));

  const completeCount = clauses.filter(isComplete).length;
  const incompleteCount = clauses.length - completeCount;
  const ownerLabel = owners.find((o) => o.id === ownerId)?.label ?? "";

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
        {/* ستون اصلی — مشخصات مشترک ابلاغیه + بندها */}
        <div className="min-w-0 space-y-5">
          {/* ۱) نوار مشخصات مشترک — پس از تکمیل فشرده می‌شود (افشای تدریجی) */}
          <section className="overflow-hidden rounded-2xl border border-cprimary/20 bg-cprimary-soft/40 p-4 sm:p-5">
            {headerLocked ? (
              /* حالت فشرده — خلاصهٔ ابلاغیه در یک ردیف */
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex min-w-0 flex-wrap items-center gap-2">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-cprimary-soft text-cprimary">
                    <Check size={15} aria-hidden />
                  </span>
                  <span className="text-[14px] font-extrabold text-csoft">ابلاغیه</span>
                  <RowBadge tone="primary">{ownerLabel}</RowBadge>
                  <RowBadge>{fmtJDate(publishDateKey)}</RowBadge>
                </div>
                <button
                  type="button"
                  onClick={() => setHeaderLocked(false)}
                  aria-label="ویرایش مشخصات ابلاغیه"
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-cborder bg-ccard2 px-2.5 py-1.5 text-[12.5px] font-bold text-cmuted transition-colors duration-200 hover:border-cprimary/50 hover:text-cprimary motion-reduce:transition-none"
                >
                  <Pencil size={13} aria-hidden />
                  ویرایش
                </button>
              </div>
            ) : (
              <>
                <div className="mb-5 flex items-start gap-3 border-b border-cborder pb-4">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-cprimary-soft text-cprimary"><Megaphone size={21} aria-hidden /></span>
                  <div className="min-w-0">
                    <h3 className="text-base font-extrabold text-ctext">مشخصات ابلاغیه</h3>
                    <p className="mt-1 text-[13px] leading-6 text-cmuted">این مشخصات برای همهٔ بندهای ابلاغیه یکسان است؛ موضوع، شرح اقدام و مهلت هر بند در بخش بعدی ثبت می‌شود.</p>
                  </div>
                </div>

                {/* اداره کل / دفتر — نخستین فیلد الزامی فرم */}
                <label className={labelCls} htmlFor="f-directive-owner">
                  اداره کل <span className="text-cdanger" aria-hidden>*</span>
                </label>
                {owners.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-cborder px-3 py-2.5 text-center text-[12.5px] font-bold text-cmuted">
                    مدیرکل فعالی ثبت نشده است — از بخش کاربران اضافه کنید
                  </p>
                ) : (
                  <div className="flex flex-wrap gap-1.5" role="group" aria-label="انتخاب اداره کل یا دفتر">
                    {owners.map((o) => {
                      const on = ownerId === o.id;
                      return (
                        <button
                          key={o.id}
                          type="button"
                          aria-pressed={on}
                          onClick={() => {
                            setOwnerId(on ? "" : o.id);
                            clearError("ownerId");
                          }}
                          className={
                            "min-h-11 max-w-full cursor-pointer truncate rounded-full border px-3.5 py-2 text-[12.5px] font-bold transition-colors duration-200 motion-reduce:transition-none " +
                            (on
                              ? "border-cprimary bg-cprimary text-white"
                              : "border-cborder bg-ccard2 text-csoft hover:border-cprimary/40 hover:text-cprimary")
                          }
                        >
                          {on ? "✓ " : ""}
                          {o.label}
                        </button>
                      );
                    })}
                  </div>
                )}
                {errors.ownerId && (
                  <p role="alert" className={errCls}>
                    {errors.ownerId}
                  </p>
                )}

                <div className="mt-4">
                  <span className={labelCls}>تاریخ ابلاغ <span className="text-cdanger" aria-hidden>*</span></span>
                  <button type="button" onClick={() => setPickPublishDate(true)} className={dateButtonClass} aria-haspopup="dialog">
                    <span className="text-cmuted">
                      <CalendarDays size={14} className="text-cprimary" aria-hidden />
                    </span>
                    <span className="num truncate font-bold">{fmtJFull(publishDateKey)}</span>
                  </button>
                  <span className="mt-1 block text-[12px] text-cmuted">
                    فقط تاریخ شمسی — بدون ساعت.
                  </span>
                  {errors.publishDateKey && (
                    <p role="alert" className={errCls}>{errors.publishDateKey}</p>
                  )}
                </div>

                {headerValid && !editing && (
                  <button
                    type="button"
                    onClick={() => {
                      setHeaderLocked(true);
                      setExpandedId((cur) => cur ?? clauses[0]?.id ?? null);
                    }}
                    className="mt-4 inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-xl bg-cprimary px-4 text-[13px] font-extrabold text-white transition-colors duration-200 hover:opacity-90 motion-reduce:transition-none"
                  >
                    <ChevronDown size={14} aria-hidden />
                    ثبت مشخصات و ادامه به بندها
                  </button>
                )}
              </>
            )}
          </section>

          {/* ۲) بندهای ابلاغیه — ردیف‌های جمع‌شونده (Data-Dense) */}
          <section className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3 px-1">
              <div className="flex items-center gap-3">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-cprimary-soft text-cprimary"><ListOrdered size={21} aria-hidden /></span>
                <div>
                  <h3 className="text-base font-extrabold text-ctext">بندهای ابلاغیه</h3>
                  <p className="num mt-1 text-[12px] text-cmuted">{toFa(clauses.length)} بند · {toFa(completeCount)} آمادهٔ ثبت</p>
                </div>
              </div>
              {!editing && (
                <button
                  type="button"
                  onClick={addClause}
                  className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border border-cprimary/40 bg-cprimary-soft px-4 text-[13px] font-bold text-cprimary transition-colors duration-200 hover:border-cprimary motion-reduce:transition-none"
                >
                  <Plus size={13} aria-hidden />
                  بند جدید
                </button>
              )}
            </div>

            {clauses.map((c, i) => {
              const open = expandedId === c.id;
              const done = isComplete(c);
              return open ? (
                /* ---------- بند باز (ویرایشگر) — فقط موضوع، شرح اقدام، مهلت ---------- */
                <article
                  key={c.id}
                  className="overflow-hidden rounded-2xl border border-cborder bg-ccard p-4 sm:p-5"
                >
                  <div className="mb-4 flex items-center justify-between gap-3 border-b border-cborder pb-4">
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="num flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-cprimary-soft text-sm font-extrabold text-cprimary">{toFa(i + 1)}</span>
                      <div><h4 className="text-[15px] font-extrabold text-ctext">بند ابلاغیه</h4><p className="mt-1 text-[12px] text-cmuted">به‌صورت یک تکلیف مستقل با شناسهٔ جدا ثبت می‌شود</p></div>
                    </div>
                    <div className="flex items-center gap-1">
                      {!editing && clauses.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removeClause(c.id)}
                          aria-label={`حذف بند ${toFa(i + 1)}`}
                          className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-xl border border-cborder bg-ccard2 text-cmuted transition-colors duration-200 hover:border-cdanger/50 hover:text-cdanger motion-reduce:transition-none"
                        >
                          <Trash2 size={14} aria-hidden />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setExpandedId(null)}
                        aria-label={`بستن ویرایشگر بند ${toFa(i + 1)}`}
                        className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-xl border border-cborder bg-ccard2 text-cmuted transition-colors duration-200 hover:border-cprimary/50 hover:text-cprimary motion-reduce:transition-none"
                      >
                        <ChevronDown size={15} aria-hidden />
                      </button>
                    </div>
                  </div>

                  <label htmlFor={`f-clause-subject-${c.id}`} className={labelCls}>
                    موضوع ابلاغیه <span className="text-cdanger" aria-hidden>*</span>
                  </label>
                  <AdminInput
                    id={`f-clause-subject-${c.id}`}
                    value={c.subject}
                    onChange={(e) => {
                      patchClause(c.id, { subject: e.target.value });
                      clearError(`${c.id}:subject`);
                    }}
                    onBlur={() => blurValidate(c.id, "subject")}
                    aria-invalid={Boolean(errors[`${c.id}:subject`])}
                    placeholder="مثال: بازنگری آیین‌نامهٔ ارزیابی عملکرد"
                    className={errors[`${c.id}:subject`] ? "border-cdanger/60" : ""}
                  />
                  {errors[`${c.id}:subject`] && (
                    <p role="alert" className={errCls}>
                      {errors[`${c.id}:subject`]}
                    </p>
                  )}

                  <div className="mt-4">
                    <label htmlFor={`f-clause-action-${c.id}`} className={labelCls}>
                      شرح اقدام مورد انتظار <span className="text-cdanger" aria-hidden>*</span>
                    </label>
                    <AdminTextarea
                      id={`f-clause-action-${c.id}`}
                      value={c.expectedAction}
                      onChange={(e) => {
                        patchClause(c.id, { expectedAction: e.target.value });
                        clearError(`${c.id}:action`);
                      }}
                      onBlur={() => blurValidate(c.id, "expectedAction")}
                      aria-invalid={Boolean(errors[`${c.id}:action`])}
                      placeholder="چه اقدامی از این اداره کل انتظار می‌رود؟"
                      className={errors[`${c.id}:action`] ? "border-cdanger/60" : ""}
                    />
                    {errors[`${c.id}:action`] && (
                      <p role="alert" className={errCls}>
                        {errors[`${c.id}:action`]}
                      </p>
                    )}
                  </div>

                  <div className="mt-4 rounded-xl border border-cwarn/25 bg-cwarn/10 p-4">
                    <span className={labelCls}>مهلت اقدام <span className="text-cdanger" aria-hidden>*</span></span>
                    <div className="mb-2 flex flex-wrap gap-1.5">
                      {QUICK_DEADLINE_LABELS.map((label) => {
                        const on = c.quick === label;
                        return (
                          <button
                            key={label}
                            type="button"
                            aria-pressed={on}
                            onClick={() => applyQuick(c.id, label)}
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
                      onClick={() => setPickDeadlineClauseId(c.id)}
                      className={dateButtonClass}
                      aria-haspopup="dialog"
                    >
                      <span className="text-cmuted">
                        <CalendarDays size={14} className="text-cprimary" aria-hidden />
                      </span>
                      <span className="num truncate font-bold">{fmtJFull(c.deadlineDateKey)}</span>
                    </button>
                    <span className="mt-1 block text-[12px] text-cmuted">
                      فقط تاریخ — نسبت به روز ابلاغ محاسبه می‌شود؛ ساعت مهلت لازم نیست.
                    </span>
                    {errors[`${c.id}:deadline`] && (
                      <p role="alert" className={errCls}>{errors[`${c.id}:deadline`]}</p>
                    )}
                  </div>
                </article>
              ) : (
                /* ---------- ردیف فشرده (جمع‌شده) ---------- */
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setExpandedId(c.id)}
                  aria-expanded={false}
                  aria-label={`ویرایش بند ${toFa(i + 1)}`}
                  className={
                    "grid min-h-[56px] w-full cursor-pointer grid-cols-[auto_auto_minmax(0,1fr)_auto] items-center gap-3 rounded-2xl border bg-ccard px-4 py-3 text-right transition-colors duration-200 motion-reduce:transition-none " +
                    (done
                      ? "border-cborder hover:border-cprimary/50"
                      : "border-cwarn/40 hover:border-cwarn")
                  }
                >
                  <span
                    aria-hidden
                    className={
                      "flex h-6 w-6 shrink-0 items-center justify-center rounded-full " +
                      (done ? "bg-csuccess/10 text-csuccess" : "bg-cwarn/10 text-cwarn")
                    }
                  >
                    {done ? <Check size={13} /> : <CircleAlert size={13} />}
                  </span>
                  <span className="num shrink-0 text-[12.5px] font-extrabold text-cmuted">
                    بند {toFa(i + 1)}.
                  </span>
                  <span className="min-w-0 truncate text-[13.5px] font-bold text-csoft">
                    {c.subject.trim() || <span className="font-normal text-cmuted">موضوع وارد نشده</span>}
                  </span>
                  <span className="num shrink-0 text-[12px] font-bold text-cmuted">{fmtJDate(c.deadlineDateKey)}</span>
                </button>
              );
            })}

            {errors.clauses && (
              <p role="alert" className={errCls}>{errors.clauses}</p>
            )}

            {!editing && (
              <button
                type="button"
                onClick={addClause}
                className="flex min-h-[46px] w-full cursor-pointer items-center justify-center gap-1.5 rounded-2xl border border-dashed border-cborder bg-ccard2 text-[13.5px] font-extrabold text-cmuted transition-colors duration-200 hover:border-cprimary/50 hover:text-cprimary motion-reduce:transition-none"
              >
                <Plus size={16} aria-hidden />
                افزودن بند بعدی
              </button>
            )}
          </section>
        </div>

        {/* ستون وضعیت — فقط دسکتاپ (Data-Dense aside) */}
        <aside className="hidden xl:block">
          <div className="sticky top-0 space-y-3">
            <section className="rounded-2xl border border-cborder bg-ccard p-4">
              <p className="mb-4 flex items-center gap-2 text-[13px] font-extrabold text-ctext"><FileText size={16} className="text-cprimary" aria-hidden /> وضعیت ثبت</p>
              <dl className="space-y-1.5 text-[12px]">
                <div className="flex items-center justify-between">
                  <dt className="text-cmuted">بندهای ابلاغیه</dt>
                  <dd className="num font-extrabold text-csoft">{toFa(clauses.length)}</dd>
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
              <p className="mb-1.5 text-[12.5px] font-extrabold text-csoft">بندها</p>
              <ul className="space-y-1">
                {clauses.map((c, i) => {
                  const done = isComplete(c);
                  return (
                    <li key={c.id}>
                      <button
                        type="button"
                        onClick={() => setExpandedId(c.id)}
                        className="flex w-full cursor-pointer items-center gap-1.5 rounded-lg px-1.5 py-1 text-right transition-colors duration-200 hover:bg-ccard2 motion-reduce:transition-none"
                      >
                        <span
                          aria-hidden
                          className={"h-1.5 w-1.5 shrink-0 rounded-full " + (done ? "bg-csuccess" : "bg-cwarn")}
                        />
                        <span className="num shrink-0 text-[11.5px] font-bold text-cmuted">{toFa(i + 1)}.</span>
                        <span className="min-w-0 truncate text-[12px] font-bold text-csoft">
                          {c.subject.trim() || "بدون موضوع"}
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
        اداره کل و تاریخ ابلاغ برای همهٔ بندها یکسان است؛ هر بند فقط موضوع ابلاغیه، شرح اقدام مورد انتظار و مهلت اقدام خود را دارد و به‌صورت یک تکلیف مستقل با شناسهٔ جدا ثبت می‌شود.
      </p>

      {/* دیت‌پیکرهای شمسی — تاریخ ابلاغ + مهلت بندِ باز */}
      <JalaliDatePicker
        open={pickPublishDate}
        onClose={() => setPickPublishDate(false)}
        value={publishDateKey}
        onChange={changePublishDate}
      />
      <JalaliDatePicker
        open={Boolean(pickDeadlineClauseId)}
        onClose={() => setPickDeadlineClauseId(null)}
        value={clauses.find((c) => c.id === pickDeadlineClauseId)?.deadlineDateKey ?? todayKey}
        onChange={(k) => {
          if (pickDeadlineClauseId) {
            patchClause(pickDeadlineClauseId, { deadlineDateKey: k, quick: null });
            clearError(`${pickDeadlineClauseId}:deadline`);
          }
          setPickDeadlineClauseId(null);
        }}
      />
    </div>
  );
});
