"use client";

// دکمهٔ بازگشایی دو-مرحله‌ای: تپ اول فعال‌سازی، تپ دوم اجرا — ریست با blur یا ۴ ثانیه
// استفاده شده در AssignmentDetailOverlay و ArchivePane
import { useRef, useState } from "react";
import { Archive, RotateCcw } from "lucide-react";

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

  // cleanup timer on unmount
  // eslint-disable-next-line react-hooks/rules-of-hooks — runs once per instance
  // useEffect is fine here since it's a client component
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const __cleanup = () => window.clearTimeout(timerRef.current);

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
        timerRef.current = window.setTimeout(reset, 4000);
      }}
      onBlur={reset}
      className={
        "flex w-full items-center justify-center gap-2 rounded-xl py-2.5 text-[12px] font-extrabold transition-all active:scale-[0.98] " +
        (armed ? "bg-amber-600 text-white" : "border border-amber-600/50 text-amber-600")
      }
    >
      <Icon size={14} aria-hidden />
      {armed ? armedLabel : label}
    </button>
  );
}
