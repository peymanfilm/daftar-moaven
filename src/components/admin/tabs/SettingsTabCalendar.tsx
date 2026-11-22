"use client";

// بخش «تقویم و ساعات کاری» تب تنظیمات — استخراج‌شده به‌صورت مکانیکی از SettingsTab
// (state و handlers در SettingsTab می‌مانند).

import { J_WEEKDAYS } from "@/lib/jalali";
import type { AdminSettings } from "@/lib/admin-api";
import { AdminCard, CardHeader } from "../ui";
import { PRESETS } from "./SettingsTabMeta";
import { TimeField } from "./SettingsTabFields";

export function SettingsTabCalendar({
  settings,
  patch,
  toggleDay,
}: {
  settings: AdminSettings;
  patch: (p: Partial<AdminSettings>) => void;
  toggleDay: (day: number) => void;
}) {
  return (
    <AdminCard role="tabpanel" id="panel-calendar" aria-labelledby="tab-calendar">
      <CardHeader
        title="تقویم و ساعات کاری"
        subtitle="روزهای کاری و بازهٔ رسمی فعالیت دفتر معاونت — مبنای خط زمانی و بازه‌های آزاد"
      />
      <div className="px-4 py-4">
        <p className="mb-2 text-[13px] font-bold text-csoft">روزهای کاری هفته</p>
        <div className="flex flex-wrap gap-2">
          {J_WEEKDAYS.map((label, day) => {
            const active = settings.workDays.includes(day);
            return (
              <button
                key={day}
                onClick={() => toggleDay(day)}
                aria-pressed={active}
                className={
                  "rounded-xl border px-3.5 py-2 text-[14px] font-bold transition-colors " +
                  (active
                    ? "border-cprimary bg-cprimary-soft text-cprimary"
                    : "border-cborder bg-ccard2 text-cmuted hover:text-csoft")
                }
              >
                {label}
              </button>
            );
          })}
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-cborder pt-3">
          <span className="text-[13px] font-bold text-cmuted">پیش‌تنظیم:</span>
          {PRESETS.map((p) => (
            <button
              key={p.label}
              onClick={() => patch({ workDays: p.days })}
              className="rounded-lg border border-cborder bg-ccard2 px-2.5 py-1 text-[13px] font-bold text-csoft transition-colors hover:text-cprimary"
            >
              {p.label}
            </button>
          ))}
        </div>
        <div className="mt-3 grid gap-3 border-t border-cborder pt-3 sm:grid-cols-2">
          <TimeField
            label="ساعت شروع"
            value={settings.workStart}
            onChange={(min) => patch({ workStart: min })}
          />
          <TimeField
            label="ساعت پایان"
            value={settings.workEnd}
            onChange={(min) => patch({ workEnd: min })}
          />
        </div>
      </div>
    </AdminCard>
  );
}
