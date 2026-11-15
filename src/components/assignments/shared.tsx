"use client";

// اجزای مشترک فهرست تکالیف — الگوی واحد برای چهار صفحهٔ اختصاصی
//
// هدف: کاهش شلوغی و یکدستی. هر ردیف فقط اطلاعات با اولویت بالا را مستقیم نشان
// می‌دهد (موضوع، مسئول، وضعیت، مهلت، آخرین اقدام) و جزئیات با لمس ردیف باز
// می‌شود. در دسکتاپ (md+) جدول فشرده و در موبایل کارت خلاصه.
// طراحی تخت با توکن‌های تم — بدون گرادیان و رنگ hard-code.

import type { ReactNode } from "react";
import { Download, Layers, LayoutList, Search, Table2, X } from "lucide-react";
import { toFa } from "@/lib/format";
import { Avatar } from "@/components/app/Avatar";
import type { Person } from "@/lib/types";

// ---------------- چیپ وضعیت ----------------

export type ChipTone = "late" | "soon" | "ok" | "warn" | "success" | "danger" | "muted" | "primary";

/** کلاس چیپ برای هر لحن — همیشه همراه متن/نماد استفاده می‌شود (رنگ تنها کافی نیست) */
export function chipToneClass(tone: ChipTone): string {
  switch (tone) {
    case "late":
    case "danger":
      return "bg-cdanger/10 text-cdanger";
    case "soon":
    case "warn":
      return "bg-cwarn/10 text-cwarn";
    case "ok":
    case "success":
      return "bg-csuccess/10 text-csuccess";
    case "primary":
      return "bg-cprimary-soft text-cprimary";
    default:
      return "bg-cmuted/10 text-cmuted";
  }
}

export function StatusChip({ label, tone }: { label: string; tone: ChipTone }) {
  return (
    <span className={"shrink-0 rounded-full px-2 py-0.5 text-[11.5px] font-bold " + chipToneClass(tone)}>
      {label}
    </span>
  );
}

// ---------------- چیپ شاخص قابل‌کلیک (KPI) ----------------

export function KpiChip({
  label,
  count,
  tone = "muted",
  selected,
  onClick,
}: {
  label: string;
  count: number;
  tone?: ChipTone;
  selected?: boolean;
  onClick?: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={!!selected}
      className={
        "flex min-h-[44px] shrink-0 items-center gap-2 rounded-xl border px-3 py-2 text-right transition-all active:scale-[0.97] " +
        (selected
          ? "border-cprimary bg-cprimary-soft"
          : "border-cborder bg-ccard2 hover:border-cprimary/40")
      }
    >
      <span className={"num text-[17px] font-extrabold leading-none " + (selected ? "text-cprimary" : toneTextColor(tone))}>
        {toFa(count)}
      </span>
      <span className="text-[12.5px] font-bold leading-4 text-cmuted">{label}</span>
    </button>
  );
}

function toneTextColor(tone: ChipTone): string {
  switch (tone) {
    case "late":
    case "danger":
      return "text-cdanger";
    case "soon":
    case "warn":
      return "text-cwarn";
    case "ok":
    case "success":
      return "text-csuccess";
    case "primary":
      return "text-cprimary";
    default:
      return "text-ctext";
  }
}

// ---------------- جستجوی فشرده با دکمهٔ پاک‌کردن ----------------

export function SearchInput({
  value,
  onChange,
  placeholder,
  label,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
  label: string;
}) {
  return (
    <div className="relative">
      <Search size={15} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-cmuted" aria-hidden />
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={label}
        enterKeyHint="search"
        className="h-10 w-full rounded-xl border border-cborder bg-ccard2 pr-9 pl-9 text-[13.5px] outline-none placeholder:text-cmuted focus:border-cprimary/60 [&::-webkit-search-cancel-button]:hidden"
      />
      {value && (
        <button
          type="button"
          onClick={() => onChange("")}
          aria-label="پاک‌کردن جستجو"
          className="absolute left-2 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full text-cmuted transition-colors hover:bg-cmuted/10 hover:text-ctext"
        >
          <X size={13} aria-hidden />
        </button>
      )}
    </div>
  );
}

