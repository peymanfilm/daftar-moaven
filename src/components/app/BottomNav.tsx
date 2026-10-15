"use client";

// ناوبری پایین اپلیکیشن (سبک اندروید، RTL)

import { Bell, CalendarClock, MailPlus, Settings, Users } from "lucide-react";
import { useApp } from "@/lib/store";

export type Tab = "dashboard" | "invitations" | "notifications" | "status" | "settings";

const ITEMS: { key: Tab; label: string; icon: React.ElementType }[] = [
  { key: "dashboard", label: "میزکار", icon: CalendarClock },
  { key: "invitations", label: "دعوت‌نامه‌ها", icon: MailPlus },
  { key: "notifications", label: "اعلان‌ها", icon: Bell },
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
  const pendingInvites = useApp((s) => s.invitations.filter((i) => i.status === "pending").length);
  const unread = useApp((s) => s.notifs.filter((n) => !n.read).length);

  return (
    <nav
      className="absolute inset-x-0 bottom-0 z-30 border-t border-cborder backdrop-blur-xl"
      style={{ background: "color-mix(in srgb, var(--bg) 82%, transparent)", paddingBottom: "env(safe-area-inset-bottom)" }}
      aria-label="ناوبری اصلی"
    >
      <div className="mx-auto flex max-w-[430px] items-stretch justify-around px-2 pt-1.5 pb-1.5">
        {ITEMS.map((it) => {
          const isActive = active === it.key;
          const badge = it.key === "invitations" ? pendingInvites : it.key === "notifications" ? unread : 0;
          const Icon = it.icon;
          return (
            <button
              key={it.key}
              onClick={() => onChange(it.key)}
              className="relative flex min-w-[56px] flex-col items-center gap-1 rounded-2xl px-3 py-1.5 transition-transform active:scale-95"
              aria-current={isActive ? "page" : undefined}
            >
              <span
                className={
                  "relative flex h-8 w-12 items-center justify-center rounded-full transition-colors " +
                  (isActive ? "bg-cprimary-soft text-cprimary" : "text-cmuted")
                }
              >
                <Icon size={20} strokeWidth={isActive ? 2.2 : 1.8} />
                {badge > 0 && (
                  <span className="absolute -top-0.5 left-3 flex h-4 min-w-4 items-center justify-center rounded-full bg-cdanger px-1 text-[9px] font-bold text-white num">
                    {badge > 9 ? "۹+" : String(badge).replace(/[0-9]/g, (d) => "۰۱۲۳۴۵۶۷۸۹"[Number(d)])}
                  </span>
                )}
              </span>
              <span
                className={
                  "text-[10px] leading-none " + (isActive ? "font-bold text-cprimary" : "text-cmuted")
                }
              >
                {it.label}
              </span>
              {isActive && (
                <span className="absolute -bottom-1 h-1 w-8 rounded-full bg-cprimary" aria-hidden />
              )}
            </button>
          );
        })}
      </div>
    </nav>
  );
}
