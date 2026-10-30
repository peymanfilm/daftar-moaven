"use client";

import React from "react";

/** چیپ انتخابی — حالت انتخاب‌شده با border و رنگ نرم (بدون سایه) */
export function Choice({
  selected,
  onClick,
  icon: Icon,
  children,
  className = "",
}: {
  selected: boolean;
  onClick: () => void;
  icon?: React.ElementType;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      className={
        "flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-[11.5px] font-bold transition-colors focus:outline-none focus:ring-2 focus:ring-cprimary/30 " +
        (selected
          ? "border-cprimary bg-cprimary-soft text-cprimary"
          : "border-cborder bg-ccard2 text-csoft hover:border-cprimary/40 hover:text-ctext") +
        " " +
        className
      }
    >
      {Icon && <Icon size={14} aria-hidden />}
      {children}
    </button>
  );
}