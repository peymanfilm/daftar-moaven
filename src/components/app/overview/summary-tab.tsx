"use client";

// تب «خلاصه» داشبورد موبایل — از OverviewScreen جدا شده (طرح تقسیم).
// فقط نمایش است؛ داده‌ها و کنش‌ها از مؤلفهٔ اصلی با همان نام‌های محلی قبلی می‌آیند.

import { CalendarDays, ChevronLeft, Timer } from "lucide-react";
import { toFa } from "@/lib/format";
import type { Meeting } from "@/lib/types";
import type { Tab } from "../BottomNav";
import { C, tonal } from "./constants";
import type { EventListRow } from "./data";
import { EventRow, KpiTile, SectionHead } from "./parts";

/** یک کاشی شاخص کلان */
export type KpiItem = { label: string; value: number; color: string; icon: React.ElementType; onClick: () => void };
/** یک تصمیم منتظر */
export type DecisionItem = { label: string; value: number; icon: React.ElementType; color: string };

type SummaryTabProps = {
  kpis: KpiItem[];
  decisions: DecisionItem[];
  onOpen: (t: Tab) => void;
  upcomingMeetings: Meeting[];
  eventRows: EventListRow[];
  moreEvents: boolean;
};

export function SummaryTab({ kpis, decisions, onOpen, upcomingMeetings, eventRows, moreEvents }: SummaryTabProps) {
  return (
    <>
      <div className="grid grid-cols-2 gap-2.5">
        {kpis.map((k) => (
          <KpiTile key={k.label} icon={k.icon} label={k.label} value={k.value} color={k.color} onClick={k.onClick} />
        ))}
      </div>

      {decisions.length > 0 && (
        <section className="rounded-2xl border border-cborder bg-ccard p-4">
          <SectionHead icon={Timer} color={C.warn} title="تصمیم‌های منتظر" subtitle="مواردی که نوبت اقدام شماست" />
          <ul className="mt-2.5 space-y-1">
            {decisions.map((d) => (
              <li key={d.label}>
                <button
                  onClick={() => onOpen("followups")}
                  aria-label={`${d.label}: ${toFa(d.value)} مورد`}
                  className="flex min-h-[44px] w-full cursor-pointer items-center gap-2.5 rounded-lg px-1 text-right transition-colors hover:bg-ccard2 active:scale-[0.98]"
                >
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg" style={tonal(d.color)}>
                    <d.icon size={14} strokeWidth={2} />
                  </span>
                  <span className="min-w-0 flex-1 truncate text-[13.5px] font-bold text-ctext">{d.label}</span>
                  <span className="num text-[15px] font-extrabold" style={{ color: d.color }}>
                    {toFa(d.value)}
                  </span>
                  <ChevronLeft size={14} className="shrink-0 text-cmuted" aria-hidden />
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="rounded-2xl border border-cborder bg-ccard p-4">
        <SectionHead
          icon={CalendarDays}
          color={C.primary}
          title="رویدادهای پیش‌رو"
          subtitle={<span className="num">رویدادهای ثبت‌شدهٔ ۷ روز آینده</span>}
        />
        {upcomingMeetings.length === 0 ? (
          <div className="flex flex-col items-center gap-1.5 py-5">
            <CalendarDays size={18} className="text-cmuted/70" aria-hidden />
            <p className="num text-[12.5px] font-medium text-cmuted">در ۷ روز آینده رویدادی ثبت نشده است</p>
          </div>
        ) : (
          <ul className="mt-2 space-y-0.5">
            {eventRows.map((r) =>
              r.kind === "day" ? (
                <li
                  key={`day-${r.key}`}
                  className="num flex min-h-[26px] items-end pb-0.5 pt-1.5 text-[11px] font-bold text-cmuted"
                >
                  {r.label}
                </li>
              ) : (
                <EventRow key={r.m.id} m={r.m} onClick={() => onOpen("dashboard")} />
              ),
            )}
            {moreEvents && (
              <li>
                <button
                  onClick={() => onOpen("dashboard")}
                  className="flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-1 rounded-xl border border-dashed border-cborder text-[12.5px] font-bold text-cprimary transition-colors hover:bg-ccard2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cprimary/40 active:scale-[0.98]"
                >
                  مشاهدهٔ همه
                  <ChevronLeft size={14} aria-hidden />
                </button>
              </li>
            )}
          </ul>
        )}
      </section>
    </>
  );
}
