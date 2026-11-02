"use client";

import { ChevronDown } from "lucide-react";
import React from "react";

/** ردیف انتخاب‌کننده (تاریخ / محل / مأموریت) با برچسب کوچک و مقدار */
export function PickerRow({
  icon: Icon,
  label,
  value,
  placeholder,
  onClick,
  muted,
}: {
  icon: React.ElementType;
  label: string;
  value?: string;
  placeholder: string;
  onClick: () => void;
  muted?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={
        "flex w-full min-h-[48px] items-center gap-2.5 rounded-xl border px-3 py-2.5 text-right transition-colors focus:outline-none focus:ring-2 focus:ring-cprimary/30 " +
        (muted
          ? "border-dashed border-cborder bg-ccard2 hover:border-cprimary/40"
          : "border-cborder bg-ccard2 hover:border-cprimary/40")
      }
    >
      <Icon size={16} className={value ? "text-cprimary" : "text-cmuted"} aria-hidden />
      <span className="min-w-0 flex-1">
        <span className="block text-[11.5px] text-cmuted">{label}</span>
        <span
          className={
            "block truncate text-[14.5px] font-bold" + (value ? " text-ctext" : " text-cmuted")
          }
        >
          {value ?? placeholder}
        </span>
      </span>
      <ChevronDown size={15} className="shrink-0 text-cmuted" aria-hidden />
    </button>
  );
}