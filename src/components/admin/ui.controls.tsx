"use client";

// کنترل‌های فرم پنل مدیریت — دکمه، بج، فیلد و ورودی‌ها — از ui.tsx جدا شده
// (فقط-جابه‌جایی، بدون تغییر رفتار)

import { Loader2 } from "lucide-react";

type ButtonTone = "primary" | "ghost" | "danger" | "success";

export function AdminButton({
  children,
  onClick,
  tone = "ghost",
  disabled,
  busy,
  type = "button",
  className = "",
  ...rest
}: {
  children: React.ReactNode;
  onClick?: () => void;
  tone?: ButtonTone;
  disabled?: boolean;
  busy?: boolean;
  type?: "button" | "submit";
  className?: string;
} & Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, "onClick" | "disabled" | "type" | "className" | "children">) {
  const tones: Record<ButtonTone, string> = {
    primary: "bg-cprimary text-white hover:opacity-90",
    ghost: "border border-cborder bg-ccard2 text-csoft hover:border-cprimary/50 hover:text-cprimary",
    danger: "border border-cdanger/40 bg-cdanger/10 text-cdanger hover:bg-cdanger/15",
    success: "border border-csuccess/40 bg-csuccess/10 text-csuccess hover:bg-csuccess/20",
  };
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled || busy}
      className={`inline-flex items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-[14px] font-bold transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${tones[tone]} ${className}`}
      {...rest}
    >
      {busy && <Loader2 size={14} className="animate-spin" />}
      {children}
    </button>
  );
}

export function Badge({
  children,
  tone = "neutral",
}: {
  children: React.ReactNode;
  tone?: "neutral" | "primary" | "success" | "warn" | "danger";
}) {
  const tones = {
    neutral: "bg-cmuted/15 text-csoft",
    primary: "bg-cprimary-soft text-cprimary",
    success: "bg-csuccess/12 text-csuccess",
    warn: "bg-cwarn/12 text-cwarn",
    danger: "bg-cdanger/12 text-cdanger",
  } as const;
  return (
    <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-[12px] font-bold ${tones[tone]}`}>
      {children}
    </span>
  );
}

export function Field({
  label,
  children,
  hint,
  className = "",
}: {
  label: string;
  children: React.ReactNode;
  hint?: string;
  className?: string;
}) {
  return (
    <label className={`block ${className}`}>
      <span className="mb-1.5 block text-[13px] font-bold text-csoft">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-[12px] text-cmuted">{hint}</span>}
    </label>
  );
}

export const inputClass =
  "w-full rounded-xl border border-cborder bg-ccard2 px-3 py-2.5 text-[14.5px] font-semibold text-ctext outline-none transition-colors placeholder:text-cmuted/70 focus:border-cprimary/60";

export function AdminInput(props: React.InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={`${inputClass} ${props.className ?? ""}`} />;
}

export function AdminTextarea(props: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea
      {...props}
      className={`slim-scroll min-h-[80px] ${inputClass} ${props.className ?? ""}`}
    />
  );
}

export function AdminSelect(props: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return <select {...props} className={`${inputClass} ${props.className ?? ""}`} />;
}
