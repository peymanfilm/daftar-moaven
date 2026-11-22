"use client";

// تب تنظیمات — ری‌دیزاین از صفر با اسکیل UI UX Pro Max (نصب‌شده در .agents/skills):
// اصول به‌کاررفته از جست‌وجوهای اسکیل:
//  - نوار ذخیرهٔ چسبان بالای محتوا: وضعیت «تغییرات ذخیره‌نشده» و دکمهٔ ذخیره همیشه دیده می‌شوند
//    و فوکوس زیرشان پنهان نمی‌ماند (Focus Not Obscured)
//  - ناوبری بخش‌ها با چیپ‌های تب — Active State واضح (aria-selected) به‌جای صفحهٔ بلند اسکرول‌دار
//  - «تقویم و ساعات کاری» در یک بخش یکپارچه (یک مفهوم = یک کارت)
//  - عناوین جلسات با پیش‌نمایش زندهٔ چیپ‌ها: همان چیزی که در فرم «تکلیف جدید» دیده می‌شود
//  - سلسله‌مراتب سرصفحه‌ها یکدست (Heading Hierarchy) و رنگ فقط از توکن‌ها
//
// تنظیمات «سینگلتون سطح سازمان» است و بین همهٔ کاربران مشترک می‌باشد.

import { useEffect, useMemo, useState } from "react";
import {
  CalendarDays,
  Check,
  RefreshCw,
  Save,
} from "lucide-react";
import { toast } from "sonner";
import { fetchSettings, updateSettings, type AdminSettings } from "@/lib/admin-api";
import { errorMessage } from "@/lib/api";
import { AdminButton, AdminCard, EmptyState } from "../ui";
import { SmsSettingsCard } from "./SmsSettingsCard";
import { AppReleaseCard } from "./AppReleaseCard";
import { SECTIONS, type SectionKey } from "./SettingsTabMeta";
import { SettingsTabCalendar } from "./SettingsTabCalendar";
import { SettingsTabTitles } from "./SettingsTabTitles";
import { SettingsTabDisplay } from "./SettingsTabDisplay";
import { SettingsTabNotify } from "./SettingsTabNotify";

