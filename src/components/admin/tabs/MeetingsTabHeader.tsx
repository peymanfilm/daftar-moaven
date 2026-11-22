"use client";

// سربرگ تب رویدادها — زیرزبانهٔ «رویدادها | الگوها»، خلاصهٔ آمار و دکمهٔ ثبت رویداد.
// استخراج‌شده به‌صورت مکانیکی از MeetingsTab.

import type { Dispatch, SetStateAction } from "react";
import { Bookmark, CalendarDays, Plus } from "lucide-react";
import { toFa } from "@/lib/format";
import { hasPerm } from "@/lib/menu-registry";
import type { ServerUser } from "@/lib/endpoints";
import { AdminButton, CardHeader } from "../ui";

export function MeetingsTabHeader({
  view,
  setView,
  stats,
  me,
  setFormOpen,
}: {
  view: "events" | "templates";
  setView: Dispatch<SetStateAction<"events" | "templates">>;
  stats: { total: number; scheduled: number; done: number; cancelled: number };
  me: ServerUser;
  setFormOpen: Dispatch<SetStateAction<boolean>>;
}) {
  return (
    <CardHeader
      title="رویدادها و تقویم"
      subtitle={
        view === "events"
          ? `${toFa(stats.total)} رویداد — ${toFa(stats.scheduled)} تنظیم‌شده، ${toFa(stats.done)} انجام‌شده، ${toFa(stats.cancelled)} لغوشده`
          : "کتابخانهٔ الگوهای رویدادهای پرتکرار با تاریخ نامنظم"
      }
      action={
        <div className="flex flex-wrap items-center gap-2">
          {/* زیرزبانه: رویدادها | الگوها — محل واضح و قابل کشف برای مدیریت الگوها */}
          <div
            role="tablist"
            aria-label="بخش رویدادها"
            className="inline-flex items-center gap-1 rounded-xl border border-cborder bg-ccard2 p-1"
          >
            {(
              [
                { key: "events" as const, label: "رویدادها", icon: CalendarDays },
                { key: "templates" as const, label: "الگوها", icon: Bookmark },
              ]
            ).map((v) => (
              <button
                key={v.key}
                type="button"
                role="tab"
                aria-selected={view === v.key}
                onClick={() => setView(v.key)}
                className={
                  "flex min-h-[36px] items-center gap-1.5 rounded-lg px-3 text-[13px] font-bold transition-colors " +
                  (view === v.key ? "bg-cprimary text-white" : "text-csoft hover:bg-ccard hover:text-ctext")
                }
              >
                <v.icon size={13.5} aria-hidden />
                {v.label}
              </button>
            ))}
          </div>
          {/* دکمهٔ ثبت رویداد — فقط با مجوز meetings.create (مدیرکل: فقط برای خودش) */}
          {hasPerm(me.permissions, "meetings.create") && (
            <AdminButton tone="primary" onClick={() => setFormOpen(true)}>
              <Plus size={13} />
              رویداد جدید
            </AdminButton>
          )}
        </div>
      }
    />
  );
}
