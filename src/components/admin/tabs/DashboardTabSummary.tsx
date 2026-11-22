"use client";

// تب «خلاصه» — شاخص‌های کلیدی و تصمیم‌های منتظر
// (از DashboardTab جدا شده — انتقال صرف JSX، بدون تغییر منطق)

import { AlertTriangle, Archive, ArrowUpRight, CalendarDays, ClipboardList } from "lucide-react";
import { SectionTitle, StatTile } from "../ui";
import { toFa } from "@/lib/format";
import type { AdminTabKey } from "../AdminShell";
import type { AdminStats } from "@/lib/admin-api";

export function DashboardTabSummary({
  stats,
  awaiting,
  decisions,
  onNavigate,
}: {
  stats: AdminStats;
  awaiting: number | undefined;
  decisions: { label: string; value: number; hint: string; tab: AdminTabKey; icon: React.ElementType; tone: string }[];
  onNavigate: (t: AdminTabKey) => void;
}) {
  return (
    <>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile
          label="تکالیف فعال"
          value={stats.assignments.active}
          hint={`${toFa(awaiting ?? 0)} در انتظار تصمیم`}
          icon={<ClipboardList size={16} />}
          tone="primary"
          onClick={() => onNavigate("assignments")}
        />
        <StatTile
          label="تأخیردار"
          value={stats.assignments.overdue}
          hint={`${toFa(stats.assignments.dueSoon)} مورد نزدیک مهلت`}
          icon={<AlertTriangle size={16} />}
          tone="danger"
          onClick={() => onNavigate("followups")}
        />
        <StatTile
          label="رویدادها پیش‌رو"
          value={stats.meetings.upcoming}
          hint={`${toFa(stats.meetings.today)} رویداد امروز`}
          icon={<CalendarDays size={16} />}
          tone="info"
          onClick={() => onNavigate("meetings")}
        />
        <StatTile
          label="بایگانی‌شده"
          value={stats.assignments.archived}
          hint={`${toFa(stats.assignments.total)} تکلیف ثبت‌شده`}
          icon={<Archive size={16} />}
          tone="success"
          onClick={() => onNavigate("assignments")}
        />
      </div>

      {/* تصمیم‌های منتظر — فقط وقتی چیزی نوبت ماست نمایش داده می‌شود */}
      {decisions.length > 0 && (
        <section>
          <SectionTitle
            title="تصمیم‌های منتظر"
            subtitle="مواردی که نوبت اقدام شماست — با کلیک به فهرست مرتبط بروید"
          />
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {decisions.map((d) => {
              const Icon = d.icon;
              return (
                <button
                  key={d.label}
                  type="button"
                  onClick={() => onNavigate(d.tab)}
                  className="group flex cursor-pointer items-center gap-3 rounded-2xl border border-cborder bg-ccard px-4 py-3 text-right transition-colors hover:border-cprimary/50"
                  aria-label={`${d.label}: ${toFa(d.value)} مورد — ${d.hint}`}
                >
                  <span
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
                    style={{ background: `color-mix(in srgb, ${d.tone} 12%, transparent)`, color: d.tone }}
                    aria-hidden
                  >
                    <Icon size={18} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="num block text-[22px] font-black leading-tight" style={{ color: d.tone }}>
                      {toFa(d.value)}
                    </span>
                    <span className="block truncate text-[12.5px] font-bold text-ctext">
                      {d.label}
                      <span className="mr-1 font-semibold text-cmuted"> — {d.hint}</span>
                    </span>
                  </span>
                  <ArrowUpRight
                    size={15}
                    className="shrink-0 text-cmuted transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
                    aria-hidden
                  />
                </button>
              );
            })}
          </div>
        </section>
      )}
    </>
  );
}
