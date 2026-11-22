"use client";

// کارت پروفایل و دکمهٔ آمار اداره‌ها — از SettingsScreen جدا شده (تقسیم مکانیکی)
// JSX عیناً از فایل اصلی منتقل شده؛ وضعیت در SettingsScreen باقی است.

import type { Dispatch, SetStateAction } from "react";
import { ChevronLeft } from "lucide-react";
import { useMe } from "@/hooks/use-people";
import { Avatar } from "../Avatar";

/** برچسب نقش کاربر فعال — نمایش در کارت پروفایل */
const ROLE_LABEL: Record<string, string> = {
  boss: "رئیس سازمان",
  director: "مدیرکل",
  expert: "کارشناس",
  secretary: "مسئول دفتر",
};

export function SettingsProfileCard({
  me,
  setStatisticsOpen,
}: {
  me: ReturnType<typeof useMe>;
  setStatisticsOpen: Dispatch<SetStateAction<boolean>>;
}) {
  return (
    <>
      <button type="button" onClick={() => setStatisticsOpen(true)} className="mt-3 flex min-h-12 w-full items-center justify-between rounded-xl border border-cborder bg-ccard px-4 text-right text-sm font-bold text-ctext">
        آمار و شاخص‌های اداره‌ها <ChevronLeft size={18} aria-hidden />
      </button>
      {/* کارت پروفایل — کاربر فعال با نقشش */}
      <div className="mt-2 flex items-center gap-3 rounded-2xl border border-cborder bg-ccard px-4 py-3.5">
        <Avatar name={me?.name ?? "کاربر"} color={me?.color ?? "var(--primary)"} src={me?.photo ?? undefined} size={40} />
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-[15px] font-extrabold text-ctext">{me?.name ?? "کاربر"}</h2>
          <p className="truncate text-[11.5px] font-semibold text-cmuted">{me?.roleTitle ?? ""}</p>
        </div>
        <span className="shrink-0 rounded-full bg-cprimary-soft px-2.5 py-1 text-[11px] font-black text-cprimary">
          {ROLE_LABEL[me?.userRole ?? "expert"] ?? "کاربر"}
        </span>
      </div>
    </>
  );
}