// ---------------- نوار ابزار فهرست (نما + خروجی) ----------------

/** نمای فهرست — «plans» فقط در پنل مصوبات (طرح‌ها) فعال می‌شود */
export type ListView = "cards" | "table" | "plans";

export function ListToolbar({
  view,
  onViewChange,
  onExport,
  canExport,
  resultCount,
  showPlans,
  onPlansView,
}: {
  view: ListView;
  onViewChange: (v: Exclude<ListView, "plans">) => void;
  /** فعال‌سازی نمای «طرح‌ها» — فقط پنل مصوبات می‌فرستد */
  onPlansView?: () => void;
  onExport?: () => void;
  canExport?: boolean;
  resultCount: number;
  /** نمایش دکمهٔ نمای «طرح‌ها» — فازبندی تجمیعی طرح‌های مصوبات */
  showPlans?: boolean;
}) {
  return (
    <div className="flex items-center gap-1.5 pb-1">
      <span className="num text-[12px] font-bold text-cmuted">{toFa(resultCount)} مورد</span>
      <div className="ms-auto flex items-center gap-1">
        <button
          type="button"
          onClick={() => onViewChange("cards")}
          aria-pressed={view === "cards"}
          aria-label="نمای کارت"
          className={
            "flex h-8 w-8 items-center justify-center rounded-lg border transition-colors " +
            (view === "cards" ? "border-cprimary bg-cprimary-soft text-cprimary" : "border-cborder bg-ccard2 text-cmuted")
          }
        >
          <LayoutList size={14} aria-hidden />
        </button>
        <button
          type="button"
          onClick={() => onViewChange("table")}
          aria-pressed={view === "table"}
          aria-label="نمای جدولی"
          className={
            "flex h-8 w-8 items-center justify-center rounded-lg border transition-colors " +
            (view === "table" ? "border-cprimary bg-cprimary-soft text-cprimary" : "border-cborder bg-ccard2 text-cmuted")
          }
        >
          <Table2 size={14} aria-hidden />
        </button>
        {showPlans && onPlansView && (
          <button
            type="button"
            onClick={onPlansView}
            aria-pressed={view === "plans"}
            aria-label="نمای طرح‌ها — فازبندی تجمیعی"
            className={
              "flex h-8 items-center gap-1 rounded-lg border px-2 text-[11.5px] font-bold transition-colors " +
              (view === "plans" ? "border-cprimary bg-cprimary-soft text-cprimary" : "border-cborder bg-ccard2 text-cmuted")
            }
          >
            <Layers size={14} aria-hidden />
            طرح‌ها
          </button>
        )}
        {onExport && (
          <button
            type="button"
            onClick={onExport}
            disabled={!canExport}
            aria-label="خروجی CSV"
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-cborder bg-ccard2 text-cmuted transition-colors hover:text-cprimary disabled:opacity-40"
          >
            <Download size={14} aria-hidden />
          </button>
        )}
      </div>
    </div>
  );
}

// ---------------- ردیف فهرست (کارت موبایل + جدول دسکتاپ) ----------------

export interface AssignmentRowSpec {
  id: string;
  title: string;
  /** خط توضیح نوع‌محور: فرستنده→گیرنده / مرجع تصویب / صادرکننده / شماره */
  meta?: string;
  /** برچسب کوتاه کنار عنوان (شماره نامه/اندیکاتور) */
  badge?: string;
  /** شرح اقدام مورد انتظار معاونت — تا دو خط در کارت لیست دیده می‌شود */
  action?: string;
  dg: Person;
  /** تعداد کل مجریان — بیش از یکی یعنی تکلیف چندمجری و چیپ «+N مجری» نمایش داده می‌شود */
  execCount?: number;
  ccCount: number;
  /** وضعیت اصلی نوع‌محور */
  statusLabel: string;
  statusTone: ChipTone;
  /** مهلت به متن فارسی */
  deadlineText: string;
  deadlineTone: "ok" | "soon" | "late";
  progress: number;
  /** آخرین اقدام/پاسخ ثبت‌شده — اگر داده باشد */
  lastAction?: string;
  /** چیپ‌های کوچک اضافه (مثل شمارش رؤیت ابلاغیه) */
  extraChips?: { label: string; tone: ChipTone }[];
  /** عمل مستقیم پرتکرار روی ردیف — حداکثر دو دکمه؛ بقیه در جزئیات */
  rowActions?: { label: string; onClick: () => void; tone?: "primary" | "success" | "danger" }[];
}

