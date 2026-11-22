"use client";

// بخش «مرور نهایی» ExtraStep — از ExtraStep.tsx جدا شده (کد verbatim منتقل شده است)
import { Bookmark, CheckCircle2 } from "lucide-react";
import { usePersonLookup } from "@/hooks/use-people";
import { meetingBadgeLabel } from "@/lib/types";
import { fmtJDateLong } from "@/lib/jalali";
import { fmtTime, toFa } from "@/lib/format";
import { Section } from "../ui/Section";
import type { WizardCtl } from "../useCreateMeeting";
import { ReviewRow } from "./primitives";

export function ExtraStepReview({
  c,
  onGoTo,
  onSaveTemplate,
  personById,
}: {
  c: WizardCtl;
  onGoTo: (i: number) => void;
  onSaveTemplate: () => void;
  personById: ReturnType<typeof usePersonLookup>;
}) {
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
    </>
  );
}
