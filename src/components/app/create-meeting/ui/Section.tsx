"use client";

import React from "react";

/** کارت تخت بخش — بدون سایه/شیشه، فقط سطح + حاشیه */
export function Section({
  icon: Icon,
  title,
  htmlFor,
  required,
  aside,
  children,
}: {
  icon: React.ElementType;
  title: string;
  htmlFor?: string;
  required?: boolean;
  aside?: React.ReactNode;
  children: React.ReactNode;
}) {
  const head = (
    <>
      <Icon size={15} className="text-cprimary" aria-hidden />
      {title}
      {required && <span className="text-[11px] font-bold text-cdanger">ضروری</span>}
    </>
  );
  return (
    <section className="glass-card px-4 py-3.5">
      <div className="mb-2.5 flex items-center justify-between gap-2">
        {htmlFor ? (
          <label htmlFor={htmlFor} className="flex items-center gap-2 text-[14.5px] font-bold">
            {head}
          </label>
        ) : (
          <div className="flex items-center gap-2 text-[14.5px] font-bold">{head}</div>
        )}
        {aside}
      </div>
      {children}
    </section>
  );
}