"use client";

// سرصفحهٔ ثابت داشبورد — عنوان، تاریخ به‌روزرسانی، دکمهٔ صفحه اصلی و نوار تب‌های متوالی
// (از DashboardTab جدا شده — انتقال صرف JSX، بدون تغییر منطق)

import type { Dispatch, SetStateAction } from "react";
import { ChevronLeft, Users } from "lucide-react";
import { AdminButton } from "../ui";
import type { AdminTabKey } from "../AdminShell";
import { fmtJDateLong } from "@/lib/jalali";
import { DASH_TABS } from "./DashboardTabMeta";
import type { DashTab } from "./DashboardTabMeta";
import type { AdminStats } from "@/lib/admin-api";

export function DashboardTabHeader({
  stats,
  todayKey,
  tab,
  setTab,
  onNavigate,
}: {
  stats: AdminStats;
  todayKey: string;
  tab: DashTab;
  setTab: Dispatch<SetStateAction<DashTab>>;
  onNavigate: (t: AdminTabKey) => void;
}) {
  return (
    <>
      {/* سرصفحهٔ ثابت — عنوان + تاریخ + نوار تب‌های متوالی */}
      <div className="rounded-2xl border border-cborder bg-ccard px-4 py-3.5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <h1 className="text-[17px] font-black text-ctext">داشبورد مدیریتی</h1>
            <p className="num mt-0.5 text-[12.5px] font-bold text-cmuted">
              {fmtJDateLong(todayKey)} — شاخص‌ها در {new Date(stats.generatedAt).toLocaleTimeString("fa-IR")} به‌روز شد
            </p>
          </div>
          <AdminButton tone="ghost" onClick={() => onNavigate("home")}>
            <Users size={13} />
            صفحه اصلی
            <ChevronLeft size={13} />
          </AdminButton>
        </div>
        {/* نوار تب‌ها — همان زبان بصری دسته‌های تکالیف */}
        <div className="mt-3 flex flex-wrap gap-2 border-t border-cborder pt-3" role="tablist" aria-label="بخش‌های داشبورد">
          {DASH_TABS.map((t) => (
            <button
              key={t.key}
              role="tab"
              aria-selected={tab === t.key}
              onClick={() => setTab(t.key)}
              className={
                "cursor-pointer rounded-full border px-3.5 py-1.5 text-[13.5px] font-bold transition-colors " +
                (tab === t.key
                  ? "border-cprimary bg-cprimary text-white"
                  : "border-cborder bg-ccard2 text-csoft hover:text-cprimary")
              }
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>
    </>
  );
}
