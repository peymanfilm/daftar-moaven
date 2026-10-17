"use client";

// ناوبری پایین اپلیکیشن (سبک اندروید، RTL) — ۶ تب
// ماژول دعوت‌نامه‌ها حذف شده است؛ مرکز اعلان‌ها از نشان بالای صفحه اصلی در دسترس است

import { CalendarClock, ClipboardList, LayoutGrid, ListChecks, Settings, Users } from "lucide-react";
import { useApp } from "@/lib/store";
import { toFaDigits } from "@/lib/digits";
import { minutesToDeadline } from "@/lib/deadlines";

export type Tab =
  | "home"
  | "dashboard"
  | "assignments"
  | "followups"
  | "missions"
  | "notifications"
  | "status"
  | "settings";

const ITEMS: { key: Tab; label: string; icon: React.ElementType }[] = [
  { key: "home", label: "خانه", icon: LayoutGrid },
  { key: "dashboard", label: "تقویم من", icon: CalendarClock },
  { key: "assignments", label: "تکالیف", icon: ClipboardList },
  { key: "followups", label: "پیگیری‌ها", icon: ListChecks },
  { key: "status", label: "مدیران", icon: Users },
  { key: "settings", label: "تنظیمات", icon: Settings },
];

export function BottomNav({
  active,
  onChange,
}: {
  active: Tab;
  onChange: (t: Tab) => void;
}) {
  // هر فیلد جدا — بدون شیء جدید در هر رندر (جلوگیری از infinite loop)
  const notifs = useApp((s) => s.notifs);
  const assignments = useApp((s) => s.assignments);

  // پیگیری‌ها: تاخیردارهای فعال + موارد در انتظار تصمیم دبیرخانه (تمدید/اختتام)
  const followupsCount = assignments.filter((a) => {
    if (a.status === "awaiting_ext" || a.status === "awaiting_closure") return true;
    return a.status === "active" && minutesToDeadline(a, new Date()) < 0;
  }).length;

  const badgeFor = (key: Tab): number =>
    key === "followups"
      ? followupsCount
      : key === "assignments"
        ? assignments.filter((a) => a.status === "awaiting_ext" || a.status === "awaiting_closure").length
        : key === "notifications"
          ? notifs.filter((n) => !n.read).length
          : 0;

  return (
    <nav
      className="absolute inset-x-0 bottom-0 z-30 border-t border-cborder backdrop-blur-xl"
      style={{ background: "color-mix(in srgb, var(--bg) 82%, transparent)", paddingBottom: "env(safe-area-inset-bottom)" }}
      aria-label="ناوبری اصلی"
    >
      {/* ۶ تب: فاصله‌ها کمی فشرده‌تر تا در max-w-430 تمیز جا شود */}
      <div className="mx-auto flex max-w-[430px] items-stretch justify-around gap-0.5 px-1 pt-1.5 pb-1.5">
        {ITEMS.map((it) => {
          const isActive = active === it.key;
          const badge = badgeFor(it.key);
          const Icon = it.icon;
          return (
            <button
              key={it.key}
              onClick={() => onChange(it.key)}
              className="relative flex min-w-0 flex-1 flex-col items-center gap-1 rounded-2xl px-0.5 py-1.5 transition-transform active:scale-95"
              aria-current={isActive ? "page" : undefined}
            >
              <span
                className={
                  "relative flex h-8 w-10 items-center justify-center rounded-full transition-colors " +
                  (isActive ? "bg-cprimary-soft text-cprimary" : "text-cmuted")
                }
              >
                <Icon size={20} strokeWidth={isActive ? 2.2 : 1.8} />
                {badge > 0 && (
                  <span className="num absolute -top-0.5 left-2 flex h-4 min-w-4 items-center justify-center rounded-full bg-cdanger px-1 text-[9px] font-bold text-white">
                    {badge > 9 ? "۹+" : toFaDigits(badge)}
                  </span>
                )}
              </span>
              <span
                className={
                  "truncate text-[10px] leading-none " + (isActive ? "font-bold text-cprimary" : "text-cmuted")
                }
              >
                {it.label}
              </span>
              {isActive && (
                <span className="absolute -bottom-1 h-1 w-7 rounded-full bg-cprimary" aria-hidden />
              )}
            </button>
          );
        })}
      </div>
    </nav>
  );
}
