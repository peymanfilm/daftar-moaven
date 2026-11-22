"use client";

// اجزای رابط فهرست رویدادها — از MeetingsTab جدا شده (طرح تقسیم، ردیف ۶)
import { X } from "lucide-react";
import { toFa } from "@/lib/format";
import { AdminButton } from "../ui";
export function Pagination({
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
  const pages = Math.max(1, Math.ceil(total / pageSize));
  if (pages <= 1) return null;
  const from = (page - 1) * pageSize + 1;
  const to = Math.min(page * pageSize, total);
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-cborder px-4 py-3">
      <p className="text-[12.5px] font-semibold text-cmuted">
        نمایش <span className="num font-extrabold text-csoft">{toFa(from)}</span> تا{" "}
        <span className="num font-extrabold text-csoft">{toFa(to)}</span> از{" "}
        <span className="num font-extrabold text-csoft">{toFa(total)}</span> رویداد
      </p>
      <div className="flex items-center gap-1.5">
        <AdminButton disabled={page <= 1} onClick={() => onPageChange(page - 1)}>
          قبلی
        </AdminButton>
        <span className="num rounded-lg border border-cborder bg-ccard2 px-2.5 py-1.5 text-[12.5px] font-extrabold text-csoft">
          {toFa(page)} / {toFa(pages)}
        </span>
        <AdminButton disabled={page >= pages} onClick={() => onPageChange(page + 1)}>
          بعدی
        </AdminButton>
      </div>
    </div>
  );
}

/** رنگ معنایی کاشی‌های آمار — فقط از توکن‌ها */
const COUNT_TONE = {
  neutral: "var(--text-soft)",
  warn: "var(--warn)",
  success: "var(--success)",
  danger: "var(--danger)",
} as const;

/** کاشی آمار/فیلتر وضعیت — عدد بزرگ، برچسب آرام و نقطهٔ رنگی */
export function CountTile({
  selected,
  count,
  label,
  tone,
  onClick,
}: {
  selected: boolean;
  count: number;
  label: string;
  tone: keyof typeof COUNT_TONE;
  onClick: () => void;
}) {
  const color = COUNT_TONE[tone];
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      style={
        selected
          ? undefined
          : {
              background: `color-mix(in srgb, ${color} 6%, transparent)`,
              borderColor: `color-mix(in srgb, ${color} 22%, transparent)`,
            }
      }
      className={
        "flex min-h-[64px] flex-col items-start justify-center rounded-xl border px-3 py-2 text-right transition-colors " +
        (selected ? "border-cprimary bg-cprimary-soft" : "border-cborder bg-ccard2 hover:border-cprimary/40")
      }
    >
      <span
        className="num text-[22px] font-black leading-none"
        style={{ color: selected ? "var(--primary)" : color }}
      >
        {toFa(count)}
      </span>
      <span className="mt-1 flex items-center gap-1.5 text-[12px] font-bold text-cmuted">
        <span className="h-1.5 w-1.5 rounded-full" style={{ background: color }} aria-hidden />
        {label}
      </span>
    </button>
  );
}

/** چیپ فیلتر فعال — قابل حذف، تا کاربر بداند چرا فهرست کوتاه است */
export function FilterChip({ label, onClear }: { label: string; onClear: () => void }) {
  return (
    <span className="inline-flex max-w-full items-center gap-1 rounded-full border border-cborder bg-ccard2 py-0.5 pl-1 pr-2.5 text-[12px] font-bold text-csoft">
      <span className="truncate">{label}</span>
      <button
        type="button"
        onClick={onClear}
        className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-cmuted transition-colors hover:bg-ccard hover:text-cdanger"
        aria-label={`حذف فیلتر ${label}`}
      >
        <X size={11} aria-hidden />
      </button>
    </span>
  );
}

/** دکمهٔ آیکونی ردیف — کم‌نویز، با tooltip و برچسب دسترس‌پذیر */
export function RowAction({
  label,
  onClick,
  tone = "default",
  children,
}: {
  label: string;
  onClick: () => void;
  tone?: "default" | "success" | "danger";
  children: React.ReactNode;
}) {
  const tones = {
    default: "text-cmuted hover:bg-cprimary-soft hover:text-cprimary",
    success: "text-cmuted hover:bg-csuccess/10 hover:text-csuccess",
    danger: "text-cmuted hover:bg-cdanger/10 hover:text-cdanger",
  } as const;
  return (
    <button
      type="button"
      onClick={onClick}
      title={label}
      aria-label={label}
      className={"flex h-11 w-11 items-center justify-center rounded-xl transition-colors " + tones[tone]}
    >
      {children}
    </button>
  );
}
