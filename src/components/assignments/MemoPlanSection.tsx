"use client";

// بخش «طرح و مراحل» ابلاغیه — فازبندی طرح در نمای جزئیات
//
// برخی ابلاغیه‌ها نیازمند تدوین/اجرای طرح‌اند؛ هر مدیرکلِ مجری (و دفتر) می‌تواند
// مراحل را بنویسد و وضعیت انجام هر مرحله را ثبت کند. پیشرفت از نسبت مراحل
// انجام‌شده سمت سرور محاسبه می‌شود و در همهٔ فهرست‌ها (حلقهٔ دایره‌ای) یکدست
// دیده می‌شود. ذخیره با POST /api/assignments/:id/plan-steps انجام می‌شود و
// سرور اجازهٔ اقدام (assertCanAct) را دوباره کنترل می‌کند.

import { useEffect, useState } from "react";
import { ListChecks, Plus, Save } from "lucide-react";
import { toast } from "sonner";
import { apiPost, errorMessage } from "@/lib/api";
import { useApp } from "@/lib/store";
import { toFa } from "@/lib/format";
import type { Assignment, CouncilStep } from "@/lib/types";
import { ProgressRing } from "@/components/shared/ProgressRing";

export function MemoPlanSection({ a, canWrite }: { a: Assignment; canWrite: boolean }) {
  const [planTitle, setPlanTitle] = useState(a.circular?.planTitle ?? "");
  const [steps, setSteps] = useState<CouncilStep[]>(a.circular?.steps ?? []);
  const [draft, setDraft] = useState("");
  const [saving, setSaving] = useState(false);

  // هم‌گام با دادهٔ تازه پس از هر refresh استور
  useEffect(() => {
    setPlanTitle(a.circular?.planTitle ?? "");
    setSteps(a.circular?.steps ?? []);
  }, [a.id, a.updatedAt]);

  const doneCount = steps.filter((s) => s.done).length;
  const pct = steps.length ? Math.round((doneCount / steps.length) * 100) : 0;
  const hasPlan = steps.length > 0 || (a.circular?.planTitle ?? "") !== "" || planTitle.trim() !== "";

  const addStep = () => {
    const t = draft.trim();
    if (!t) return;
    setSteps((list) => [...list, { id: `st-${Date.now()}`, title: t, done: false }]);
    setDraft("");
  };

  const save = async () => {
    setSaving(true);
    try {
      await apiPost(`/api/assignments/${a.id}/plan-steps`, { planTitle: planTitle.trim(), steps });
      toast.success("طرح و مراحل ذخیره شد");
      await useApp.getState().refresh({ silent: true });
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setSaving(false);
    }
  };

  // بدون طرح تعریف‌شده، بخش را نشان نمی‌دهیم (فرم به‌صورت اختیاری ثبت می‌کند)
  if (!hasPlan) return null;

  return (
    <section className="glass-card px-4 py-3.5">
      <div className="mb-2.5 flex items-center justify-between gap-2">
        <span className="flex items-center gap-2 text-[14.5px] font-bold">
          <ListChecks size={15} className="text-cprimary" aria-hidden />
          طرح و مراحل (فازبندی)
        </span>
        <ProgressRing value={pct} size={44} stroke={5} />
      </div>

      {canWrite && (
        <input
          value={planTitle}
          onChange={(e) => setPlanTitle(e.target.value)}
          placeholder="عنوان طرح (اختیاری)"
          aria-label="عنوان طرح"
          className="mb-2.5 w-full rounded-xl border border-cborder bg-ccard2 px-3.5 py-2.5 text-[14px] outline-none focus:border-cprimary/60"
        />
      )}
      {!canWrite && planTitle && <p className="mb-2 text-[14px] font-extrabold text-ctext">{planTitle}</p>}

      {steps.length > 0 && (
        <ul className="space-y-1.5">
          {steps.map((s, i) => (
            <li key={s.id} className="flex items-center gap-2 rounded-xl border border-cborder bg-ccard2 px-3 py-2">
              <button
                onClick={() => canWrite && setSteps((list) => list.map((x) => (x.id === s.id ? { ...x, done: !x.done } : x)))}
                disabled={!canWrite}
                aria-pressed={s.done}
                aria-label={`${s.done ? "لغو انجام" : "انجام شد"}: ${s.title}`}
                className={
                  "flex h-6 w-6 shrink-0 items-center justify-center rounded-md border text-[13px] font-bold " +
                  (s.done ? "border-csuccess bg-csuccess/15 text-csuccess" : "border-cborder text-cmuted") +
                  (canWrite ? " transition-colors" : " cursor-default")
                }
              >
                {s.done ? "✓" : ""}
              </button>
              <span className="num shrink-0 text-[12px] font-bold text-cmuted">{toFa(i + 1)}</span>
              <span className={"min-w-0 flex-1 text-[13.5px] leading-5 " + (s.done ? "text-cmuted line-through" : "text-ctext")}>
                {s.title}
              </span>
              {canWrite && (
                <button
                  onClick={() => setSteps((list) => list.filter((x) => x.id !== s.id))}
                  aria-label={`حذف مرحله ${s.title}`}
                  className="shrink-0 text-[12.5px] font-bold text-cdanger"
                >
                  حذف
                </button>
              )}
            </li>
          ))}
        </ul>
      )}

      {canWrite ? (
        <>
          <div className="mt-2.5 flex gap-2">
            <input
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  addStep();
                }
              }}
              placeholder="عنوان مرحلهٔ جدید"
              aria-label="عنوان مرحلهٔ جدید"
              className="min-w-0 flex-1 rounded-xl border border-cborder bg-ccard2 px-3 py-2.5 text-[14px] outline-none focus:border-cprimary/60"
            />
            <button
              onClick={addStep}
              className="flex min-h-[42px] shrink-0 items-center gap-1 rounded-xl border border-cborder bg-ccard2 px-3 py-2 text-[13.5px] font-bold text-csoft"
              aria-label="افزودن مرحله"
            >
              <Plus size={14} aria-hidden />
              افزودن
            </button>
          </div>
          <button
            onClick={() => void save()}
            disabled={saving}
            className="mt-2.5 flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl bg-cprimary text-[13.5px] font-extrabold text-white transition-transform active:scale-95 disabled:opacity-60"
          >
            <Save size={14} aria-hidden />
            {saving ? "در حال ذخیره…" : "ذخیرهٔ طرح و مراحل"}
          </button>
        </>
      ) : (
        <p className="mt-2 text-[11.5px] leading-4 text-cmuted">
          وضعیت مراحل را مجری یا دفتر ثبت می‌کند.
        </p>
      )}

      <p className="mt-2 text-[11px] leading-4 text-cmuted">
        پیشرفت تکلیف از نسبت مراحل انجام‌شده محاسبه می‌شود — می‌توانید ببینید طرح در چه مرحله‌ای است.
      </p>
    </section>
  );
}
