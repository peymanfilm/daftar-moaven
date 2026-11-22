"use client";

// بخش «پنجرهٔ دسترس‌پذیری» — از MissionDetailDialog جدا شده (بخش دسترس‌پذیری)
import type { Dispatch, SetStateAction } from "react";
import { PhoneCall } from "lucide-react";
import { fmtTime } from "@/lib/format";

export function ContactWindowSection({
  contactFrom,
  contactTo,
  busy,
  setPickContact,
}: {
  contactFrom: number;
  contactTo: number;
  busy: boolean;
  setPickContact: Dispatch<SetStateAction<"from" | "to" | null>>;
}) {
  return (
    <>
      {/* پنجرهٔ دسترس‌پذیری */}
      <section className="mt-3 rounded-2xl border border-cborder bg-ccard2 p-4">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-csuccess text-white">
            <PhoneCall size={18} />
          </span>
          <div className="min-w-0 flex-1">
            <h3 className="text-[15px] font-extrabold">پنجرهٔ دسترس‌پذیری</h3>
            <p className="mt-0.5 text-[12.5px] leading-5 text-cmuted">
              تماس‌های دفتر فقط در این بازه وصل می‌شود؛ بقیهٔ زمان‌ها پیام بگیرند.
            </p>
          </div>
        </div>
        <div className="mt-3 flex gap-2">
          <button
            type="button"
            onClick={() => setPickContact("from")}
            disabled={busy}
            className="num flex flex-1 items-center justify-between rounded-xl border border-cborder bg-ccard px-3 py-2.5 text-[14px] font-bold transition-colors hover:border-cprimary/50"
          >
            <span className="text-[12px] text-cmuted">از ساعت</span>
            {fmtTime(contactFrom)}
          </button>
          <button
            type="button"
            onClick={() => setPickContact("to")}
            disabled={busy}
            className="num flex flex-1 items-center justify-between rounded-xl border border-cborder bg-ccard px-3 py-2.5 text-[14px] font-bold transition-colors hover:border-cprimary/50"
          >
            <span className="text-[12px] text-cmuted">تا ساعت</span>
            {fmtTime(contactTo)}
          </button>
        </div>
      </section>
    </>
  );
}
