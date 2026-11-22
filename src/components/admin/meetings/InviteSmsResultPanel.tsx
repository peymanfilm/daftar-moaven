"use client";

// نمای نتیجهٔ ارسال دعوت‌نامهٔ پیامکی — بخش «انجام شد» دیالوگ InviteSmsDialog
// خلاصهٔ موفق/ناموفق/در صف و وضعیت هر گیرنده (با پیگیری زنده به‌روز می‌شود).

import { RefreshCw } from "lucide-react";
import { SMS_STATUS_LABEL, toFa } from "@/lib/sms-templates";
import { AdminButton } from "../ui";

export type ResultRow = { id: string; name: string; phone: string; status: string; error?: string };

export type SendState =
  | { phase: "idle" }
  | { phase: "sending" }
  | {
      phase: "done";
      results: ResultRow[];
      sentCount: number;
      failedCount: number;
      queuedCount: number;
      duplicates: number;
      noPhone: { name: string }[];
    };

export function InviteSmsResultPanel({
  state,
  deviceOnline,
  onReset,
  onClose,
}: {
  /** وضعیت «done» — نتایج ارسال هر گیرنده */
  state: SendState & { phase: "done" };
  /** اتصال زندهٔ درگاه — null یعنی هنوز پاسخ سرور نرسیده */
  deviceOnline: boolean | null;
  /** بازگشت به حالت ارسال (ارسال مجدد / ادامه) */
  onReset: () => void;
  onClose: () => void;
}) {
  return (
    <div className="space-y-3">
      <div className="rounded-xl border border-cborder bg-ccard2 px-3.5 py-3">
        <p className="text-[14px] font-extrabold">
          نتیجه: <span className="num text-csuccess">{toFa(state.sentCount)}</span> موفق،{" "}
          <span className="num text-cdanger">{toFa(state.failedCount)}</span> ناموفق
          {state.queuedCount > 0 && (
            <>
              ، <span className="num text-cwarn">{toFa(state.queuedCount)}</span> در صف ارسال با دستگاه
            </>
          )}
          {state.duplicates > 0 && <>، <span className="num">{toFa(state.duplicates)}</span> تکراری رد شد</>}
        </p>
        {state.queuedCount > 0 && deviceOnline === false && (
          <p className="mt-1 rounded-lg border border-cwarn/40 bg-cwarn/10 px-2.5 py-2 text-[12px] font-bold leading-5 text-cwarn">
            درگاه گوشی متصل نیست — این پیام‌ها تا اتصال گوشی در صف می‌مانند. درگاه را از تنظیمات یا خود اپ گوشی فعال کنید.
          </p>
        )}
        {state.queuedCount > 0 && deviceOnline !== false && (
          <p className="mt-1 text-[12px] font-semibold text-cmuted">
            دستگاه متصل هر چند ثانیه صف را می‌برد و با سیم‌کارت شما می‌فرستد؛ وضعیت‌ها همین‌جا به‌روز می‌شود.
          </p>
        )}
        {state.noPhone.length > 0 && (
          <p className="mt-1 text-[12.5px] font-semibold text-cmuted">
            بدون شمارهٔ معتبر: {state.noPhone.map((n) => n.name).join("، ")}
          </p>
        )}
      </div>
      <div className="max-h-64 space-y-1.5 overflow-y-auto pl-1 slim-scroll">
        {state.results.map((r, i) => (
          <div key={i} className="flex items-center justify-between gap-2 rounded-lg border border-cborder bg-ccard px-3 py-2">
            <span className="truncate text-[13px] font-bold">{r.name}</span>
            <span
              className={
                "rounded-full px-2 py-0.5 text-[11.5px] font-extrabold " +
                (r.status === "sent" || r.status === "delivered"
                  ? "bg-csuccess/10 text-csuccess"
                  : r.status === "failed"
                    ? "bg-cdanger/10 text-cdanger"
                    : r.status === "queued" || r.status === "submitted"
                      ? "bg-cwarn/10 text-cwarn"
                      : "bg-ccard2 text-cmuted")
              }
            >
              {SMS_STATUS_LABEL[r.status] ?? r.status}
              {r.error ? ` — ${r.error}` : ""}
            </span>
          </div>
        ))}
      </div>
      <div className="flex justify-end gap-2">
        <AdminButton onClick={onReset}>
          <RefreshCw size={13} />
          ارسال مجدد / ادامه
        </AdminButton>
        <AdminButton tone="primary" onClick={onClose}>
          بستن
        </AdminButton>
      </div>
    </div>
  );
}
