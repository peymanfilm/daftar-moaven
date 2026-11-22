"use client";

// برگهٔ پایهٔ باتم‌شیت — قاب مشترک همهٔ برگه‌های انتخاب (بازآرایی P3؛ فقط جابجایی)

import { useEffect } from "react";
import { X } from "lucide-react";
import { pushBackHandler } from "@/lib/back-handler";

export function Sheet({
  open,
  onClose,
  title,
  children,
  /** ردیف پایین چسبان — دکمه‌های همیشه در دسترس (اعمال/پاک‌کردن و…) */
  footer,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}) {
  // دکمه بازگشت اندروید: برگهٔ باز اول بسته می‌شود (فقط نیتیو مصرف می‌شود)
  useEffect(() => {
    if (!open) return;
    return pushBackHandler(() => {
      onClose();
      return true;
    });
  }, [open, onClose]);

  // قفل اسکرول پس‌زمینه هنگام باز بودن برگه — شیت مودال نباید پشت سرش اسکرول شود
  useEffect(() => {
    if (!open || typeof document === "undefined") return;
    const body = document.body;
    const prevOverflow = body.style.overflow;
    const prevOverscroll = body.style.overscrollBehavior;
    body.style.overflow = "hidden";
    body.style.overscrollBehavior = "contain";
    return () => {
      body.style.overflow = prevOverflow;
      body.style.overscrollBehavior = prevOverscroll;
    };
  }, [open]);

  if (!open) return null;
  return (
    <div className="absolute inset-0 z-50 flex flex-col justify-end" role="dialog" aria-modal>
      <div
        className="absolute inset-0 bg-black/60 backdrop-blur-[2px]"
        onClick={onClose}
        // جلوگیری از اسکرول/کشیدن ناخواستهٔ پس‌زمینه با لمس روی پس‌زمینهٔ تیره
        onTouchMove={(e) => e.preventDefault()}
      />
      <div
        className="relative mx-auto flex max-h-[88dvh] w-full max-w-[430px] flex-col rounded-t-[1.6rem] border border-b-0 border-cborder"
        style={{
          background: "var(--card)",
          animation: "screen-in .22s ease-out",
          paddingBottom: "env(safe-area-inset-bottom)",
        }}
      >
        <div className="flex shrink-0 items-center justify-between px-5 pt-4 pb-3">
          <h3 className="text-[17px] font-bold">{title}</h3>
          <button
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-full bg-ccard2 text-cmuted transition-colors hover:text-ctext min-h-[36px]"
            aria-label="بستن"
          >
            <X size={16} />
          </button>
        </div>
        {/* بدنهٔ ارتفاع‌پذیر — محتوای بلند داخل خود برگه اسکرول می‌شود، نه کل صفحه */}
        <div className="slim-scroll min-h-0 flex-1 overflow-y-auto overscroll-contain px-5">
          {children}
        </div>
        {footer && (
          <div
            className="shrink-0 border-t border-cborder bg-ccard-solid px-5 pt-2.5"
            style={{ paddingBottom: "calc(env(safe-area-inset-bottom) + 10px)" }}
          >
            {footer}
          </div>
        )}
        {!footer && <div className="h-6 shrink-0" />}
      </div>
    </div>
  );
}
