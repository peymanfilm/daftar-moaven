"use client";

// هدر ویزارد ثبت رویداد — از CreateMeetingScreen جدا شده (بخش هدر)
import { ChevronRight } from "lucide-react";
import { meetingBadgeLabel } from "@/lib/types";
import { toFa } from "@/lib/format";
import { STEPS } from "./steps/StepBar";
import type { WizardCtl } from "./useCreateMeeting";

export function ScreenHeader({
  onDone,
  c,
  step,
  activeStep,
}: {
  onDone: () => void;
  c: WizardCtl;
  step: number;
  activeStep: (typeof STEPS)[number];
}) {
  return (
    <>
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
    </>
  );
}
