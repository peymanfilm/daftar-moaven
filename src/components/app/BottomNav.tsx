"use client";

// ناوبری پایین — Material Design 3
//  ۱) گوشه‌های گرد M3 (Full-Rounded)
//  ۲) Surface Tint برای elevation
//  ۳) تاچ تارگت ≥48px
//  ۴) M3 Typography

import {
  CalendarClock,
  CheckSquare,
  LayoutGrid,
  ListChecks,
  Settings,
  Users,
} from "lucide-react";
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
  { key: "dashboard", label: "تقویم", icon: CalendarClock },
  { key: "assignments", label: "مصوبات", icon: CheckSquare },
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
  const notifs = useApp((s) => s.notifs);
  const assignments = useApp((s) => s.assignments);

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
      className="absolute inset-x-0 bottom-0 z-30 border-t border-cborder"
      style={{ background: "var(--bg)", paddingBottom: "env(safe-area-inset-bottom)" }}
      aria-label="ناوبری اصلی"
    >
      {/* M3 Navigation Bar */}
      <div className="mx-auto flex max-w-[430px] items-stretch justify-around">
        {ITEMS.map((it) => {
          const isActive = active === it.key;
          const badge = badgeFor(it.key);
          const Icon = it.icon;
          return (
            <button
              key={it.key}
              onClick={() => onChange(it.key)}
              className="relative flex flex-1 flex-col items-center gap-1 py-2 transition-all active:scale-95 min-h-[56px]"
              aria-current={isActive ? "page" : undefined}
            >
              {/* M3 Icon Container with Surface Tint */}
              <span
                className={
                  "flex h-10 w-10 items-center justify-center rounded-full transition-all " +
                  (isActive
                    ? "bg-cprimary-soft text-cprimary"
                    : "text-cmuted")
                }
              >
                <Icon size={20} strokeWidth={isActive ? 2.2 : 1.8} />
                {/* M3 Badge */}
                {badge > 0 && (
                  <span
                    className="num absolute -top-0.5 -right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-cdanger px-1 text-[9px] font-bold text-white"
                  >
                    {badge > 9 ? "۹+" : toFaDigits(badge)}
                  </span>
                )}
              </span>
              {/* Label */}
              <span
                className={
                  "text-[10px] font-medium leading-none transition-colors " +
                  (isActive ? "text-cprimary" : "text-cmuted")
                }
              >
                {it.label}
              </span>
              {/* M3 Active Indicator */}
              {isActive && (
                <span className="absolute -top-0 h-[3px] w-12 rounded-b-full bg-cprimary" aria-hidden />
              )}
            </button>
          );
        })}
      </div>
    </nav>
  );
}
