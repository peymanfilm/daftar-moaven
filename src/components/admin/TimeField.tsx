"use client";

// فیلد ساعت پنل مدیریت — ۲۴ساعته و بدون ابهام (جایگزین <input type="time">).
//
// چرا: type="time" بومیِ مرورگر با UI و قالب خودِ سیستم رندر می‌شود؛ روی
// مرورگرهای با زبان انگلیسی ارقام لاتین، AM/PM و فونت سیستم نشان می‌دهد و
// همین باعث خطای کاذب «پایان باید بعد از شروع باشد» هنگام جابه‌جایی AM/PM می‌شد.
// این فیلد از برگهٔ ساعت مشترک اپ (۲۴ساعته، ارقام فارسی، فونت پروژه) استفاده می‌کند.

import { useState } from "react";
import { Clock } from "lucide-react";
import { TimePickerSheet } from "@/components/app/Pickers";
import { clockToMin, fmtTime, minToClock } from "@/lib/format";
import { inputClass } from "./ui";

export function TimeField({
  value,
  onChange,
  ariaLabel,
  placeholder = "انتخاب ساعت",
  allowEmpty = false,
  showPresets = true,
}: {
  value: string; // «HH:MM» یا رشتهٔ خالی
  onChange: (clock: string) => void;
  ariaLabel?: string;
  placeholder?: string;
  allowEmpty?: boolean; // اجازهٔ پاک‌کردن (برای فیلدهای اختیاری)
  showPresets?: boolean; // ردیف پریست‌های پایین برگهٔ ساعت
}) {
  const [open, setOpen] = useState(false);

  const trimmed = (value ?? "").trim();
  const valid = /^\d{1,2}:\d{1,2}$/.test(trimmed);
  const minutes = valid ? Math.min(1439, Math.max(0, clockToMin(trimmed))) : 9 * 60;

  return (
    <div>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={ariaLabel}
        className={
          inputClass +
          " flex items-center justify-between gap-2 text-right focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cprimary/40"
        }
      >
        <span className={"num font-extrabold " + (valid ? "" : "text-cmuted/70")}>
          {valid ? fmtTime(minutes) : placeholder}
        </span>
        <Clock size={14} className="shrink-0 text-cmuted" aria-hidden />
      </button>

      {allowEmpty && valid && (
        <button
          type="button"
          onClick={() => onChange("")}
          className="mt-1 rounded text-[12px] font-bold text-cmuted transition-colors hover:text-cdanger focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cdanger/30"
        >
          پاک‌کردن ساعت
        </button>
      )}

      <TimePickerSheet
        open={open}
        onClose={() => setOpen(false)}
        value={minutes}
        onChange={(m) => onChange(minToClock(m))}
        showPresets={showPresets}
      />
    </div>
  );
}
