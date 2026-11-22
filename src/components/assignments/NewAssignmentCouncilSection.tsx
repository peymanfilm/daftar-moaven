"use client";

// بخش «جزئیات مصوبه» فرم ثبت دستور — اختیاری و جمع‌شده تا فرم اصلی کوتاه بماند؛ فقط برای docType=council
// (جدا شده از NewAssignmentOverlay.tsx — فقط انتقال کد؛ نام props با شناسه‌های محلی اصلی یکسان است)

import type { Dispatch, SetStateAction } from "react";
import { FileText } from "lucide-react";
import { fmtJDate } from "@/lib/jalali";
import type { Assignment, CouncilStep, Meeting } from "@/lib/types";

export function CouncilDetailsSection({
  councilSubject,
  setCouncilSubject,
  councilText,
  setCouncilText,
  councilMeetingId,
  setCouncilMeetingId,
  meetings,
  councilPlanTitle,
  setCouncilPlanTitle,
  assignments,
  councilSteps,
  setCouncilSteps,
  stepDraft,
  setStepDraft,
}: {
  councilSubject: string;
  setCouncilSubject: Dispatch<SetStateAction<string>>;
  councilText: string;
  setCouncilText: Dispatch<SetStateAction<string>>;
  councilMeetingId: string;
  setCouncilMeetingId: Dispatch<SetStateAction<string>>;
  meetings: Meeting[];
  councilPlanTitle: string;
  setCouncilPlanTitle: Dispatch<SetStateAction<string>>;
  assignments: Assignment[];
  councilSteps: CouncilStep[];
  setCouncilSteps: Dispatch<SetStateAction<CouncilStep[]>>;
  stepDraft: string;
  setStepDraft: Dispatch<SetStateAction<string>>;
}) {
  return (
    <details className="group glass-card px-4 py-3.5">
      <summary className="flex cursor-pointer list-none items-center justify-between text-[14px] font-extrabold [&::-webkit-details-marker]:hidden">
        <span className="flex items-center gap-2">
          <FileText size={15} className="text-cprimary" aria-hidden />
          جزئیات مصوبه (اختیاری)
        </span>
        <span className="text-cmuted transition-transform group-open:rotate-180" aria-hidden>
          ▾
        </span>
      </summary>

      <div className="mt-3 space-y-3 border-t border-cborder/60 pt-3">
        <div>
          <label htmlFor="council-subject" className="mb-1.5 block text-[13.5px] font-bold text-csoft">
            موضوع مصوبه
          </label>
          <input
            id="council-subject"
            value={councilSubject}
            onChange={(e) => setCouncilSubject(e.target.value)}
            className="w-full rounded-xl border border-cborder bg-ccard2 px-3.5 py-3 text-[14.5px] outline-none focus:border-cprimary/60"
            placeholder="مثال: سامانه‌سازی فرآیند درخواست‌های پژوهشی"
          />
          <p className="mt-1 text-[11.5px] leading-4 text-cmuted">
            اختیاری — اگر پر شود، عنوان تکلیف در کارتابل و فهرست‌ها همین موضوع می‌شود و عنوان جلسه در «زمینهٔ سند» می‌ماند.
          </p>
        </div>

        <div>
          <label htmlFor="council-text" className="mb-1.5 block text-[13.5px] font-bold text-csoft">
            متن مصوبه
          </label>
          <textarea
            id="council-text"
            value={councilText}
            onChange={(e) => setCouncilText(e.target.value)}
            className="min-h-24 w-full resize-none rounded-xl border border-cborder bg-ccard2 px-3.5 py-3 text-[14.5px] leading-6 outline-none focus:border-cprimary/60"
            placeholder="متن کامل مصوبه — بعداً هم از جزئیات تکلیف قابل ثبت است"
          />
        </div>

        <div>
          <label htmlFor="council-meeting" className="mb-1.5 block text-[13.5px] font-bold text-csoft">
            رویداد مرتبط (اختیاری)
          </label>
          <select
            id="council-meeting"
            value={councilMeetingId}
            onChange={(e) => setCouncilMeetingId(e.target.value)}
            className="w-full rounded-xl border border-cborder bg-ccard2 px-3 py-2.5 text-[14.5px] outline-none focus:border-cprimary/60"
          >
            <option value="">بدون رویداد</option>
            {[...meetings]
              .sort((x, y) => (y.dateKey + y.start).localeCompare(x.dateKey + x.start))
              .slice(0, 40)
              .map((m) => (
                <option key={m.id} value={m.id}>
                  {m.title} — {fmtJDate(m.dateKey)}
                </option>
              ))}
          </select>
        </div>

        <div>
          <label className="mb-1.5 block text-[13.5px] font-bold text-csoft">طرح مرتبط</label>
          <input
            value={councilPlanTitle}
            onChange={(e) => setCouncilPlanTitle(e.target.value)}
            placeholder="مثال: طرح توسعه فضای سبز شهری"
            aria-label="نام طرح مرتبط با مصوبه"
            list="plan-title-options"
            className="w-full rounded-xl border border-cborder bg-ccard2 px-3 py-2.5 text-[14px] outline-none focus:border-cprimary/60"
          />
          {/* پیشنهاد طرح‌ها — طرح‌هایی که قبلاً در تکالیف آمده‌اند، حتی اگر پروژهٔ رسمی نداشته باشند */}
          <datalist id="plan-title-options">
            {[...new Set(assignments.map((a) => a.council?.planTitle).filter((x): x is string => Boolean(x)))].map((t) => (
              <option key={t} value={t} />
            ))}
          </datalist>
          <p className="mt-1 text-[11.5px] leading-4 text-cmuted">
            اگر طرح در سامانه ثبت نشده باشد، همین‌جا با تایپ آزاد ثبت می‌شود و در تب «طرح‌ها» پنجرهٔ مصوبات دیده می‌شود.
          </p>
        </div>

        <div>
          <label className="mb-1.5 block text-[13.5px] font-bold text-csoft">فازبندی طرح — مراحل اجرا</label>
          {councilSteps.length > 0 && (
            <ul className="mb-2 space-y-1.5">
              {councilSteps.map((s) => (
                <li key={s.id} className="flex items-center gap-2 rounded-xl border border-cborder bg-ccard2 px-3 py-2">
                  <button
                    onClick={() =>
                      setCouncilSteps((list) =>
                        list.map((x) => (x.id === s.id ? { ...x, done: !x.done } : x)),
                      )
                    }
                    aria-pressed={s.done}
                    aria-label={`${s.done ? "لغو انجام" : "انجام شد"}: ${s.title}`}
                    className={
                      "flex h-6 w-6 shrink-0 items-center justify-center rounded-md border text-[13px] font-bold " +
                      (s.done ? "border-csuccess bg-csuccess/15 text-csuccess" : "border-cborder text-cmuted")
                    }
                  >
                    {s.done ? "✓" : ""}
                  </button>
                  <span className={"min-w-0 flex-1 truncate text-[13.5px] " + (s.done ? "text-cmuted line-through" : "text-ctext")}>
                    {s.title}
                  </span>
                  <button
                    onClick={() => setCouncilSteps((list) => list.filter((x) => x.id !== s.id))}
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
              value={stepDraft}
              onChange={(e) => setStepDraft(e.target.value)}
              placeholder="عنوان مرحلهٔ جدید"
              aria-label="عنوان مرحلهٔ جدید"
              className="min-w-0 flex-1 rounded-xl border border-cborder bg-ccard2 px-3 py-2.5 text-[14px] outline-none focus:border-cprimary/60"
            />
            <button
              onClick={() => {
                const t = stepDraft.trim();
                if (!t) return;
                setCouncilSteps((list) => [...list, { id: `st-${Date.now()}`, title: t, done: false }]);
                setStepDraft("");
              }}
              className="min-h-[42px] shrink-0 rounded-xl border border-cborder bg-ccard2 px-3 py-2 text-[13.5px] font-bold text-csoft"
              aria-label="افزودن مرحله"
            >
              افزودن
            </button>
          </div>
          <p className="mt-1.5 text-[11.5px] text-cmuted">
            فازهای اجرای طرح را همین‌جا تعریف کنید؛ درصد پیشرفت از نسبت فازهای انجام‌شده محاسبه می‌شود.
          </p>
        </div>
      </div>
    </details>
  );
}
