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
  Bell,
  BellRing,
  CalendarDays,
  Check,
  ClipboardList,
  Clock,
  MessageSquareText,
  Moon,
  RefreshCw,
  Save,
  Smartphone,
  Sun,
  Sunrise,
} from "lucide-react";
import { toast } from "sonner";
import { fetchSettings, updateSettings, type AdminSettings } from "@/lib/admin-api";
import { errorMessage } from "@/lib/api";
import { J_WEEKDAYS } from "@/lib/jalali";
import { fmtTime, toFa } from "@/lib/format";
import { Switch } from "@/components/shared/Switch";
import { SmsSettingsCard } from "./SmsSettingsCard";
import { AppReleaseCard } from "./AppReleaseCard";
import { AdminButton, AdminCard, CardHeader, EmptyState } from "../ui";

const PRESETS: { label: string; days: number[] }[] = [
  { label: "شنبه تا چهارشنبه", days: [0, 1, 2, 3] },
  { label: "شنبه تا پنجشنبه", days: [0, 1, 2, 3, 4] },
  { label: "همهٔ روزها", days: [0, 1, 2, 3, 4, 5, 6] },
];

/** بخش‌های تنظیمات — هر بخش یک تب با رندر شرطی */
type SectionKey = "calendar" | "titles" | "display" | "notify" | "sms" | "apprelease";

const SECTIONS: { key: SectionKey; label: string; icon: React.ElementType }[] = [
  { key: "calendar", label: "تقویم و ساعات کاری", icon: CalendarDays },
  { key: "titles", label: "عناوین جلسات", icon: ClipboardList },
  { key: "display", label: "نمایش و ترجیحات", icon: Moon },
  { key: "notify", label: "اعلان‌ها و یادآوری", icon: BellRing },
  { key: "sms", label: "اتصال‌ها و پیامک", icon: MessageSquareText },
  { key: "apprelease", label: "نسخهٔ اپ موبایل", icon: Smartphone },
];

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
      )}

      {/* ============ عناوین جلسات — انتخاب سریع مصوبه ============ */}
      {section === "titles" && (
        <AdminCard role="tabpanel" id="panel-titles" aria-labelledby="tab-titles">
          <CardHeader
            title="عناوین جلسات"
            subtitle="فهرست جلسات پرتکرار برای انتخاب سریع در تکلیف با نوع سند «مصوبه»"
            action={
              <span className="num rounded-full border border-cborder bg-ccard2 px-2.5 py-1 text-[12px] font-bold text-csoft">
                {toFa(parsedTitles.length)} عنوان
              </span>
            }
          />
          <div className="px-4 py-4">
            <label className="block">
              <span className="mb-1.5 flex items-center gap-1.5 text-[13px] font-bold text-csoft">
                <ClipboardList size={14} aria-hidden />
                عناوین جلسات (هر عنوان در یک خط)
              </span>
              <textarea
                value={titlesText}
                onChange={(e) => {
                  // متن خام نگه داشته می‌شود — اینتر و خط جدید همان‌طور که تایپ شده می‌ماند
                  setTitlesText(e.target.value);
                  setDirty(true);
                }}
                rows={5}
                placeholder={"شورای مدیران معاونت پژوهش\nشورای المصطفی\nشورای پژوهش\nهیئت رئیسه"}
                className="slim-scroll w-full resize-none rounded-xl border border-cborder bg-ccard2 px-3 py-2.5 text-[14px] font-semibold leading-7 outline-none placeholder:text-cmuted/70 focus:border-cprimary/60"
              />
              <span className="mt-1.5 block text-[12px] text-cmuted">
                این عناوین هنگام ثبت «تکلیف جدید» با نوع سند مصوبه، بالای فیلد «عنوان جلسه» به‌صورت دکمهٔ انتخاب سریع
                نمایش داده می‌شوند؛ عنوان دلخواه هم قابل تایپ است.
              </span>
            </label>

            {/* پیش‌نمایش زنده — همان چیپ‌هایی که کاربر در فرم مصوبه می‌بیند */}
            {parsedTitles.length > 0 && (
              <div className="mt-3 border-t border-cborder pt-3">
                <p className="mb-2 text-[13px] font-bold text-csoft">پیش‌نمایش در فرم تکلیف:</p>
                <div className="flex flex-wrap gap-1.5">
                  {parsedTitles.map((t) => (
                    <span
                      key={t}
                      className="max-w-full truncate rounded-full border border-cborder bg-ccard2 px-3 py-1 text-[12.5px] font-bold text-cmuted"
                    >
                      {t}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        </AdminCard>
      )}

      {/* ============ نمایش و ترجیحات ============ */}
      {section === "display" && (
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
      )}

      {/* ============ اعلان‌ها و یادآوری ============ */}
      {section === "notify" && (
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
      )}

      {/* ============ اتصال‌ها و پیامک — تنظیمات حساس؛ کارت خودش مجوز دفتر را کنترل می‌کند ============ */}
      {section === "sms" && <SmsSettingsCard />}
      {section === "apprelease" && <AppReleaseCard />}
    </div>
  );
}

function TimeField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: number;
  onChange: (min: number) => void;
}) {
  const clock = `${String(Math.floor(value / 60)).padStart(2, "0")}:${String(value % 60).padStart(2, "0")}`;
  return (
    <label className="block">
      <span className="mb-1.5 block text-[13px] font-bold text-csoft">{label}</span>
      <div className="flex items-center gap-2 rounded-xl border border-cborder bg-ccard2 px-3 py-2.5">
        <Clock size={15} className="shrink-0 text-cmuted" />
        <input
          type="time"
          dir="ltr"
          value={clock}
          onChange={(e) => {
            const [h, m] = e.target.value.split(":").map(Number);
            onChange(h * 60 + (m || 0));
          }}
          className="num w-full bg-transparent text-left text-[15px] font-semibold outline-none"
        />
        <span className="num shrink-0 text-[13px] text-cmuted">{fmtTime(value)}</span>
      </div>
    </label>
  );
}

function ToggleRow({
  icon,
  title,
  hint,
  checked,
  onChange,
}: {
  icon: React.ReactNode;
  title: string;
  hint: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <li className="flex items-center justify-between gap-3 px-4 py-3.5">
      <div className="flex items-center gap-3">
        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-cprimary-soft text-cprimary">
          {icon}
        </span>
        <div>
          <p className="text-[14.5px] font-bold">{title}</p>
          <p className="text-[12.5px] text-cmuted">{hint}</p>
        </div>
      </div>
      <Switch checked={checked} onChange={onChange} />
    </li>
  );
}