export function AssignmentList({
  rows,
  view,
  onOpenDetail,
  columns,
  emptyState,
}: {
  rows: AssignmentRowSpec[];
  view: "cards" | "table";
  onOpenDetail: (id: string) => void;
  /** ستون‌های اضافی جدول دسکتاپ (مثل فرستنده/گیرنده) */
  columns?: { key: string; label: string; render: (r: AssignmentRowSpec) => ReactNode }[];
  emptyState: ReactNode;
}) {
  if (rows.length === 0) return <>{emptyState}</>;
  if (view === "table") {
    return <Table rows={rows} onOpenDetail={onOpenDetail} columns={columns} />;
  }
  return (
    <div className="space-y-2 pt-1">
      {rows.map((r) => (
        <RowCard key={r.id} row={r} onOpenDetail={onOpenDetail} />
      ))}
    </div>
  );
}

function RowCard({ row, onOpenDetail }: { row: AssignmentRowSpec; onOpenDetail: (id: string) => void }) {
  return (
    <div className="relative overflow-hidden rounded-2xl border border-cborder bg-ccard2 text-right transition-transform active:scale-[0.985]">
      <button type="button" onClick={() => onOpenDetail(row.id)} className="block w-full p-3.5 pl-4 text-right" aria-label={`جزئیات ${row.title}`}>
        <div className="flex items-start justify-between gap-2">
          <h3 className="min-w-0 text-[15.5px] font-bold leading-6">{row.title}</h3>
          {row.badge && (
            <span className="num shrink-0 rounded-full bg-ccard px-2 py-0.5 text-[11px] font-bold text-cmuted">{row.badge}</span>
          )}
        </div>
        {row.meta && <p className="mt-1 truncate text-[12.5px] text-cmuted">{row.meta}</p>}
        {row.action && (
          <p className="mt-1.5 line-clamp-2 text-[12.5px] leading-[1.55] text-csoft" title={row.action}>
            <span className="font-bold text-cprimary">اقدام مورد انتظار: </span>
            {row.action}
          </p>
        )}

        <div className="mt-2 flex items-center gap-1.5">
          <Avatar name={row.dg.name} color={row.dg.color} src={row.dg.photo} size={20} />
          <span className="min-w-0 flex-1 truncate text-[12.5px] text-cmuted">{row.dg.name}</span>
          {row.execCount !== undefined && row.execCount > 1 && (
            <span className="num shrink-0 rounded-full bg-cprimary-soft px-2 py-0.5 text-[11px] font-bold text-cprimary">
              +{toFa(row.execCount - 1)} مجری
            </span>
          )}
          {row.ccCount > 0 && <span className="num shrink-0 text-[11.5px] text-cmuted">+{toFa(row.ccCount)}</span>}
        </div>

        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          <StatusChip label={row.statusLabel} tone={row.statusTone} />
          <span className={"num rounded-full px-2 py-0.5 text-[11.5px] font-bold " + chipToneClass(row.deadlineTone === "ok" ? "ok" : row.deadlineTone === "soon" ? "soon" : "late")}>
            {row.deadlineText}
          </span>
          {row.extraChips?.map((c) => (
            <StatusChip key={c.label} label={c.label} tone={c.tone} />
          ))}
        </div>

        {row.progress > 0 && (
          <div className="mt-2 flex items-center gap-2">
            <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-cmuted/20">
              <span className="block h-full rounded-full bg-cprimary" style={{ width: `${Math.min(100, Math.max(0, row.progress))}%` }} />
            </span>
            <span className="num shrink-0 text-[11.5px] font-bold text-csoft">٪{toFa(row.progress)}</span>
          </div>
        )}

        {row.lastAction && (
          <p className="mt-2 truncate border-t border-cborder/60 pt-2 text-[12px] text-cmuted" title={row.lastAction}>
            <span className="font-bold text-csoft">آخرین اقدام: </span>
            {row.lastAction}
          </p>
        )}
      </button>
      {row.rowActions && row.rowActions.length > 0 && (
        <div className="flex gap-2 border-t border-cborder/60 px-3.5 py-2">
          {row.rowActions.map((act) => (
            <button
              key={act.label}
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                act.onClick();
              }}
              className={
                "min-h-[38px] flex-1 rounded-lg border text-[12.5px] font-bold transition-colors " +
                (act.tone === "danger"
                  ? "border-cdanger/50 bg-cdanger/5 text-cdanger hover:bg-cdanger/10"
                  : act.tone === "success"
                    ? "border-csuccess/50 bg-csuccess/10 text-csuccess hover:bg-csuccess/20"
                    : "border-cprimary/50 bg-cprimary-soft text-cprimary hover:bg-cprimary/20")
              }
            >
              {act.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function Table({
  rows,
  onOpenDetail,
  columns,
}: {
  rows: AssignmentRowSpec[];
  onOpenDetail: (id: string) => void;
  columns?: { key: string; label: string; render: (r: AssignmentRowSpec) => ReactNode }[];
}) {
  return (
    <div className="slim-scroll mt-1 overflow-x-auto rounded-2xl border border-cborder bg-ccard2">
      <table className="w-full min-w-[640px] border-collapse text-right text-[12.5px]">
        <thead>
          <tr className="border-b border-cborder bg-ccard text-[11.5px] text-cmuted">
            <th className="px-2.5 py-2 font-bold">موضوع</th>
            <th className="px-2.5 py-2 font-bold">مسئول</th>
            {columns?.map((c) => (
              <th key={c.key} className="px-2.5 py-2 font-bold">{c.label}</th>
            ))}
            <th className="px-2.5 py-2 font-bold">وضعیت</th>
            <th className="px-2.5 py-2 font-bold">مهلت</th>
            <th className="px-2.5 py-2 font-bold">آخرین اقدام</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr
              key={r.id}
              onClick={() => onOpenDetail(r.id)}
              className="cursor-pointer border-b border-cborder/50 transition-colors last:border-b-0 hover:bg-ccard"
            >
              <td className="max-w-[220px] px-2.5 py-2">
                <span className="block truncate font-semibold">{r.title}</span>
                {r.action && (
                  <span className="mt-0.5 block truncate text-[11.5px] text-cmuted" title={r.action}>
                    <span className="font-bold text-cprimary/90">اقدام مورد انتظار: </span>
                    {r.action}
                  </span>
                )}
                {r.badge && <span className="num text-[10.5px] text-cmuted">{r.badge}</span>}
              </td>
              <td className="whitespace-nowrap px-2.5 py-2 text-cmuted">{r.dg.name}</td>
              {columns?.map((c) => (
                <td key={c.key} className="px-2.5 py-2">{c.render(r)}</td>
              ))}
              <td className="px-2.5 py-2">
                <StatusChip label={r.statusLabel} tone={r.statusTone} />
              </td>
              <td className={"num whitespace-nowrap px-2.5 py-2 font-bold " + (r.deadlineTone === "late" ? "text-cdanger" : r.deadlineTone === "soon" ? "text-cwarn" : "text-cmuted")}>
                {r.deadlineText}
              </td>
              <td className="max-w-[160px] px-2.5 py-2">
                <span className="block truncate text-cmuted" title={r.lastAction || ""}>{r.lastAction || "—"}</span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// ---------------- حالت خالی / بی‌نتیجه ----------------

export function ListEmptyState({
  icon,
  title,
  hint,
}: {
  icon: ReactNode;
  title: string;
  hint?: string;
}) {
  return (
    <div className="flex flex-col items-center gap-3 py-12 text-center">
      <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-ccard2 text-cmuted">{icon}</span>
      <p className="text-[14px] font-bold text-csoft">{title}</p>
      {hint && <p className="max-w-[280px] text-[12.5px] leading-5 text-cmuted">{hint}</p>}
    </div>
  );
}
