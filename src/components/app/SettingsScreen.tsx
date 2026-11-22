"use client";

// صفحهٔ تنظیمات — ری‌دیزاین از صفر با اسکیل UI UX Pro Max (نصب‌شده در .agents/skills):
// اصول به‌کاررفته از جست‌وجوهای اسکیل:
//  - کارت پروفایل بالای صفحه: کاربر فعال با نقشش همیشه دیده می‌شود
//  - ناوبری بخش‌ها با سه تب چسبان (عمومی / سازمانی / حساب) — Active State واضح (aria-selected)
//    به‌جای صفحهٔ بلند اسکرول‌دار؛ تب «سازمانی» فقط برای دارای مجوز settings.manage رندر می‌شود
//  - «عناوین جلسات مصوبه» اکنون در موبایل هم قابل مدیریت است (هم‌تراز با وب) — چیپ‌های قابل حذف + افزودن
//  - ردیف‌ها هدف لمس ≥۴۲px و رول‌های یکدست؛ رنگ فقط از توکن‌ها
//
// گروه‌ها: عمومی (نمایش + اعلان‌ها) | سازمانی (ساعات کاری + پیامک + عناوین جلسات) | حساب (دسترسی‌ها + سرور + خروج)
// نام صفحه طبق استاندارد پروژه فقط «تنظیمات» است.
//
// تقسیم مکانیکی: بخش‌های نمایشی به همسایه‌های پوشهٔ settings/ منتقل شده‌اند —
//   profile-card (دکمهٔ آمار + کارت پروفایل)، appearance-section (پوسته)،
//   notifications-section (اعلان‌ها)، org-rows (تب سازمانی)، account-section (تب حساب)،
//   chime (زنگ هشدار صوتی — اینجا دوباره صادر می‌شود).
// وضعیت، مجوزها و شنونده‌های فروشگاه اینجا باقی است.

import { useState } from "react";
import { CalendarDays } from "lucide-react";
import { toast } from "sonner";
import { useApp } from "@/lib/store";
import { hasAnyPerm } from "@/lib/menu-registry";
import { useMe } from "@/hooks/use-people";
import { J_WEEKDAYS } from "@/lib/jalali";
import { fmtTime } from "@/lib/format";
import { errorMessage } from "@/lib/api";
import { fetchEffective, type EffectiveAccess } from "@/lib/admin-api";
import { Sheet, TimePickerSheet } from "./Pickers";
import { SmsSettingsSheet } from "./meeting-sms/SmsSettingsSheet";
import { StatisticsTab } from "@/components/admin/tabs/StatisticsTab";

import { Group, Row, SectionLabel } from "./settings/parts";
import { CouncilTitlesEditor, WorkHoursEditor } from "./settings/editors";
import { MyAccessBody } from "./settings/access-view";
import { SettingsProfileCard } from "./settings/profile-card";
import { SettingsAppearance } from "./settings/appearance-section";
import { SettingsNotifications } from "./settings/notifications-section";
import { SettingsOrgRows } from "./settings/org-rows";
import { SettingsAccount } from "./settings/account-section";

// زنگ هشدار صوتی به settings/chime منتقل شده — مسیر ورود قبلی (MainApp) بدون تغییر می‌ماند
export { playChime } from "./settings/chime";

/* ---------------- اجزای مشترک گروه‌بندی ---------------- */

