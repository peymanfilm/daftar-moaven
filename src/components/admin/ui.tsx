"use client";

// اجزای مشترک پنل مدیریت — تخت، توکن‌محور و RTL
//
// همهٔ رنگ‌ها از توکن‌های globals.css می‌آیند (بدون hex هاردکد، بدون گرادیان و
// بدون سایه — مطابق قواعد دائمی طراحی پروژه).
//
// گروه کنترل‌ها، جدول و کاشی‌ها به فایل‌های هم‌سایه جدا شده‌اند (فقط-جابه‌جایی،
// بدون تغییر رفتار): ui.controls.tsx، ui.table.tsx و ui.tiles.tsx — همهٔ نمادها
// همچنان از همین فایل صادر می‌شوند.

import { X } from "lucide-react";
import { pushBackHandler } from "@/lib/back-handler";
import { useEffect } from "react";

export { AdminButton, Badge, Field, inputClass, AdminInput, AdminTextarea, AdminSelect } from "./ui.controls";
export { TableWrap, Th, Td, AdminPagination } from "./ui.table";
export type { TileTone } from "./ui.tiles";
export { StatTile, SectionTitle, ShortcutTile, QuickTile, BentoTile } from "./ui.tiles";

export function AdminCard({
  children,
  className = "",
  ...rest
}: {
  children: React.ReactNode;
  className?: string;
} & React.ComponentProps<"section">) {
  return (
    <section className={`rounded-2xl border border-cborder bg-ccard ${className}`} {...rest}>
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
        <h2 className="text-[16px] font-extrabold">{title}</h2>
        {subtitle && <p className="mt-0.5 text-[13px] text-cmuted">{subtitle}</p>}
      </div>
      {action}
    </header>
  );
}

/** دیالوگ تخت — بدون سایه و بدون گرادیان */
export function AdminDialog({
  open,
  onClose,
  title,
  subtitle,
  children,
  wide,
  footer,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  wide?: boolean;
  /** نوار اقدامات ثابت زیر محتوای اسکرول‌شونده — دکمه‌های ثبت/انصراف همیشه دیده می‌مانند */
  footer?: React.ReactNode;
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
      <div className="fixed inset-0 bg-black/75" onClick={onClose} />
      <div
        className={`relative my-auto w-full ${wide ? "max-w-3xl 2xl:max-w-4xl" : "max-w-lg"} rounded-2xl border border-cborder bg-ccard-solid`}
      >
        <header className="flex items-start justify-between gap-3 border-b border-cborder px-4 py-3">
          <div className="min-w-0">
            <h3 className="text-[16px] font-extrabold">{title}</h3>
            {subtitle && <p className="mt-0.5 text-[13px] text-cmuted">{subtitle}</p>}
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
        {footer && (
          <div className="flex flex-wrap items-center justify-end gap-2 border-t border-cborder px-4 py-3">
            {footer}
          </div>
        )}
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
      <p className="text-[15px] font-bold text-csoft">{title}</p>
      {hint && <p className="text-[13px] text-cmuted">{hint}</p>}
    </div>
  );
}
