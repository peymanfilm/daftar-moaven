"use client";

// بخش «اعلان‌ها و یادآوری» تب تنظیمات — استخراج‌شده به‌صورت مکانیکی از SettingsTab
// (state و handlers در SettingsTab می‌مانند).

import { BellRing, MessageSquareText, Sunrise } from "lucide-react";
import { toFa, fmtTime } from "@/lib/format";
import type { AdminSettings } from "@/lib/admin-api";
import { Switch } from "@/components/shared/Switch";
import { AdminCard, CardHeader } from "../ui";
import { TimeField, ToggleRow } from "./SettingsTabFields";

export function SettingsTabNotify({
  settings,
  patch,
}: {
  settings: AdminSettings;
  patch: (p: Partial<AdminSettings>) => void;
}) {
  return (
    <AdminCard role="tabpanel" id="panel-notify" aria-labelledby="tab-notify">
      <CardHeader title="اعلان‌ها و یادآوری‌ها" subtitle="هماهنگ با تنظیمات گوشی (اندروید)" />
      <ul className="divide-y divide-cborder/60">
        <ToggleRow
          icon={<BellRing size={17} />}
          title="یادآور اعلان سیستمی"
          hint="اعلان اندروید حتی وقتی برنامه بسته است ارسال می‌شود"
          checked={settings.sysReminders}
          onChange={(v) => patch({ sysReminders: v })}
        />
      </ul>
      {settings.sysReminders && (
        <div className="space-y-4 border-t border-cborder px-4 py-4">
          <div>
            <p className="mb-2 text-[13px] font-bold text-csoft">فاصلهٔ یادآوری قبل از رویداد</p>
            <div className="grid grid-cols-4 gap-2">
              {[5, 10, 15, 30].map((mm) => (
                <button
                  key={mm}
                  type="button"
                  onClick={() => patch({ reminderLead: mm })}
                  aria-pressed={settings.reminderLead === mm}
                  className={
                    "num flex items-center justify-center rounded-xl border py-2 text-[14px] font-extrabold transition-colors " +
                    (settings.reminderLead === mm
                      ? "border-cprimary bg-cprimary-soft text-cprimary"
                      : "border-cborder bg-ccard2 text-cmuted hover:text-csoft")
                  }
                >
                  {toFa(mm)}
                  <span className="mr-1 text-[11px] font-bold">دقیقه</span>
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between gap-3 border-t border-cborder pt-4">
            <div className="flex items-center gap-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-cprimary-soft text-cprimary">
                <Sunrise size={17} />
              </span>
              <div>
                <p className="text-[14.5px] font-bold">خلاصهٔ برنامه صبح</p>
                <p className="num text-[12.5px] text-cmuted">
                  هر روز ساعت {fmtTime(settings.digestMin)} — تعداد رویدادها و تکالیف موعددار
                </p>
              </div>
            </div>
            <Switch
              checked={settings.morningDigest}
              onChange={(v) => patch({ morningDigest: v })}
            />
          </div>

          {settings.morningDigest && (
            <TimeField
              label="ساعت ارسال خلاصه"
              value={settings.digestMin}
              onChange={(min) => patch({ digestMin: min })}
            />
          )}
        </div>
      )}

      {/* یادآور پیامکی خودکار — پیش از شروع رویداد، بدون اقدام دستی؛
          ارسال با زیرساخت فعال (دستگاه/پنل) انجام می‌شود و در حالت «هیچ‌کدام» ساختگی ساخته نمی‌شود */}
      <div className="border-t border-cborder px-4 py-4">
        <ToggleRow
          icon={<MessageSquareText size={17} />}
          title="یادآور پیامکی خودکار پیش از رویداد"
          hint="هنگام ثبت رویداد، یادآور پیش‌فرض برای همهٔ دعوت‌شدگان دارای شماره ساخته می‌شود"
          checked={settings.autoSmsReminder}
          onChange={(v) => patch({ autoSmsReminder: v })}
        />
        {settings.autoSmsReminder && (
          <div className="mt-3">
            <p className="mb-2 text-[13px] font-bold text-csoft">فاصلهٔ یادآور قبل از شروع رویداد</p>
            <div className="grid grid-cols-5 gap-2">
              {[15, 30, 60, 120, 1440].map((mm) => (
                <button
                  key={mm}
                  type="button"
                  onClick={() => patch({ autoSmsReminderLead: mm })}
                  aria-pressed={settings.autoSmsReminderLead === mm}
                  className={
                    "num flex flex-col items-center justify-center rounded-xl border py-2 text-[14px] font-extrabold transition-colors " +
                    (settings.autoSmsReminderLead === mm
                      ? "border-cprimary bg-cprimary-soft text-cprimary"
                      : "border-cborder bg-ccard2 text-cmuted hover:text-csoft")
                  }
                >
                  {mm === 1440 ? "۲۴" : toFa(mm)}
                  <span className="text-[10.5px] font-bold">{mm === 1440 ? "ساعت" : "دقیقه"}</span>
                </button>
              ))}
            </div>
            <p className="mt-2 text-[11.5px] leading-5 text-cmuted">
              با تغییر ساعت رویداد، یادآور بازمحاسبه و با لغو رویداد متوقف می‌شود. ارسال واقعی به زیرساخت فعال پیامک
              (دستگاه یا پنل) وابسته است.
            </p>
          </div>
        )}
      </div>
    </AdminCard>
  );
}
