"use client";

// بخش «تنظیم ابلاغیه» فرم ثبت دستور — فقط برای docType=memo
// (جدا شده از NewAssignmentOverlay.tsx — فقط انتقال کد؛ نام props با شناسه‌های محلی اصلی یکسان است)

import type { Dispatch, SetStateAction } from "react";
import { FileText } from "lucide-react";
import { toFa } from "@/lib/format";
import type { Assignment, CouncilStep } from "@/lib/types";

export function MemoSection({
  needsAction,
  setNeedsAction,
  memoPlan,
  setMemoPlan,
  editing,
  memoPlanTitle,
  setMemoPlanTitle,
  memoSteps,
  setMemoSteps,
  memoStepDraft,
  setMemoStepDraft,
}: {
  needsAction: boolean;
  setNeedsAction: Dispatch<SetStateAction<boolean>>;
  memoPlan: boolean;
  setMemoPlan: Dispatch<SetStateAction<boolean>>;
  editing: Assignment | undefined;
  memoPlanTitle: string;
  setMemoPlanTitle: Dispatch<SetStateAction<string>>;
  memoSteps: CouncilStep[];
  setMemoSteps: Dispatch<SetStateAction<CouncilStep[]>>;
  memoStepDraft: string;
  setMemoStepDraft: Dispatch<SetStateAction<string>>;
}) {
  return (
    <section className="glass-card px-4 py-3.5">
      <div className="mb-2 flex items-center gap-2 text-[14.5px] font-bold">
        <FileText size={15} className="text-cprimary" aria-hidden />
        مشخصات ابلاغیه
      </div>
      <button
        onClick={() => setNeedsAction((v) => !v)}
        aria-pressed={needsAction}
        className={
          "flex w-full items-start justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-right text-[14px] font-bold transition-colors " +
          (needsAction ? "border-cprimary bg-cprimary-soft text-cprimary" : "border-cborder bg-ccard2 text-csoft")
        }
      >
        <span>نیازمند اقدام</span>
        <span className="text-[12.5px] font-medium leading-5">
          {needsAction
            ? "بله — تأخیر بر اساس مهلت اقدام سنجیده می‌شود"
            : "خیر — ابلاغیهٔ اطلاع‌رسانی؛ هرگز تأخیردار محسوب نمی‌شود"}
        </span>
      </button>
      <p className="mt-1.5 text-[11.5px] leading-4 text-cmuted">
        مخاطبان این ابلاغیه همان «ادارات کل همکار (رونوشت)» هستند. رؤیت و اقدام هر مخاطب جداگانه و فقط برای
        کاربران دارای هویت در سامانه ثبت می‌شود.
      </p>

      {/* بندهای ابلاغیه — هر بند موضوع، شرح اقدام و مهلت خود را دارد و به‌صورت
          یک تکلیف مستقل با شناسهٔ جدا ثبت می‌شود؛ ثبت تجمیعی چند بند یک ابلاغیه
          از فرم «ثبت ابلاغیه» پنل مدیریت یا ورود گروهی اکسل انجام می‌شود. */}
      <p className="mt-1.5 text-[11.5px] leading-4 text-cmuted">
        این فرم یک بند ابلاغیه را ثبت می‌کند؛ ثبت تجمیعی چند بند یک ابلاغیه (با موضوع، شرح اقدام و مهلت
        جداگانهٔ هر بند) از فرم «ثبت ابلاغیه» پنل مدیریت یا ورود گروهی اکسل انجام می‌شود.
      </p>

      {/* طرح ابلاغیه — برخی ابلاغیه‌ها نیازمند تدوین/اجرای طرح با مراحل (فازبندی) است */}
      <div className="mt-3 border-t border-cborder/60 pt-3">
        <button
          onClick={() => setMemoPlan((v) => !v)}
          aria-pressed={memoPlan}
          className={
            "flex w-full items-start justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-right text-[14px] font-bold transition-colors " +
            (memoPlan ? "border-cprimary bg-cprimary-soft text-cprimary" : "border-cborder bg-ccard2 text-csoft")
          }
        >
          <span>نیازمند تدوین/اجرای طرح</span>
          <span className="text-[12.5px] font-medium leading-5">
            {memoPlan
              ? "بله — فازبندی طرح تعریف می‌شود و پیشرفت از مراحل محاسبه می‌شود"
              : "خیر — ابلاغیه بدون طرح پیگیری می‌شود"}
          </span>
        </button>

        {memoPlan && (
          <div className="mt-2.5 space-y-2.5">
            {!editing && (
              <>
                <input
                  value={memoPlanTitle}
                  onChange={(e) => setMemoPlanTitle(e.target.value)}
                  placeholder="عنوان طرح (اختیاری — مثال: سامانه‌سازی ثبت درخواست‌ها)"
                  aria-label="عنوان طرح ابلاغیه"
                  className="w-full rounded-xl border border-cborder bg-ccard2 px-3.5 py-2.5 text-[14px] outline-none focus:border-cprimary/60"
                />
                {memoSteps.length > 0 && (
                  <ul className="space-y-1.5">
                    {memoSteps.map((s) => (
                      <li key={s.id} className="flex items-center gap-2 rounded-xl border border-cborder bg-ccard2 px-3 py-2">
                        <span
                          aria-hidden
                          className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-cborder text-[12px] font-bold text-cmuted num"
                        >
                          {toFa(memoSteps.indexOf(s) + 1)}
                        </span>
                        <span className="min-w-0 flex-1 truncate text-[13.5px] text-ctext">{s.title}</span>
                        <button
                          onClick={() => setMemoSteps((list) => list.filter((x) => x.id !== s.id))}
                          aria-label={`حذف مرحله ${s.title}`}
                          className="shrink-0 text-[13px] font-bold text-cdanger"
                        >
                          حذف
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
                <div className="flex gap-2">
                  <input
                    value={memoStepDraft}
                    onChange={(e) => setMemoStepDraft(e.target.value)}
                    placeholder="عنوان مرحلهٔ جدید"
                    aria-label="عنوان مرحلهٔ جدید طرح"
                    className="min-w-0 flex-1 rounded-xl border border-cborder bg-ccard2 px-3 py-2.5 text-[14px] outline-none focus:border-cprimary/60"
                  />
                  <button
                    onClick={() => {
                      const t = memoStepDraft.trim();
                      if (!t) return;
                      setMemoSteps((list) => [...list, { id: `st-${Date.now()}`, title: t, done: false }]);
                      setMemoStepDraft("");
                    }}
                    className="min-h-[42px] shrink-0 rounded-xl border border-cborder bg-ccard2 px-3 py-2 text-[13.5px] font-bold text-csoft"
                    aria-label="افزودن مرحلهٔ طرح"
                  >
                    افزودن
                  </button>
                </div>
                <p className="text-[11.5px] leading-4 text-cmuted">
                  مراحل طرح را تعریف کنید؛ هر مدیرکلِ مجری می‌تواند پس از ابلاغ، مراحل را در صفحهٔ جزئیات بنویسد و
                  وضعیت انجام هر مرحله را ثبت کند. پیشرفت تکلیف از نسبت مراحل انجام‌شده محاسبه می‌شود.
                </p>
              </>
            )}
            {editing && (
              <>
                {memoSteps.length > 0 && (
                  <ul className="space-y-1.5">
                    {memoSteps.map((s) => (
                      <li key={s.id} className="flex items-center gap-2 rounded-xl border border-cborder bg-ccard2 px-3 py-2">
                        <span
                          aria-hidden
                          className={
                            "flex h-6 w-6 shrink-0 items-center justify-center rounded-md border text-[13px] font-bold " +
                            (s.done ? "border-csuccess bg-csuccess/15 text-csuccess" : "border-cborder text-cmuted")
                          }
                        >
                          {s.done ? "✓" : ""}
                        </span>
                        <span className={"min-w-0 flex-1 truncate text-[13.5px] " + (s.done ? "text-cmuted line-through" : "text-ctext")}>
                          {s.title}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
                <p className="text-[11.5px] leading-4 text-cmuted">
                  در ویرایش، مراحل طرح از صفحهٔ جزئیات تکلیف ویرایش می‌شود تا رسیدِ گیرندگان ابلاغیه بازنشانه نشود.
                </p>
              </>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
