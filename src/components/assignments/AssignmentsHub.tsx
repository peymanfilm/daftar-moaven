"use client";

// هاب مدیریتی صفحهٔ «تکالیف» — جدا شده از AssignmentsScreen.tsx (فقط انتقال کد، بدون تغییر منطق)
// وضعیت و هندلرها در کامپوننت اصلی می‌مانند؛ این بخش فقط نمایش است.

import { BarChart3, ChevronLeft, ClipboardList, FileText, Inbox } from "lucide-react";
import { usePersonLookup } from "@/hooks/use-people";
import { toFa } from "@/lib/format";
import { chipToneClass } from "./shared";
import type { AssignmentCat } from "@/lib/url-route";

export function AssignmentsHub({
  tiles,
  summaryRows,
  dgTop,
  onOpenTile,
  onOpenDg,
  onOpenReport,
  onOpenActive,
  onOpenArchive,
  isOffice,
  approvalsCount,
}: {
  tiles: { key: AssignmentCat; label: string; icon: typeof FileText; m: { open: number; late: number; completed: number } }[];
  summaryRows: { key: string; icon: typeof FileText; label: string; count: number; tone: "danger" | "warn" | "primary" | "muted"; go: () => void }[];
  dgTop: { id: string; total: number; open: number; late: number; latePct: number | null }[];
  onOpenTile: (cat: AssignmentCat) => void;
  onOpenDg: (id: string) => void;
  onOpenReport: () => void;
  onOpenActive: () => void;
  onOpenArchive: () => void;
  isOffice: boolean;
  approvalsCount: number;
}) {
  const personById = usePersonLookup();
  // خلوت‌سازی: ردیف‌های صفر از «نیازمند توجه» حذف می‌شوند تا فقط موارد واقعی دیده شود
  const attentionRows = summaryRows.filter((r) => r.count > 0);
  return (
    <div>
      {/* ۴ کاشی اصلی — هر کاشی: عنوان + دو شاخص واقعی؛ بدون دکمه و فهرست */}
      <div className="grid grid-cols-2 gap-2.5" role="list" aria-label="انواع تکالیف">
        {tiles.map((t) => {
          const Icon = t.icon;
          const hasLate = t.m.late > 0;
          return (
            <button
              key={t.key}
              role="listitem"
              onClick={() => onOpenTile(t.key)}
              className="rounded-2xl border border-cborder bg-ccard2 p-3.5 text-right transition-all active:scale-[0.97] hover:border-cprimary/40"
              aria-label={`${t.label} — باز: ${t.m.open}، تأخیر: ${t.m.late}`}
            >
              <div className="flex items-center gap-2">
                <span
                  className={
                    "flex h-8 w-8 shrink-0 items-center justify-center rounded-lg " +
                    (hasLate ? "bg-cdanger/10 text-cdanger" : "bg-cprimary-soft text-cprimary")
                  }
                >
                  <Icon size={17} aria-hidden />
                </span>
                <span className="min-w-0 flex-1 text-[12px] font-extrabold leading-5">{t.label}</span>
              </div>
              <div className="mt-2.5 flex items-baseline gap-3">
                <span className="flex items-baseline gap-1">
                  <span className="num text-[21px] font-extrabold leading-none text-ctext">{toFa(t.m.open)}</span>
                  <span className="text-[11px] font-bold text-cmuted">باز</span>
                </span>
                <span className="flex items-baseline gap-1">
                  <span className={"num text-[21px] font-extrabold leading-none " + (hasLate ? "text-cdanger" : "text-cmuted/60")}>
                    {toFa(t.m.late)}
                  </span>
                  <span className="text-[11px] font-bold text-cmuted">تأخیر</span>
                </span>
              </div>
            </button>
          );
        })}
      </div>

      {/* خلاصهٔ مدیریتی — نیازمند توجه */}
      <section className="mt-4" aria-labelledby="hub-attention">
        <h2 id="hub-attention" className="px-1 text-[13.5px] font-extrabold text-csoft">
          نیازمند توجه
        </h2>
        {attentionRows.length === 0 ? (
          <p className="mt-2 flex items-center gap-2 rounded-2xl border border-cborder bg-ccard2 px-3.5 py-3 text-[12.5px] font-bold text-cmuted">
            <Inbox size={15} aria-hidden />
            همه مرتب است — مورد فوری‌ای نیست
          </p>
        ) : (
        <div className="mt-2 overflow-hidden rounded-2xl border border-cborder bg-ccard2">
          {attentionRows.map((r, i) => {
            const Icon = r.icon;
            const zero = r.count === 0;
            return (
              <button
                key={r.key}
                onClick={r.go}
                className={
                  "flex min-h-[48px] w-full items-center gap-2.5 px-3.5 py-2.5 text-right transition-colors hover:bg-ccard " +
                  (i > 0 ? "border-t border-cborder/60" : "")
                }
              >
                <span
                  className={"flex h-7 w-7 shrink-0 items-center justify-center rounded-lg " + (zero ? "bg-cmuted/10 text-cmuted" : chipToneClass(r.tone))}
                >
                  <Icon size={14} aria-hidden />
                </span>
                <span className={"min-w-0 flex-1 truncate text-[13px] font-bold " + (zero ? "text-cmuted" : "text-ctext")}>
                  {r.label}
                </span>
                <span className={"num shrink-0 text-[15px] font-extrabold " + (zero ? "text-cmuted/50" : toneColor(r.tone))}>
                  {toFa(r.count)}
                </span>
                <ChevronLeft size={15} className="shrink-0 text-cmuted" aria-hidden />
              </button>
            );
          })}
        </div>
        )}
      </section>

      {/* وضعیت مدیرکل‌ها — خلاصهٔ ۳ ردیف برتر بر اساس تأخیر */}
      <section className="mt-4" aria-labelledby="hub-dg">
        <div className="flex items-center justify-between px-1">
          <h2 id="hub-dg" className="text-[13.5px] font-extrabold text-csoft">
            وضعیت مدیرکل‌ها
          </h2>
          <button
            onClick={onOpenReport}
            className="flex min-h-[32px] items-center gap-1 rounded-full px-2 text-[12px] font-bold text-cprimary transition-colors hover:bg-cprimary-soft"
          >
            <BarChart3 size={13} aria-hidden />
            گزارش کامل
          </button>
        </div>
        {dgTop.length === 0 ? (
          <p className="mt-2 rounded-2xl border border-cborder bg-ccard2 px-3.5 py-4 text-center text-[12.5px] text-cmuted">
            هنوز تکلیفی ثبت نشده است
          </p>
        ) : (
          <div className="mt-2 overflow-hidden rounded-2xl border border-cborder bg-ccard2">
            {dgTop.map((d, i) => {
              const p = personById(d.id);
              return (
                <button
                  key={d.id}
                  onClick={() => onOpenDg(d.id)}
                  className={
                    "flex min-h-[44px] w-full items-center gap-2 px-3.5 py-2 text-right transition-colors hover:bg-ccard " +
                    (i > 0 ? "border-t border-cborder/60" : "")
                  }
                  aria-label={`تکالیف ${p.name} — باز: ${d.open}، تأخیر: ${d.late}`}
                >
                  <span className="min-w-0 flex-1 truncate text-[12.5px] font-bold text-ctext">{p.name}</span>
                  <span className="num shrink-0 rounded-full bg-cmuted/10 px-2 py-0.5 text-[11px] font-bold text-cmuted">
                    باز {toFa(d.open)}
                  </span>
                  <span
                    className={
                      "num shrink-0 rounded-full px-2 py-0.5 text-[11px] font-bold " +
                      (d.late > 0 ? "bg-cdanger/10 text-cdanger" : "bg-csuccess/10 text-csuccess")
                    }
                  >
                    تأخیر {toFa(d.late)}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* مسیرهای ثانویه — یک لمس تا هر نما */}
      <section className="mt-4" aria-label="نماهای دیگر">
        <div className="grid grid-cols-3 gap-2">
          <button
            onClick={onOpenActive}
            className="flex min-h-[52px] flex-col items-center justify-center gap-1 rounded-2xl border border-cborder bg-ccard2 py-2.5 text-[12px] font-bold text-csoft transition-all active:scale-[0.97] hover:border-cprimary/40"
          >
            <Inbox size={17} aria-hidden />
            کارتابل فعال
          </button>
          <button
            onClick={onOpenReport}
            className="flex min-h-[52px] flex-col items-center justify-center gap-1 rounded-2xl border border-cborder bg-ccard2 py-2.5 text-[12px] font-bold text-csoft transition-all active:scale-[0.97] hover:border-cprimary/40"
          >
            <BarChart3 size={17} aria-hidden />
            گزارش مدیریت
          </button>
          <button
            onClick={onOpenArchive}
            className="flex min-h-[52px] flex-col items-center justify-center gap-1 rounded-2xl border border-cborder bg-ccard2 py-2.5 text-[12px] font-bold text-csoft transition-all active:scale-[0.97] hover:border-cprimary/40"
          >
            <ClipboardList size={17} aria-hidden />
            آرشیو
          </button>
        </div>
        {!isOffice && approvalsCount > 0 && (
          <p className="mt-2 px-1 text-center text-[11.5px] text-cmuted">
            {toFa(approvalsCount)} تکلیف در انتظار تصمیم دفتر است
          </p>
        )}
      </section>
    </div>
  );
}

function toneColor(tone: "danger" | "warn" | "primary" | "muted"): string {
  switch (tone) {
    case "danger":
      return "text-cdanger";
    case "warn":
      return "text-cwarn";
    case "primary":
      return "text-cprimary";
    default:
      return "text-cmuted/50";
  }
}
