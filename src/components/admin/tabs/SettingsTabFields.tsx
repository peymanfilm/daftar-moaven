"use client";

// فیلد زمان و ردیف کلید تغییر وضعیت — اجزای مشترک بخش‌های تب تنظیمات
// (استخراج‌شده به‌صورت مکانیکی از SettingsTab؛ state و handlers در SettingsTab می‌مانند).

import { Clock } from "lucide-react";
import { fmtTime } from "@/lib/format";
import { Switch } from "@/components/shared/Switch";

export function TimeField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: number;
  onChange: (min: number) => void;
}) {
  const clock = `${String(Math.floor(value / 60)).padStart(2, "0")}:${String(value % 60).padStart(2, "0")}`;
  return (
    <label className="block">
      <span className="mb-1.5 block text-[13px] font-bold text-csoft">{label}</span>
      <div className="flex items-center gap-2 rounded-xl border border-cborder bg-ccard2 px-3 py-2.5">
        <Clock size={15} className="shrink-0 text-cmuted" />
        <input
          type="time"
          dir="ltr"
          value={clock}
          onChange={(e) => {
            const [h, m] = e.target.value.split(":").map(Number);
            onChange(h * 60 + (m || 0));
          }}
          className="num w-full bg-transparent text-left text-[15px] font-semibold outline-none"
        />
        <span className="num shrink-0 text-[13px] text-cmuted">{fmtTime(value)}</span>
      </div>
    </label>
  );
}

export function ToggleRow({
  icon,
  title,
  hint,
  checked,
  onChange,
}: {
  icon: React.ReactNode;
  title: string;
  hint: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <li className="flex items-center justify-between gap-3 px-4 py-3.5">
      <div className="flex items-center gap-3">
        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-cprimary-soft text-cprimary">
          {icon}
        </span>
        <div>
          <p className="text-[14.5px] font-bold">{title}</p>
          <p className="text-[12.5px] text-cmuted">{hint}</p>
        </div>
      </div>
      <Switch checked={checked} onChange={onChange} />
    </li>
  );
}
