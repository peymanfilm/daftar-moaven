"use client";

// دکمهٔ بازگشایی دو-مرحله‌ای: تپ اول فعال‌سازی، تپ دوم اجرا — ریست با blur یا ۴ ثانیه
// استفاده شده در AssignmentDetailOverlay و ArchivePane
import { useEffect, useRef, useState } from "react";
import { Archive } from "lucide-react";
import { REOPEN_RESET_DELAY } from "@/lib/constants";

export interface ReopenButtonProps {
  onConfirm: () => void;
  icon?: React.ElementType;
  label?: string;
  armedLabel?: string;
}

export function ReopenButton({
  onConfirm,
  icon: Icon = Archive,
  label = "بازگشایی مجدد و احیای تکلیف",
  armedLabel = "تایید بازگشایی تکلیف؟",
}: ReopenButtonProps) {
  const [armed, setArmed] = useState(false);
  const timerRef = useRef<number | undefined>(undefined);

  const reset = () => {
    window.clearTimeout(timerRef.current);
    setArmed(false);
  };

  // پاک‌سازی تایمر هنگام جدا شدن از DOM — جلوگیری از نشت حافظه
  useEffect(() => () => window.clearTimeout(timerRef.current), []);

  return (
    <button
      onClick={() => {
        if (armed) {
          reset();
          onConfirm();
          return;
        }
        setArmed(true);
        window.clearTimeout(timerRef.current);
        timerRef.current = window.setTimeout(reset, REOPEN_RESET_DELAY);
      }}
      onBlur={reset}
      className={
        "flex w-full items-center justify-center gap-2 rounded-xl py-2.5 text-[14px] font-extrabold transition-all active:scale-[0.98] " +
        (armed ? "bg-cwarn text-white" : "border border-cwarn/50 text-cwarn")
      }
    >
      <Icon size={14} aria-hidden />
      {armed ? armedLabel : label}
    </button>
  );
}