export function SettingsTab() {
  const [settings, setSettings] = useState<AdminSettings | null>(null);
  const [busy, setBusy] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [section, setSection] = useState<SectionKey>("calendar");
  // متن خام عناوین جلسات — تجزیه به آرایه فقط هنگام ذخیره انجام می‌شود تا اینتر و خط خالی انتهایی حین تایپ هدر نرود
  const [titlesText, setTitlesText] = useState("");

  useEffect(() => {
    void (async () => {
      try {
        const s = await fetchSettings();
        setSettings(s);
        setTitlesText((s.councilTitles ?? []).join("\n"));
      } catch (error) {
        toast.error(errorMessage(error));
      }
    })();
  }, []);

  // پیش‌نمایش زنده — همان چیزی که در فرم «تکلیف جدید / مصوبه» به‌عنوان دکمهٔ انتخاب سریع دیده می‌شود
  const parsedTitles = useMemo(
    () =>
      Array.from(
        new Set(
          titlesText
            .split("\n")
            .map((l) => l.trim())
            .filter(Boolean),
        ),
      ),
    [titlesText],
  );

  const patch = (p: Partial<AdminSettings>) => {
    setSettings((s) => (s ? { ...s, ...p } : s));
    setDirty(true);
  };

  /** بازگردانی به آخرین تنظیمات ذخیره‌شده (دور ریختن تغییرات محلی) */
  const reloadSettings = async () => {
    try {
      const s = await fetchSettings();
      setSettings(s);
      setTitlesText((s.councilTitles ?? []).join("\n"));
      setDirty(false);
      toast.info("تغییرات بازگردانی شد");
    } catch (error) {
      toast.error(errorMessage(error));
    }
  };

  const save = async () => {
    if (!settings) return;
    setBusy(true);
    try {
      const updated = await updateSettings({
        workDays: [...settings.workDays].sort(),
        workStart: settings.workStart,
        workEnd: settings.workEnd,
        specialAlert: settings.specialAlert,
        theme: settings.theme,
        autoSync: settings.autoSync,
        sysReminders: settings.sysReminders,
        reminderLead: settings.reminderLead,
        morningDigest: settings.morningDigest,
        digestMin: settings.digestMin,
        autoSmsReminder: settings.autoSmsReminder,
        autoSmsReminderLead: settings.autoSmsReminderLead,
        // تجزیهٔ متن عناوین جلسات — حذف خطوط خالی/تکراری فقط هنگام ذخیره
        councilTitles: Array.from(
          new Set(
            titlesText
              .split("\n")
              .map((l) => l.trim())
              .filter(Boolean),
          ),
        ),
      });
      setSettings(updated);
      // نمایش نسخهٔ نرمال‌شدهٔ سرور (بدون خط خالی و تکراری) پس از ذخیره
      setTitlesText((updated.councilTitles ?? []).join("\n"));
      setDirty(false);
      toast.success("تنظیمات ذخیره شد");
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setBusy(false);
    }
  };

  if (!settings) {
    return (
      <AdminCard>
        <EmptyState icon={<CalendarDays size={20} />} title="در حال بارگذاری تنظیمات..." />
      </AdminCard>
    );
  }

  const toggleDay = (day: number) => {
    const has = settings.workDays.includes(day);
    const next = has ? settings.workDays.filter((d) => d !== day) : [...settings.workDays, day];
    if (next.length === 0) {
      toast.error("حداقل یک روز کاری لازم است");
      return;
    }
    patch({ workDays: next });
  };

  return (
    <div className="space-y-4">
      {/* نوار ذخیرهٔ چسبان — همیشه دیده می‌شود؛ دیگر لازم نیست تا ته صفحه اسکرول کرد */}
      <div className="sticky top-0 z-20 -mx-1 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-cborder bg-ccard/95 px-4 py-2.5 backdrop-blur">
        <p className="flex items-center gap-2 text-[13.5px] font-bold">
          {dirty ? (
            <>
              <span className="h-2 w-2 rounded-full bg-cwarn" aria-hidden />
              <span className="text-cwarn">تغییرات ذخیره‌نشده دارید</span>
            </>
          ) : (
            <>
              <Check size={15} className="text-csuccess" aria-hidden />
              <span className="text-cmuted">همهٔ تغییرات ذخیره شده است</span>
            </>
          )}
        </p>
        <div className="flex items-center gap-2">
          {dirty && (
            <AdminButton onClick={() => void reloadSettings()} title="بازگشت به آخرین تنظیمات ذخیره‌شده">
              <RefreshCw size={14} />
              بازگردانی تغییرات
            </AdminButton>
          )}
          <AdminButton tone="primary" busy={busy} disabled={!dirty} onClick={() => void save()}>
            <Save size={14} />
            ذخیرهٔ تنظیمات
          </AdminButton>
        </div>
      </div>

      {/* ناوبری بخش‌ها — Active State واضح، رندر شرطی هر بخش */}
      <div role="tablist" aria-label="بخش‌های تنظیمات" className="flex flex-wrap gap-2">
        {SECTIONS.map((s) => {
          const on = section === s.key;
          const Icon = s.icon;
          return (
            <button
              key={s.key}
              role="tab"
              id={`tab-${s.key}`}
              aria-selected={on}
              aria-controls={`panel-${s.key}`}
              onClick={() => setSection(s.key)}
              className={
                "flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-[13px] font-bold transition-colors " +
                (on
                  ? "border-cprimary bg-cprimary text-white"
                  : "border-cborder bg-ccard2 text-cmuted hover:border-cprimary/40 hover:text-csoft")
              }
            >
              <Icon size={14} aria-hidden />
              {s.label}
            </button>
          );
        })}
      </div>

      {/* ============ تقویم و ساعات کاری — یک مفهوم، یک کارت ============ */}
      {section === "calendar" && (
        <SettingsTabCalendar settings={settings} patch={patch} toggleDay={toggleDay} />
      )}

      {/* ============ عناوین جلسات — انتخاب سریع مصوبه ============ */}
      {section === "titles" && (
        <SettingsTabTitles
          parsedTitles={parsedTitles}
          titlesText={titlesText}
          setTitlesText={setTitlesText}
          setDirty={setDirty}
        />
      )}

      {/* ============ نمایش و ترجیحات ============ */}
      {section === "display" && <SettingsTabDisplay settings={settings} patch={patch} />}

      {/* ============ اعلان‌ها و یادآوری ============ */}
      {section === "notify" && <SettingsTabNotify settings={settings} patch={patch} />}

      {/* ============ اتصال‌ها و پیامک — تنظیمات حساس؛ کارت خودش مجوز دفتر را کنترل می‌کند ============ */}
      {section === "sms" && <SmsSettingsCard />}
      {section === "apprelease" && <AppReleaseCard />}
    </div>
  );
}
