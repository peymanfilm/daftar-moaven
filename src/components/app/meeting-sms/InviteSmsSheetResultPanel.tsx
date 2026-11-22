"use client";

// نمای نتیجهٔ ارسال دعوت‌نامهٔ پیامکی (موبایل) — بخش «انجام شد» برگهٔ InviteSmsSheet
// خلاصهٔ موفق/ناموفق/در صف و وضعیت هر گیرنده (با پیگیری زنده به‌روز می‌شود).

import { RefreshCw } from "lucide-react";
import type { SmsSendResult } from "@/lib/endpoints";
import { SMS_STATUS_LABEL, toFa } from "@/lib/sms-templates";

export type SendState =
  | { phase: "idle" }
  | { phase: "sending" }
  | { phase: "done"; result: SmsSendResult };

const STATUS_CLS: Record<string, string> = {
  sent: "bg-csuccess/10 text-csuccess",
  delivered: "bg-csuccess/15 text-csuccess",
  queued: "bg-cwarn/10 text-cwarn",
  submitted: "bg-cwarn/10 text-cwarn",
  failed: "bg-cdanger/10 text-cdanger",
  duplicate: "bg-ccard2 text-cmuted",
};

export function InviteSmsSheetResultPanel({
  state,
  deviceOnline,
  onReset,
  onClose,
}: {
  /** وضعیت «done» — نتیجهٔ ارسال هر گیرنده */
  state: SendState & { phase: "done" };
  /** اتصال زندهٔ درگاه — null یعنی هنوز پاسخ سرور نرسیده */
  deviceOnline: boolean | null;
  /** بازگشت به حالت ارسال (ادامه) */
  onReset: () => void;
  onClose: () => void;
}) {
  return (
    <div className="space-y-2.5">
      <div className="rounded-xl border border-cborder bg-ccard2 px-3.5 py-3">
        <p className="num text-[14px] font-extrabold">
          نتیجه: {toFa(state.result.sentCount)} موفق، {toFa(state.result.failedCount)} ناموفق
          {(state.result.queuedCount ?? 0) > 0 && (
            <>، {toFa(state.result.queuedCount)} در صف ارسال با دستگاه</>
          )}
          {state.result.duplicates > 0 && <>، {toFa(state.result.duplicates)} تکراری رد شد</>}
        </p>
        {(state.result.queuedCount ?? 0) > 0 && deviceOnline === false && (
          <p className="mt-1 rounded-lg border border-cwarn/40 bg-cwarn/10 px-2.5 py-2 text-[12px] font-bold leading-5 text-cwarn">
            درگاه گوشی متصل نیست — این پیام‌ها تا اتصال گوشی در صف می‌مانند. برای ارسال فوری «ادامه» را بزنید و «ارسال با پیام‌رسان گوشی» را انتخاب کنید.
          </p>
        )}
        {(state.result.queuedCount ?? 0) > 0 && deviceOnline !== false && (
          <p className="mt-1 text-[11.5px] font-semibold leading-5 text-cmuted">
            گوشی متصل صف را می‌برد و با سیم‌کارت شما می‌فرستد — وضعیت‌ها همین‌جا به‌روز می‌شود.
          </p>
        )}
        {state.result.noPhone.length > 0 && (
          <p className="mt-1 text-[12px] font-semibold text-cmuted">
            بدون شمارهٔ معتبر: {state.result.noPhone.map((n) => n.name).join("، ")}
          </p>
        )}
      </div>
      <div className="slim-scroll max-h-[40dvh] space-y-1.5 overflow-y-auto">
        {state.result.results.map((r, i) => (
          <div key={i} className="flex items-center justify-between gap-2 rounded-lg border border-cborder bg-ccard2 px-3 py-2">
            <span className="truncate text-[13px] font-bold">{r.name}</span>
            <span className={"shrink-0 rounded-full px-2 py-0.5 text-[11px] font-extrabold " + (STATUS_CLS[r.status] ?? "bg-ccard2 text-cmuted")}>
              {SMS_STATUS_LABEL[r.status] ?? r.status}
              {r.error ? ` — ${r.error}` : ""}
            </span>
          </div>
        ))}
      </div>
      <div className="flex gap-2">
        <button
          type="button"
          onClick={onReset}
          className="flex min-h-[46px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-cborder bg-ccard2 text-[14px] font-bold text-csoft"
        >
          <RefreshCw size={14} aria-hidden />
          ادامه
        </button>
        <button
          type="button"
          onClick={onClose}
          className="flex min-h-[46px] flex-1 items-center justify-center rounded-xl bg-cprimary text-[15px] font-bold text-white"
        >
          بستن
        </button>
      </div>
    </div>
  );
}
