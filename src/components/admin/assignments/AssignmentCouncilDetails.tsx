"use client";

// مصوبه — جزئیات اختیاری (متن مصوبه + ویرایشگر مراحل اجرا) جمع‌شده تا فرم اصلی
// کوتاه بماند؛ جدا شده از CreateAssignmentDialog به‌صورت مکانیکی (فقط جابجایی کد).
// state در CreateAssignmentDialog می‌ماند و setterها با همان نام محلی قبلی پاس می‌شوند.

import { type Dispatch, type SetStateAction } from "react";
import { Plus, Trash2 } from "lucide-react";
import type { CouncilStep } from "@/lib/types";
import { AdminTextarea, inputClass } from "../ui";
import { labelCls } from "./create/form-classes";

export function AssignmentCouncilDetails({
  councilText,
  setCouncilText,
  councilSteps,
  setCouncilSteps,
  stepDraft,
  setStepDraft,
}: {
  councilText: string;
  setCouncilText: Dispatch<SetStateAction<string>>;
  councilSteps: CouncilStep[];
  setCouncilSteps: Dispatch<SetStateAction<CouncilStep[]>>;
  stepDraft: string;
  setStepDraft: Dispatch<SetStateAction<string>>;
}) {
  return (
    <details className="group rounded-2xl border border-cborder bg-ccard px-3.5 py-3 open:bg-ccard2/40">
      <summary className="flex cursor-pointer list-none items-center justify-between text-[13px] font-extrabold text-csoft [&::-webkit-details-marker]:hidden">
        جزئیات مصوبه (اختیاری)
        <span
          className="text-cmuted transition-transform group-open:rotate-180"
          aria-hidden
        >
          ▾
        </span>
      </summary>
      <div className="mt-3 space-y-3 border-t border-cborder/60 pt-3">
        <div>
          <label htmlFor="f-council-text" className={labelCls}>
            متن مصوبه (اختیاری)
          </label>
          <AdminTextarea
            id="f-council-text"
            value={councilText}
            onChange={(e) => setCouncilText(e.target.value)}
            rows={3}
            placeholder="متن کامل مصوبه — بعداً هم از جزئیات تکلیف قابل ثبت است"
          />
        </div>
        {/* ویرایشگر مراحل اجرای مصوبه — داخل «جزئیات مصوبه» */}
        <div>
          <span className={labelCls}>مراحل اجرا (اختیاری)</span>
          {councilSteps.length > 0 && (
            <ul className="mb-2 space-y-1">
              {councilSteps.map((s) => (
                <li
                  key={s.id}
                  className="flex items-center gap-2 rounded-xl border border-cborder bg-ccard2 px-2.5 py-1.5"
                >
                  <button
                    type="button"
                    onClick={() => setCouncilSteps((list) => list.map((x) => (x.id === s.id ? { ...x, done: !x.done } : x)))}
                    aria-pressed={s.done}
                    aria-label={`${s.done ? "لغو انجام" : "انجام شد"}: ${s.title}`}
                    className={
                      "flex h-5 w-5 shrink-0 cursor-pointer items-center justify-center rounded-md border text-[12px] font-bold " +
                      (s.done ? "border-csuccess bg-csuccess/15 text-csuccess" : "border-cborder text-cmuted")
                    }
                  >
                    {s.done ? "✓" : ""}
                  </button>
                  <span className={"min-w-0 flex-1 truncate text-[12.5px] " + (s.done ? "text-cmuted line-through" : "text-ctext")}>
                    {s.title}
                  </span>
                  <button
                    type="button"
                    onClick={() => setCouncilSteps((list) => list.filter((x) => x.id !== s.id))}
                    aria-label={`حذف مرحله ${s.title}`}
                    className="shrink-0 cursor-pointer text-cdanger"
                  >
                    <Trash2 size={14} aria-hidden />
                  </button>
                </li>
              ))}
            </ul>
          )}
          <div className="flex gap-2">
            <input
              value={stepDraft}
              onChange={(e) => setStepDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  const t = stepDraft.trim();
                  if (!t) return;
                  setCouncilSteps((list) => [...list, { id: `st-${Date.now()}`, title: t, done: false }]);
                  setStepDraft("");
                }
              }}
              placeholder="عنوان مرحلهٔ جدید"
              aria-label="عنوان مرحلهٔ جدید"
              className={inputClass}
            />
            <button
              type="button"
              onClick={() => {
                const t = stepDraft.trim();
                if (!t) return;
                setCouncilSteps((list) => [...list, { id: `st-${Date.now()}`, title: t, done: false }]);
                setStepDraft("");
              }}
              className="flex shrink-0 cursor-pointer items-center gap-1 rounded-xl border border-cborder bg-ccard2 px-3 text-[12.5px] font-bold text-csoft transition-colors hover:border-cprimary/40"
              aria-label="افزودن مرحله"
            >
              <Plus size={14} aria-hidden />
              افزودن
            </button>
          </div>
          <p className="mt-1.5 text-[12px] leading-5 text-cmuted">
            درصد پیشرفت از نسبت مراحل انجام‌شده محاسبه می‌شود.
          </p>
        </div>
      </div>
    </details>
  );
}
