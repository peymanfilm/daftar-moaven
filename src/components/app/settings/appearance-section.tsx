"use client";

// بخش «نمایش» (پوستهٔ برنامه) — از SettingsScreen جدا شده (تقسیم مکانیکی)
// JSX عیناً از فایل اصلی منتقل شده؛ وضعیت و applyTheme در SettingsScreen باقی است.

import { Check, Info, Moon, Sun } from "lucide-react";
import { Group, SectionLabel } from "./parts";
import type { Settings } from "@/lib/types";

export function SettingsAppearance({
  settings,
  isOffice,
  applyTheme,
}: {
  settings: Settings;
  isOffice: boolean;
  applyTheme: (theme: "dark" | "light") => void;
}) {
  return (
    <>
      <SectionLabel>نمایش</SectionLabel>
      <Group>
        <div className="px-3.5 py-3">
          <div className="flex items-center gap-3">
            <span
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
              style={{ color: "var(--indigo)", background: "color-mix(in srgb, var(--indigo) 13%, transparent)" }}
              aria-hidden
            >
              {settings.theme === "dark" ? <Moon size={17} /> : <Sun size={17} />}
            </span>
            <div className="min-w-0 flex-1">
              <h3 className="text-[14px] font-extrabold text-ctext">پوستهٔ برنامه</h3>
              <p className="mt-0.5 text-[11.5px] font-semibold text-cmuted">
                {settings.theme === "dark" ? "تیره — مناسب نور کم" : "روشن"}
              </p>
            </div>
          </div>
          {isOffice ? (
            <div className="mt-2.5 grid grid-cols-2 gap-2">
              <button
                onClick={() => applyTheme("dark")}
                className={
                  "flex min-h-[42px] cursor-pointer items-center justify-center gap-1.5 rounded-xl border text-[13px] font-bold transition-all active:scale-[0.98] " +
                  (settings.theme === "dark"
                    ? "border-cprimary/60 bg-cprimary-soft text-cprimary"
                    : "border-cborder bg-ccard2 text-cmuted")
                }
                aria-pressed={settings.theme === "dark"}
              >
                <Moon size={14} />
                تیره
                {settings.theme === "dark" && <Check size={13} />}
              </button>
              <button
                onClick={() => applyTheme("light")}
                className={
                  "flex min-h-[42px] cursor-pointer items-center justify-center gap-1.5 rounded-xl border text-[13px] font-bold transition-all active:scale-[0.98] " +
                  (settings.theme === "light"
                    ? "border-cprimary/60 bg-cprimary-soft text-cprimary"
                    : "border-cborder bg-ccard2 text-cmuted")
                }
                aria-pressed={settings.theme === "light"}
              >
                <Sun size={14} />
                روشن
                {settings.theme === "light" && <Check size={13} />}
              </button>
            </div>
          ) : (
            <p className="mt-2 flex items-start gap-1.5 rounded-xl bg-ccard2/60 px-3 py-2 text-[11.5px] font-semibold leading-4 text-cmuted">
              <Info size={12} className="mt-0.5 shrink-0" aria-hidden />
              تغییر پوسته توسط معاون یا مسئول دفتر انجام می‌شود.
            </p>
          )}
        </div>
      </Group>
    </>
  );
}
