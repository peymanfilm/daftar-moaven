"use client";

// اجزای مشترک پنل مدیریت — تخت، توکن‌محور و RTL
//
// همهٔ رنگ‌ها از توکن‌های globals.css می‌آیند (بدون hex هاردکد، بدون گرادیان و
// بدون سایه — مطابق قواعد دائمی طراحی پروژه).

import { X, Loader2 } from "lucide-react";
import { pushBackHandler } from "@/lib/back-handler";
import { useEffect } from "react";

export function AdminCard({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={`rounded-2xl border border-cborder bg-ccard ${className}`}>
      {children}
    </section>
  );
}

export function CardHeader({
  title,
  subtitle,
  action,
}: {
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
}) {
  return (
    <header className="flex flex-wrap items-center justify-between gap-3 border-b border-cborder px-4 py-3">
      <div className="min-w-0">
        <h2 className="text-[14px] font-extrabold">{title}</h2>
        {subtitle && <p className="mt-0.5 text-[11px] text-cmuted">{subtitle}</p>}
      </div>
      {action}
    </header>
  );
}

type ButtonTone = "primary" | "ghost" | "danger";

export function AdminButton({
  children,
  onClick,
  tone = "ghost",
  disabled,
  busy,
  type = "button",
  className = "",
}: {
  children: React.ReactNode;
  onClick?: () => void;
  tone?: ButtonTone;
  disabled?: boolean;
  busy?: boolean;
  type?: "button" | "submit";
  className?: string;
}) {
  const tones: Record<ButtonTone, string> = {
    primary: "bg-cprimary text-white hover:opacity-90",
    ghost: "border border-cborder bg-ccard2 text-csoft hover:border-cprimary/50 hover:text-cprimary",
    danger: "border border-cdanger/40 bg-cdanger/10 text-cdanger hover:bg-cdanger/15",
  };
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled || busy}
      className={`inline-flex items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-[12px] font-bold transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${tones[tone]} ${className}`}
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
    <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-bold ${tones[tone]}`}>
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
      <span className="mb-1.5 block text-[11px] font-bold text-csoft">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-[10px] text-cmuted">{hint}</span>}
    </label>
  );
}

export const inputClass =
  "w-full rounded-xl border border-cborder bg-ccard2 px-3 py-2.5 text-[12.5px] font-semibold text-ctext outline-none transition-colors placeholder:text-cmuted/70 focus:border-cprimary/60";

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

/** دیالوگ تخت — بدون سایه و بدون گرادیان */
export function AdminDialog({
  open,
  onClose,
  title,
  subtitle,
  children,
  wide,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  wide?: boolean;
}) {
  // دکمهٔ بازگشت اندروید: اول دیالوگ باز بسته می‌شود
  useEffect(() => {
    if (!open) return;
    return pushBackHandler(() => {
      onClose();
      return true;
    });
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto p-4 sm:items-center" role="dialog" aria-modal>
      <div className="fixed inset-0 bg-black/60" onClick={onClose} />
      <div
        className={`relative my-auto w-full ${wide ? "max-w-3xl" : "max-w-lg"} rounded-2xl border border-cborder bg-ccard`}
      >
        <header className="flex items-start justify-between gap-3 border-b border-cborder px-4 py-3">
          <div className="min-w-0">
            <h3 className="text-[14px] font-extrabold">{title}</h3>
            {subtitle && <p className="mt-0.5 text-[11px] text-cmuted">{subtitle}</p>}
          </div>
          <button
            onClick={onClose}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-cborder bg-ccard2 text-cmuted transition-colors hover:text-ctext"
            aria-label="بستن"
          >
            <X size={15} />
          </button>
        </header>
        <div className="slim-scroll max-h-[70dvh] overflow-y-auto px-4 py-4">{children}</div>
      </div>
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  hint,
}: {
  icon: React.ReactNode;
  title: string;
  hint?: string;
}) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 px-4 py-12 text-center">
      <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-ccard2 text-cmuted">
        {icon}
      </span>
      <p className="text-[13px] font-bold text-csoft">{title}</p>
      {hint && <p className="text-[11px] text-cmuted">{hint}</p>}
    </div>
  );
}

/** پوستهٔ جدول — اسکرول افقی روی صفحه‌های باریک */
export function TableWrap({ children }: { children: React.ReactNode }) {
  return (
    <div className="slim-scroll overflow-x-auto">
      <table className="w-full min-w-[640px] border-collapse text-right">{children}</table>
    </div>
  );
}

export function Th({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return (
    <th
      className={`border-b border-cborder px-3 py-2.5 text-[11px] font-bold whitespace-nowrap text-cmuted ${className}`}
    >
      {children}
    </th>
  );
}

export function Td({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return (
    <td className={`border-b border-cborder/60 px-3 py-2.5 text-[12px] font-semibold align-middle ${className}`}>
      {children}
    </td>
  );
}

export function AdminPagination({
  page,
  pageSize,
  total,
  onPageChange,
}: {
  page: number;
  pageSize: number;
  total: number;
  onPageChange: (p: number) => void;
}) {
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  const safePage = Math.min(page, pageCount);
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-cborder px-4 py-3">
      <p className="text-[11px] text-cmuted">
        تعداد: {total} مورد — صفحه {safePage} از {pageCount}
      </p>
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => onPageChange(Math.max(1, safePage - 1))}
          disabled={safePage <= 1}
          className="flex h-8 w-8 items-center justify-center rounded-lg border border-cborder bg-ccard2 text-csoft transition-colors hover:text-cprimary disabled:opacity-40"
          aria-label="صفحه قبل"
        >
          «
        </button>
        {Array.from({ length: Math.min(5, pageCount) }, (_, i) => {
          let p = i + 1;
          if (pageCount > 5) {
            const start = Math.max(1, Math.min(safePage - 2, pageCount - 4));
            p = start + i;
          }
          return (
            <button
              key={p}
              type="button"
              onClick={() => onPageChange(p)}
              className={`min-w-[32px] rounded-lg px-2 py-1 text-[11px] font-bold transition-colors ${
                safePage === p
                  ? "bg-cprimary text-white"
                  : "border border-cborder bg-ccard2 text-csoft hover:text-cprimary"
              }`}
            >
              {p}
            </button>
          );
        })}
        <button
          type="button"
          onClick={() => onPageChange(Math.min(pageCount, safePage + 1))}
          disabled={safePage >= pageCount}
          className="flex h-8 w-8 items-center justify-center rounded-lg border border-cborder bg-ccard2 text-csoft transition-colors hover:text-cprimary disabled:opacity-40"
          aria-label="صفحه بعد"
        >
          »
        </button>
      </div>
    </div>
  );
}