export function SettingsScreen() {
  const settings = useApp((s) => s.settings);
  const updateSettings = useApp((s) => s.updateSettings);
  const lastSyncAt = useApp((s) => s.lastSyncAt);
  const syncNow = useApp((s) => s.syncNow);
  const logout = useApp((s) => s.logout);
  // تنظیمات دفتر فقط برای معاون/مسئول دفتر قابل تغییر است (سرور هم PATCH را ۴۰۳ می‌کند)
  const me = useMe();
  const isOffice = hasAnyPerm(me?.permissions, ["settings.manage"]); // بخش‌های سازمانی تنظیمات — مجوزمحور

  // ---- تب‌های تنظیمات — عمومی / سازمانی (فقط دفتر) / حساب ----
  const [tab, setTab] = useState<"general" | "org" | "account">("general");
  const TABS: { key: "general" | "org" | "account"; label: string }[] = [
    { key: "general", label: "عمومی" },
    ...(isOffice ? [{ key: "org" as const, label: "سازمانی" }] : []),
    { key: "account", label: "حساب" },
  ];

  // عناوین جلسات مصوبه — انتخاب سریع در فرم «ثبت دستور» با نوع سند مصوبه (هم‌تراز با وب)
  const councilTitles = settings.councilTitles ?? [];
  const [titlesOpen, setTitlesOpen] = useState(false);
  const [titlesDraft, setTitlesDraft] = useState<string[]>([]);

  // ---- دسترسی‌های من (همهٔ کاربران — فقط اطلاعات خودشان) ----
  const [accessOpen, setAccessOpen] = useState(false);
  const [statisticsOpen, setStatisticsOpen] = useState(false);
  const [accessData, setAccessData] = useState<EffectiveAccess | null>(null);
  const [accessErr, setAccessErr] = useState<string | null>(null);

  const openMyAccess = async () => {
    setAccessOpen(true);
    setAccessErr(null);
    setAccessData(null);
    try {
      const d = await fetchEffective();
      setAccessData(d);
    } catch (e) {
      setAccessErr(errorMessage(e));
    }
  };

  const [hoursOpen, setHoursOpen] = useState(false);
  const [spin, setSpin] = useState(false);
  const [digestPick, setDigestPick] = useState(false);
  const [smsSheetOpen, setSmsSheetOpen] = useState(false);

  const daysLabel =
    settings.workDays.length === 6
      ? "شنبه تا پنجشنبه"
      : settings.workDays.length === 5 && settings.workDays[0] === 0
        ? "شنبه تا چهارشنبه"
        : settings.workDays.map((d) => J_WEEKDAYS[d]).join("، ");

  const applyTheme = (theme: "dark" | "light") => {
    updateSettings({ theme });
    document.documentElement.classList.toggle("dark", theme === "dark");
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", theme === "dark" ? "#040d1d" : "#eef2f9");
  };

  const workDays = [...settings.workDays].sort();

  return (
    <div className="flex h-full flex-col">
      {/* هدر */}
      <header className="relative flex items-center justify-between border-b border-cborder px-4 py-3.5">
        <h1 className="text-[17px] font-extrabold">تنظیمات</h1>
        <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-cborder bg-ccard2 text-csoft">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden>
            <circle cx="12" cy="12" r="3.2" />
            <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.01a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.01a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
          </svg>
        </span>
      </header>

      <div className="slim-scroll flex-1 overflow-y-auto px-4 pb-28 pt-1">
        <SettingsProfileCard me={me} setStatisticsOpen={setStatisticsOpen} />

        {/* تب‌های تنظیمات — چسبان بالای محتوا (Active State واضح) */}
        <div
          className="sticky top-0 z-10 -mx-4 flex gap-2 bg-cbg/95 px-4 pb-2 pt-2 backdrop-blur"
          role="tablist"
          aria-label="بخش‌های تنظیمات"
        >
          {TABS.map((t) => {
            const on = tab === t.key;
            return (
              <button
                key={t.key}
                role="tab"
                aria-selected={on}
                onClick={() => setTab(t.key)}
                className={
                  "min-h-[42px] flex-1 rounded-xl border text-[13.5px] font-extrabold transition-all active:scale-[0.98] " +
                  (on ? "border-cprimary/60 bg-cprimary-soft text-cprimary" : "border-cborder bg-ccard2 text-cmuted")
                }
              >
                {t.label}
              </button>
            );
          })}
        </div>

        {/* ============ تب عمومی: نمایش + اعلان‌ها ============ */}
        {tab === "general" && (
          <>
            <SettingsAppearance settings={settings} isOffice={isOffice} applyTheme={applyTheme} />
            <SettingsNotifications
              settings={settings}
              updateSettings={updateSettings}
              isOffice={isOffice}
              setDigestPick={setDigestPick}
            />

            {/* ساعات کاری — نمایش فقط‌خواندنی برای سایر نقش‌ها */}
            {!isOffice && (
              <>
                <SectionLabel>ساعات کاری</SectionLabel>
                <Group>
                  <Row
                    icon={CalendarDays}
                    tone="var(--primary)"
                    title="ساعات کاری معاونت"
                    sub={
                      <span className="num">
                        {daysLabel}، {fmtTime(settings.workStart)} تا {fmtTime(settings.workEnd)}
                      </span>
                    }
                  />
                </Group>
              </>
            )}
          </>
        )}

        {/* ============ تب سازمانی: ساعات کاری + پیامک + عناوین جلسات (فقط دفتر) ============ */}
        {tab === "org" && isOffice && (
          <SettingsOrgRows
            settings={settings}
            daysLabel={daysLabel}
            councilTitles={councilTitles}
            setHoursOpen={setHoursOpen}
            setSmsSheetOpen={setSmsSheetOpen}
            setTitlesDraft={setTitlesDraft}
            setTitlesOpen={setTitlesOpen}
          />
        )}

        {/* ============ تب حساب: دسترسی‌ها + سرور + خروج ============ */}
        {tab === "account" && (
          <SettingsAccount
            lastSyncAt={lastSyncAt}
            syncNow={syncNow}
            spin={spin}
            setSpin={setSpin}
            logout={logout}
            openMyAccess={openMyAccess}
          />
        )}
      </div>

      {/* برگهٔ دسترسی‌های من — برای همهٔ کاربران؛ فقط اطلاعات خودشان */}
      <Sheet open={accessOpen} onClose={() => setAccessOpen(false)} title="دسترسی‌های من">
        <MyAccessBody data={accessData} error={accessErr} />
      </Sheet>

      <Sheet open={statisticsOpen} onClose={() => setStatisticsOpen(false)} title="آمار اداره‌ها">
        <div className="p-4">
          {me && <StatisticsTab me={me} />}
        </div>
      </Sheet>

      {/* برگه‌های ویرایش — فقط برای دفتر رندر می‌شوند (فراخوانی updateSettings) */}
      {isOffice && (
        <>
          {/* برگه ساعات کاری */}
          <Sheet open={hoursOpen} onClose={() => setHoursOpen(false)} title="ساعات کاری و بازه‌های مجاز وقت‌دهی">
            <WorkHoursEditor
              initial={workDays}
              onClose={() => setHoursOpen(false)}
            />
          </Sheet>

          {/* برگه عناوین جلسات مصوبه */}
          <Sheet open={titlesOpen} onClose={() => setTitlesOpen(false)} title="عناوین جلسات مصوبه">
            <CouncilTitlesEditor initial={titlesDraft} onClose={() => setTitlesOpen(false)} />
          </Sheet>

          {/* برگه ساعت خلاصه صبح */}
          <TimePickerSheet
            open={digestPick}
            onClose={() => setDigestPick(false)}
            value={settings.digestMin}
            onChange={(min) => {
              updateSettings({ digestMin: min });
              toast.success("ساعت خلاصه صبح به‌روزرسانی شد");
            }}
          />

          {/* برگه تنظیمات پیامک — پل دستگاه */}
          <SmsSettingsSheet open={smsSheetOpen} onClose={() => setSmsSheetOpen(false)} />
        </>
      )}
    </div>
  );
}

/* ---------------- برگهٔ «دسترسی‌های من» ---------------- */
