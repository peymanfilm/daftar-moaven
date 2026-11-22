"use client";

// برگه پیش‌نمایش پیش از ارسال دستور — شیت خلاصهٔ کامل دستور، کارت مجریان و دکمهٔ ابلاغ نهایی
// (جدا شده از NewAssignmentOverlay.tsx — فقط انتقال کد؛ نام props با شناسه‌های محلی اصلی یکسان است)

import type { Dispatch, SetStateAction } from "react";
import { ListChecks, Send, ShieldCheck, UserCheck } from "lucide-react";
import { Sheet } from "@/components/app/Pickers";
import { Avatar } from "@/components/app/Avatar";
import {
  DOC_TYPE_LABEL,
  type CouncilStep,
  type DocType,
  type Importance,
  type Person,
} from "@/lib/types";
import { fmtJDate, fmtJFull } from "@/lib/jalali";
import { fmtTime, toFa } from "@/lib/format";
import { ImportanceBadge } from "./new/shared";
import type { DocField } from "./new-assignment-meta";

export function SummarySheet({
  summaryOpen,
  setSummaryOpen,
  sending,
  confirmSend,
  docType,
  finalTitle,
  importance,
  field,
  letterNo,
  regDateKey,
  orderMin,
  deadlineDateKey,
  deadlineMin,
  docContext,
  isCouncil,
  followUpDateKey,
  councilText,
  councilPlanTitle,
  councilSteps,
  mainDgIds,
  ccDgIds,
  people,
  expectedAction,
  boss,
}: {
  summaryOpen: boolean;
  setSummaryOpen: Dispatch<SetStateAction<boolean>>;
  sending: boolean;
  confirmSend: () => void;
  docType: DocType;
  finalTitle: string;
  importance: Importance;
  field: DocField;
  letterNo: string;
  regDateKey: string;
  orderMin: number;
  deadlineDateKey: string;
  deadlineMin: number;
  docContext: string;
  isCouncil: boolean;
  followUpDateKey: string;
  councilText: string;
  councilPlanTitle: string;
  councilSteps: CouncilStep[];
  mainDgIds: string[];
  ccDgIds: string[];
  people: Person[];
  expectedAction: string;
  boss: Person | undefined;
}) {
  return (
    <Sheet
      open={summaryOpen}
      onClose={() => {
        if (!sending) setSummaryOpen(false);
      }}
      title="پیش‌نمایش ارسال دستور"
    >
      <div className="space-y-3 pb-2">
        {/* کارت خلاصه دستور */}
        <div className="rounded-2xl border border-cborder bg-ccard2 p-4">
          <div className="mb-3 flex items-start justify-between gap-2">
            <div>
              <div className="text-[12px] font-bold text-cmuted">{DOC_TYPE_LABEL[docType]}</div>
              <div className="mt-1 text-[16px] font-extrabold leading-6">
                {(finalTitle) || "بدون موضوع"}
              </div>
            </div>
            <ImportanceBadge importance={importance} />
          </div>
          <div className="grid grid-cols-2 gap-2 text-[13px]">
            {field.hasNum && (
              <div className="rounded-xl bg-cbg px-3 py-2">
                <div className="text-cmuted">{field.numLabel}</div>
                <div className="num font-bold">{letterNo.trim() || "—"}</div>
              </div>
            )}
            <div className="rounded-xl bg-cbg px-3 py-2">
              <div className="text-cmuted">{field.dateLabel}</div>
              <div className="num font-bold leading-5">{fmtJFull(regDateKey)}</div>
            </div>
            {docType === "verbal" && (
              <div className="rounded-xl bg-cbg px-3 py-2">
                <div className="text-cmuted">ساعت دستور</div>
                <div className="num font-bold">{fmtTime(orderMin)}</div>
              </div>
            )}
            <div className="rounded-xl bg-cbg px-3 py-2">
              <div className="text-cmuted">مهلت پاسخ</div>
              <div className="num font-bold leading-5">{fmtJFull(deadlineDateKey)} — ساعت {fmtTime(deadlineMin)}</div>
            </div>
            {docContext.trim() && (
              <div className="rounded-xl bg-cbg px-3 py-2">
                <div className="text-cmuted">{isCouncil ? "عنوان جلسه" : field.ctxLabel}</div>
                <div className="font-bold">{docContext.trim()}</div>
              </div>
            )}
            {followUpDateKey && (
              <div className="rounded-xl bg-cbg px-3 py-2">
                <div className="text-cmuted">پیگیری</div>
                <div className="num font-bold leading-5">{fmtJFull(followUpDateKey)}</div>
              </div>
            )}
            {isCouncil && councilText.trim() && (
              <div className="col-span-2 rounded-xl bg-cbg px-3 py-2">
                <div className="text-cmuted">متن مصوبه</div>
                <p className="mt-1 whitespace-pre-line text-[13px] leading-5">{councilText.trim()}</p>
              </div>
            )}
            {isCouncil && councilPlanTitle.trim() && (
              <div className="rounded-xl bg-cbg px-3 py-2">
                <div className="text-cmuted">طرح مرتبط</div>
                <p className="mt-1 text-[13px] font-bold">{councilPlanTitle.trim()}</p>
              </div>
            )}
            {isCouncil && councilSteps.length > 0 && (
              <div className="col-span-2 rounded-xl bg-cbg px-3 py-2 text-[13px]">
                <span className="text-cmuted">فازبندی طرح — مراحل اجرا: </span>
                <span className="font-bold">{toFa(councilSteps.length)} فاز</span>
              </div>
            )}
          </div>
        </div>

        {/* مجریان و رونوشت */}
        <div className="rounded-2xl border border-cborder bg-ccard2 p-4">
          <div className="mb-2 flex items-center gap-2 text-[13.5px] font-extrabold">
            <UserCheck size={14} className="text-cprimary" aria-hidden />
            مجریان
          </div>
          {mainDgIds.length > 0 ? (
            <div className="space-y-1.5">
              {mainDgIds.map((id) => {
                const p = people.find((x) => x.id === id);
                return (
                  <div key={id} className="flex items-center gap-3">
                    <Avatar name={p?.name ?? id} color={p?.color ?? "var(--cmuted)"} src={p?.photo} size={28} />
                    {/* پیش‌نمایش هم با «عنوان سمت» — نام شخص در جزئیات تکلیف دیده می‌شود */}
                    <div className="truncate text-[13.5px] font-bold">{p?.role ?? id}</div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="text-[13.5px] text-cmuted">انتخاب نشده</div>
          )}
          {ccDgIds.length > 0 && (
            <div className="mt-2 border-t border-cborder pt-2 text-[12.5px] text-cmuted">
              رونوشت:{" "}
              {ccDgIds
                .map((id) => people.find((p) => p.id === id)?.role)
                .filter(Boolean)
                .join("، ")}
            </div>
          )}
        </div>

        {/* اقدام مورد انتظار */}
        <div className="rounded-2xl border border-cborder bg-ccard2 p-4">
          <div className="mb-2 flex items-center gap-2 text-[13.5px] font-extrabold">
            <ListChecks size={14} className="text-cprimary" aria-hidden />
            اقدام مورد انتظار
          </div>
          <p className="whitespace-pre-line text-[14px] leading-6 text-csoft">{expectedAction.trim()}</p>
        </div>

        {/* پیش‌نمایش پیام اعلان */}
        <div className="rounded-2xl border border-cprimary/30 bg-cprimary-soft p-4">
          <div className="mb-1.5 flex items-center gap-2 text-[13.5px] font-extrabold text-cprimary">
            <ShieldCheck size={14} aria-hidden />
            پیش‌نمایش پیام اعلان
          </div>
          <p className="text-[13.5px] leading-6 text-csoft">
            {DOC_TYPE_LABEL[docType]}: &quot;{finalTitle}&quot; — پاسخ تا {fmtJDate(deadlineDateKey)}
            {followUpDateKey ? ` (پیگیری تا ${fmtJDate(followUpDateKey)})` : ""}
            {boss ? ` — ارجاع از ${boss.name}` : ""}
          </p>
        </div>

        <button
          onClick={confirmSend}
          disabled={sending}
          className={
            "flex w-full items-center justify-center gap-2 rounded-2xl bg-cprimary py-3.5 text-[15.5px] font-extrabold text-white transition-transform active:scale-[0.98] " +
            (sending ? "cursor-not-allowed opacity-70" : "")
          }
        >
          <Send size={16} className="-scale-x-100" aria-hidden />
          {sending ? "در حال ثبت…" : "تایید و ابلاغ نهایی"}
        </button>
      </div>
    </Sheet>
  );
}
