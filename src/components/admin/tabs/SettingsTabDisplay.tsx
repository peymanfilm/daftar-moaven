"use client";

// بخش «نمایش و ترجیحات» تب تنظیمات — استخراج‌شده به‌صورت مکانیکی از SettingsTab
// (state و handlers در SettingsTab می‌مانند).

import { Bell, Check, Moon, RefreshCw, Sun } from "lucide-react";
import type { AdminSettings } from "@/lib/admin-api";
import { AdminCard, CardHeader } from "../ui";
import { ToggleRow } from "./SettingsTabFields";

export function SettingsTabDisplay({
  settings,
  patch,
}: {
  settings: AdminSettings;
  patch: (p: Partial<AdminSettings>) => void;
}) {
  return (
    <AdminCard role="tabpanel" id="panel-display" aria-labelledby="tab-display">
      <CardHeader title="نمایش و ترجیحات" subtitle="ظاهر سامانه و رفتار همگام‌سازی" />
      <ul className="divide-y divide-cborder/60">
        <ToggleRow
          icon={<Bell size={17} />}
          title="هشدار صوتی یادآوری"
          hint="پخش صدای هشدار پیش از شروع رویدادها"
          checked={settings.specialAlert}
          onChange={(v) => patch({ specialAlert: v })}
        />
        <ToggleRow
          icon={<RefreshCw size={17} />}
          title="همگام‌سازی خودکار"
          hint="به‌روزرسانی زندهٔ داده‌ها بین کاربران"
          checked={settings.autoSync}
          onChange={(v) => patch({ autoSync: v })}
        />
        <li className="flex items-center justify-between gap-3 px-4 py-3.5">
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-cprimary-soft text-cprimary">
              {settings.theme === "dark" ? <Moon size={17} /> : <Sun size={17} />}
            </span>
            <div>
              <p className="text-[14.5px] font-bold">تم پیش‌فرض سامانه</p>
              <p className="text-[12.5px] text-cmuted">تم تیره یا روشن برای کاربران</p>
            </div>
          </div>
          <div className="flex gap-1.5">
            {(["dark", "light"] as const).map((t) => (
              <button
                key={t}
                onClick={() => patch({ theme: t })}
                aria-pressed={settings.theme === t}
                className={
                  "flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-[13px] font-bold transition-colors " +
                  (settings.theme === t
                    ? "border-cprimary bg-cprimary-soft text-cprimary"
                    : "border-cborder bg-ccard2 text-cmuted")
                }
              >
                {settings.theme === t && <Check size={13} aria-hidden />}
                {t === "dark" ? "تیره" : "روشن"}
              </button>
            ))}
          </div>
        </li>
      </ul>
    </AdminCard>
  );
}
