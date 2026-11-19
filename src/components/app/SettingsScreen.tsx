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

import { useState } from "react";
import {
  CalendarDays,
  Check,
  ChevronLeft,
  Clock,
  BellRing,
  ClipboardList,
  Info,
  LogOut,
  MessageSquareText,
  Moon,
  Plus,
  RefreshCw,
  Server,
  ShieldCheck,
  Sun,
  Sunrise,
  Volume2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { useApp } from "@/lib/store";
import { hasAnyPerm } from "@/lib/menu-registry";
import { useMe } from "@/hooks/use-people";
import { J_WEEKDAYS } from "@/lib/jalali";
import { fmtTime, toFa } from "@/lib/format";
import { errorMessage } from "@/lib/api";
import { fetchEffective, type EffectiveAccess } from "@/lib/admin-api";
import {
  SYNC_TIMEOUT,
  NOTE_A5,
  NOTE_D6,
  NOTE_G6,
  AUDIO_NOTE_INTERVAL,
  AUDIO_NOTE_DURATION,
  AUDIO_NOTE_ATTACK,
  AUDIO_NOTE_TOTAL,
  AUDIO_CLOSE_TIMEOUT,
} from "@/lib/constants";
import { isNative } from "@/lib/native";
import { scheduleNativeReminders, sendTestNotification } from "@/lib/native-reminders";
import { Switch } from "@/components/shared/Switch";
import { Avatar } from "./Avatar";
import { Sheet, TimePickerSheet } from "./Pickers";
import { SmsSettingsSheet } from "./meeting-sms/SmsSettingsSheet";
import { StatisticsDashboard } from "@/components/shared/StatisticsDashboard";
import { StatisticsAggregate } from "@/components/shared/StatisticsAggregate";
import { StatisticsGrants } from "@/components/admin/StatisticsGrants";

/** برچسب نقش کاربر فعال — نمایش در کارت پروفایل */
const ROLE_LABEL: Record<string, string> = {
  boss: "رئیس سازمان",
  director: "مدیرکل",
  expert: "کارشناس",
  secretary: "مسئول دفتر",
};

/* ---------------- اجزای مشترک گروه‌بندی ---------------- */

function SectionLabel({ children }: { children: React.ReactNode }) {
  return <p className="mb-1.5 mt-4 px-1 text-[11px] font-bold text-cmuted">{children}</p>;
}

/** کارت گروه با ردیف‌های جدا‌شده — کلید خلوت‌ماندن صفحه */
function Group({ children }: { children: React.ReactNode }) {
  return (
    <div className="overflow-hidden rounded-2xl border border-cborder bg-ccard divide-y divide-cborder">
      {children}
    </div>
  );
}

function Row({
  icon: Icon,
  tone,
  title,
  sub,
  action,
  onClick,
  danger,
  chevron,
}: {
  icon: React.ElementType;
  tone: string;
  title: string;
  sub?: React.ReactNode;
  action?: React.ReactNode;
  onClick?: () => void;
  danger?: boolean;
  chevron?: boolean;
}) {
  const clickable = !!onClick;
  return (
    <div
      {...(clickable
        ? {
            role: "button" as const,
            tabIndex: 0,
            onClick,
            onKeyDown: (e: React.KeyboardEvent) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                onClick?.();
              }
            },
          }
        : {})}
      className={
        "flex min-h-[60px] items-center gap-3 px-3.5 py-2.5 " +
        (clickable
          ? `cursor-pointer transition-colors ${danger ? "hover:bg-cdanger/5" : "hover:bg-ccard2/60"} focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cprimary/40 focus-visible:ring-inset`
          : "")
      }
      aria-label={clickable ? title : undefined}
    >
      <span
        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
        style={{ color: danger ? "var(--danger)" : tone, background: danger ? "color-mix(in srgb, var(--danger) 12%, transparent)" : `color-mix(in srgb, ${tone} 13%, transparent)` }}
        aria-hidden
      >
        <Icon size={17} strokeWidth={1.9} />
      </span>
      <div className="min-w-0 flex-1">
        <h3 className={"text-[14px] font-extrabold leading-5 " + (danger ? "text-cdanger" : "text-ctext")}>{title}</h3>
        {sub && <p className="mt-0.5 text-[11.5px] font-semibold leading-[1.45] text-cmuted">{sub}</p>}
      </div>
      {action}
      {chevron && <ChevronLeft size={16} className="shrink-0 text-cmuted" aria-hidden />}
    </div>
  );
}

/* ---------------- صفحهٔ تنظیمات ---------------- */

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
  const [statisticsDirty, setStatisticsDirty] = useState(false);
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
        <button type="button" onClick={() => setStatisticsOpen(true)} className="mt-3 flex min-h-12 w-full items-center justify-between rounded-xl border border-cborder bg-ccard px-4 text-right text-sm font-bold text-ctext">
          آمار و شاخص‌های اداره‌ها <ChevronLeft size={18} aria-hidden />
        </button>
        {/* کارت پروفایل — کاربر فعال با نقشش */}
        <div className="mt-2 flex items-center gap-3 rounded-2xl border border-cborder bg-ccard px-4 py-3.5">
          <Avatar name={me?.name ?? "کاربر"} color={me?.color ?? "var(--primary)"} src={me?.photo ?? undefined} size={40} />
          <div className="min-w-0 flex-1">
            <h2 className="truncate text-[15px] font-extrabold text-ctext">{me?.name ?? "کاربر"}</h2>
            <p className="truncate text-[11.5px] font-semibold text-cmuted">{me?.roleTitle ?? ""}</p>
          </div>
          <span className="shrink-0 rounded-full bg-cprimary-soft px-2.5 py-1 text-[11px] font-black text-cprimary">
            {ROLE_LABEL[me?.userRole ?? "expert"] ?? "کاربر"}
          </span>
        </div>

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

            {/* ============ اعلان‌ها و یادآوری‌ها ============ */}
            <SectionLabel>اعلان‌ها و یادآوری‌ها</SectionLabel>
            {isOffice ? (
              <Group>
                <Row
                  icon={Volume2}
                  tone="var(--indigo)"
                  title="هشدار صوتی اختصاصی"
                  sub="رویدادهای فوق‌العاده و محرمانه (زنگ ویژه)"
                  action={
                    <Switch
                      checked={settings.specialAlert}
                      onChange={(v) => {
                        updateSettings({ specialAlert: v });
                        if (v) playChime();
                        toast.success(v ? "هشدار صوتی ویژه فعال شد" : "هشدار صوتی ویژه غیرفعال شد");
                      }}
                    />
                  }
                />

                <div className="px-3.5 py-2.5">
                  <div className="flex min-h-[42px] items-center gap-3">
                    <span
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
                      style={{ color: "var(--primary)", background: "color-mix(in srgb, var(--primary) 13%, transparent)" }}
                      aria-hidden
                    >
                      <BellRing size={17} strokeWidth={1.9} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <h3 className="text-[14px] font-extrabold text-ctext">یادآور اعلان سیستمی</h3>
                      <p className="mt-0.5 text-[11.5px] font-semibold text-cmuted">
                        حتی وقتی برنامه بسته است (اعلان اندروید)
                      </p>
                    </div>
                    <Switch
                      checked={settings.sysReminders}
                      onChange={async (v) => {
                        updateSettings({ sysReminders: v });
                        if (!v) {
                          toast.info("یادآور سیستمی خاموش شد", { description: "هیچ اعلانی از این پس نمی‌آید." });
                        } else if (isNative()) {
                          const n = await scheduleNativeReminders().catch(() => -1);
                          if (n === -1) {
                            toast.error("اجازه اعلان داده نشد", { description: "از تنظیمات اندروید، اجازه نوتیفیکیشن را بدهید." });
                          } else {
                            toast.success("یادآور سیستمی فعال شد", { description: `${toFa(n)} اعلان برای رویدادها پیش‌رو زمان‌بندی شد.` });
                          }
                        } else {
                          toast.success("یادآور سیستمی فعال شد", { description: "روی گوشی (APK) اعلان‌های واقعی ارسال می‌شود." });
                        }
                      }}
                    />
                  </div>

                  {settings.sysReminders && (
                    <>
                      <p className="mb-1.5 mt-3 text-[11.5px] font-bold text-cmuted">فاصلهٔ یادآوری قبل از رویداد</p>
                      <div className="grid grid-cols-4 gap-1.5">
                        {[5, 10, 15, 30].map((mm) => (
                          <button
                            key={mm}
                            onClick={() => {
                              updateSettings({ reminderLead: mm });
                              toast.success(`یادآوری ${toFa(mm)} دقیقه قبل از رویداد`);
                            }}
                            className={
                              "num flex min-h-[40px] cursor-pointer items-center justify-center rounded-xl border text-[13.5px] font-extrabold transition-all active:scale-95 " +
                              (settings.reminderLead === mm
                                ? "border-cprimary/60 bg-cprimary-soft text-cprimary"
                                : "border-cborder bg-ccard2 text-cmuted")
                            }
                            aria-pressed={settings.reminderLead === mm}
                          >
                            {toFa(mm)}
                            <span className="mr-1 text-[10px] font-bold">دقیقه</span>
                          </button>
                        ))}
                      </div>

                      {/* خلاصهٔ صبحگاهی — ردیف فشرده */}
                      <div className="mt-2.5 flex items-center gap-3 rounded-xl border border-cborder bg-ccard2/50 px-3 py-2.5">
                        <span
                          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg"
                          style={{ color: "var(--indigo)", background: "color-mix(in srgb, var(--indigo) 13%, transparent)" }}
                          aria-hidden
                        >
                          <Sunrise size={15} />
                        </span>
                        <div className="min-w-0 flex-1">
                          <h4 className="text-[13px] font-extrabold text-ctext">خلاصهٔ برنامهٔ صبح</h4>
                          <p className="num mt-0.5 truncate text-[11px] font-semibold text-cmuted">
                            هر روز ساعت {fmtTime(settings.digestMin)} — رویدادها و تکالیف موعددار
                          </p>
                        </div>
                        <Switch
                          checked={settings.morningDigest}
                          onChange={(v) => {
                            updateSettings({ morningDigest: v });
                            toast.success(v ? "خلاصهٔ صبح فعال شد" : "خلاصهٔ صبح خاموش شد");
                          }}
                        />
                      </div>
                      {settings.morningDigest && (
                        <button
                          onClick={() => setDigestPick(true)}
                          className="num mt-1.5 flex min-h-[42px] w-full cursor-pointer items-center justify-between rounded-xl border border-cborder bg-ccard2/50 px-3.5 py-2.5 transition-colors hover:border-cprimary/50"
                        >
                          <span className="text-[12.5px] font-semibold text-cmuted">ساعت ارسال خلاصه</span>
                          <span className="flex items-center gap-1.5 text-[14px] font-extrabold text-ctext">
                            <Clock size={12} className="text-cprimary" />
                            {fmtTime(settings.digestMin)}
                          </span>
                        </button>
                      )}

                      <p className="mt-2.5 flex items-start gap-1.5 text-[11px] font-semibold leading-[1.45] text-cmuted">
                        <Info size={12} className="mt-0.5 shrink-0 text-cprimary" aria-hidden />
                        {!isNative()
                          ? "در پیش‌نمایش وب بی‌اثر است؛ روی گوشی (APK) اعلان‌های واقعی حتی با بسته بودن برنامه ارسال می‌شوند."
                          : "با هر تغییر رویداد، زمان‌بندی یادآورها خودکار به‌روز می‌شود."}
                      </p>

                      {/* پیش‌نمایش اعلان واقعی روی گوشی */}
                      {isNative() && (
                        <button
                          onClick={async () => {
                            const ok = await sendTestNotification().catch(() => false);
                            if (ok) {
                              toast.success("اعلان آزمایشی ارسال شد", {
                                description: "چند ثانیهٔ دیگر روی گوشی ظاهر می‌شود.",
                              });
                            } else {
                              toast.error("اجازهٔ اعلان داده نشد", {
                                description: "از تنظیمات اندروید، اجازهٔ نوتیفیکیشن برنامه را فعال کنید.",
                              });
                            }
                          }}
                          className="mt-2 flex min-h-[42px] w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-cborder bg-ccard2 text-[13px] font-extrabold text-csoft transition-colors hover:border-cprimary/50 hover:text-cprimary"
                        >
                          <BellRing size={14} className="text-cprimary" aria-hidden />
                          ارسال اعلان آزمایشی
                        </button>
                      )}
                    </>
                  )}
                </div>
              </Group>
            ) : (
              <Group>
                <Row
                  icon={Info}
                  tone="var(--primary)"
                  title="اعلان‌ها و یادآوری‌ها"
                  sub="تنظیمات اعلان‌ها فقط توسط معاون یا مسئول دفتر قابل تغییر است."
                  action={
                    <div className="flex shrink-0 flex-col items-end gap-1">
                      <span className="num rounded-full border border-cborder bg-ccard2 px-2 py-0.5 text-[10.5px] font-bold text-csoft">
                        {settings.sysReminders ? `یادآور: ${toFa(settings.reminderLead)} دقیقه` : "یادآور: خاموش"}
                      </span>
                      <span className="num rounded-full border border-cborder bg-ccard2 px-2 py-0.5 text-[10.5px] font-bold text-csoft">
                        {settings.morningDigest ? `خلاصهٔ صبح: ${fmtTime(settings.digestMin)}` : "خلاصهٔ صبح: خاموش"}
                      </span>
                    </div>
                  }
                />
              </Group>
            )}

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
                onClick={() => setHoursOpen(true)}
                chevron
              />
            </Group>

            <SectionLabel>پیامک سازمانی</SectionLabel>
            <Group>
              <Row
                icon={MessageSquareText}
                tone="var(--success)"
                title="روش ارسال پیامک"
                sub="دعوت‌نامه و یادآوری — پنل سازمانی یا پل دستگاه (سیم‌کارت شخصی)"
                onClick={() => setSmsSheetOpen(true)}
                chevron
              />
            </Group>

            {/* عناوین جلسات مصوبه — انتخاب سریع در فرم «ثبت دستور» با نوع سند مصوبه (هم‌تراز با وب) */}
            <SectionLabel>عناوین جلسات مصوبه</SectionLabel>
            <Group>
              <Row
                icon={ClipboardList}
                tone="var(--primary)"
                title="عناوین جلسات"
                sub={`${toFa(councilTitles.length)} عنوان — دکمهٔ انتخاب سریع در ثبت مصوبه`}
                onClick={() => {
                  setTitlesDraft(councilTitles);
                  setTitlesOpen(true);
                }}
                chevron
              />
            </Group>
          </>
        )}

        {/* ============ تب حساب: دسترسی‌ها + سرور + خروج ============ */}
        {tab === "account" && (
          <>
            <SectionLabel>دسترسی‌ها</SectionLabel>
            <Group>
              <Row
                icon={ShieldCheck}
                tone="var(--primary)"
                title="دسترسی‌های من"
                sub="نقش فعال، مجوزهای مؤثر و دامنهٔ هر مجوز — خروجی مستقیم سرور"
                onClick={() => void openMyAccess()}
              />
            </Group>

            <SectionLabel>حساب و همگام‌سازی</SectionLabel>
            <Group>
              <Row
                icon={Server}
                tone="var(--success)"
                title="وضعیت سرور سازمان"
                sub={
                  <>
                    <span className="flex items-center gap-1.5 font-bold text-csuccess">
                      <span className="pulse-dot h-1.5 w-1.5 rounded-full bg-csuccess" aria-hidden />
                      متصل و همگام‌سازی لحظه‌ای
                    </span>
                    <span className="num mt-0.5 block">
                      آخرین همگام‌سازی: {new Date(lastSyncAt || Date.now()).toLocaleTimeString("fa-IR")}
                    </span>
                  </>
                }
                action={
                  <button
                    onClick={() => {
                      setSpin(true);
                      setTimeout(() => {
                        syncNow();
                        setSpin(false);
                        toast.success("همگام‌سازی با سرور سازمان انجام شد");
                      }, SYNC_TIMEOUT);
                    }}
                    className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-cborder bg-ccard2 text-csoft transition-colors hover:text-cprimary"
                    aria-label="همگام‌سازی"
                  >
                    <RefreshCw size={15} className={spin ? "animate-spin" : ""} aria-hidden />
                  </button>
                }
              />
              <Row
                icon={LogOut}
                tone=""
                danger
                title="خروج از حساب کاربری"
                sub="پایان نشست فعلی"
                onClick={() => {
                  logout();
                  toast.info("از حساب خارج شدید");
                }}
              />
            </Group>

            <p className="pt-3 text-center text-[11.5px] leading-5 text-cmuted">
              نسخه ۱.۴.۰ — سامانه کارساز معاونت
              <br />
              همگام با تقویم سازمانی و سرور داخلی
            </p>
          </>
        )}
      </div>

      {/* برگهٔ دسترسی‌های من — برای همهٔ کاربران؛ فقط اطلاعات خودشان */}
      <Sheet open={accessOpen} onClose={() => setAccessOpen(false)} title="دسترسی‌های من">
        <MyAccessBody data={accessData} error={accessErr} />
      </Sheet>

      <Sheet open={statisticsOpen} onClose={() => { if (!statisticsDirty || window.confirm("تغییرات ذخیره‌نشده از بین می‌رود. ادامه می‌دهید؟")) { setStatisticsDirty(false); setStatisticsOpen(false); } }} title="آمار اداره‌ها">
        <div className="space-y-6 p-4">
          {hasAnyPerm(me?.permissions, ["access.users.set_permissions"]) && <StatisticsGrants />}
          {/* داشبورد: مشاهده، تاریخچه و مقایسه (فقط خواندنی) */}
          <StatisticsDashboard />
          {/* تنها فرم ثبت: ریز داده با تجمیع خودکار (پایین به بالا) */}
          <StatisticsAggregate onDirtyChange={setStatisticsDirty} />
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

function WorkHoursEditor({
  initial,
  onClose,
}: {
  initial: number[];
  onClose: () => void;
}) {
  const settings = useApp((s) => s.settings);
  const updateSettings = useApp((s) => s.updateSettings);
  const [days, setDays] = useState<number[]>(initial);
  const [start, setStart] = useState(settings.workStart);
  const [end, setEnd] = useState(settings.workEnd);
  const [pickStart, setPickStart] = useState(false);
  const [pickEnd, setPickEnd] = useState(false);

  return (
    <div className="space-y-4">
      <div>
        <p className="mb-2 text-[14px] font-bold text-csoft">روزهای کاری</p>
        <div className="flex flex-wrap gap-2">
          {J_WEEKDAYS.map((d, i) => {
            const sel = days.includes(i);
            return (
              <button
                key={d}
                onClick={() => setDays((ds) => (sel ? ds.filter((x) => x !== i) : [...ds, i]))}
                className={
                  "rounded-xl border px-3.5 py-2 text-[13.5px] font-bold transition-all active:scale-95 " +
                  (sel ? "border-cprimary bg-cprimary text-white" : "border-cborder bg-ccard2 text-cmuted")
                }
              >
                {d}
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex gap-2">
        <button
          onClick={() => setPickStart(true)}
          className="num flex flex-1 items-center justify-between rounded-xl border border-cborder bg-ccard2 px-3.5 py-3 transition-colors hover:border-cprimary/50"
        >
          <span className="text-[13px] text-cmuted">شروع کار</span>
          <span className="flex items-center gap-1.5 text-[15.5px] font-extrabold">
            <Clock size={13} className="text-cprimary" />
            {fmtTime(start)}
          </span>
        </button>
        <button
          onClick={() => setPickEnd(true)}
          className="num flex flex-1 items-center justify-between rounded-xl border border-cborder bg-ccard2 px-3.5 py-3 transition-colors hover:border-cprimary/50"
        >
          <span className="text-[13px] text-cmuted">پایان کار</span>
          <span className="flex items-center gap-1.5 text-[15.5px] font-extrabold">
            <Clock size={13} className="text-cprimary" />
            {fmtTime(end)}
          </span>
        </button>
      </div>

      <button
        onClick={() => {
          if (days.length === 0) {
            toast.error("حداقل یک روز کاری انتخاب کنید");
            return;
          }
          if (end - start < 120) {
            toast.error("بازه کاری حداقل ۲ ساعت باشد");
            return;
          }
          updateSettings({ workDays: days, workStart: start, workEnd: end });
          toast.success("ساعات کاری ذخیره شد");
          onClose();
        }}
        className="w-full rounded-xl bg-cprimary py-3 text-[15.5px] font-extrabold text-white transition-transform active:scale-[0.98]"
      >
        ذخیره تنظیمات
      </button>

      <TimePickerSheet open={pickStart} onClose={() => setPickStart(false)} value={start} onChange={setStart} />
      <TimePickerSheet open={pickEnd} onClose={() => setPickEnd(false)} value={end} onChange={setEnd} />
    </div>
  );
}

/** برگهٔ ویرایش عناوین جلسات مصوبه — چیپ‌های قابل حذف + افزودن؛ ذخیره با updateSettings */
function CouncilTitlesEditor({
  initial,
  onClose,
}: {
  initial: string[];
  onClose: () => void;
}) {
  const updateSettings = useApp((s) => s.updateSettings);
  const [titles, setTitles] = useState<string[]>(initial);
  const [draft, setDraft] = useState("");

  const addTitle = () => {
    const t = draft.trim();
    if (!t) return;
    if (titles.includes(t)) {
      toast.info("این عنوان قبلاً ثبت شده است");
      return;
    }
    setTitles((list) => [...list, t]);
    setDraft("");
  };

  return (
    <div className="space-y-4">
      <p className="text-[12.5px] leading-5 text-cmuted">
        این عناوین هنگام ثبت «تکلیف جدید» با نوع سند مصوبه، بالای فیلد «عنوان جلسه» به‌صورت دکمهٔ انتخاب سریع نمایش
        داده می‌شوند؛ عنوان دلخواه هم قابل تایپ است.
      </p>

      {titles.length > 0 ? (
        <div className="flex flex-wrap gap-2">
          {titles.map((t) => (
            <span
              key={t}
              className="flex min-h-[38px] max-w-full items-center gap-1.5 rounded-full border border-cborder bg-ccard2 px-3 py-1.5 text-[13.5px] font-bold text-csoft"
            >
              <span className="truncate">{t}</span>
              <button
                onClick={() => setTitles((list) => list.filter((x) => x !== t))}
                aria-label={`حذف عنوان ${t}`}
                className="shrink-0 rounded-full p-0.5 text-cmuted transition-colors hover:text-cdanger"
              >
                <X size={13} aria-hidden />
              </button>
            </span>
          ))}
        </div>
      ) : (
        <p className="rounded-xl border border-dashed border-cborder px-3 py-3 text-center text-[12.5px] font-bold text-cmuted">
          هنوز عنوانی ثبت نشده است
        </p>
      )}

      <div className="flex gap-2">
        <input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              addTitle();
            }
          }}
          placeholder="عنوان جلسهٔ جدید (مثال: شورای مدیران معاونت)"
          aria-label="عنوان جلسهٔ جدید"
          className="min-w-0 flex-1 rounded-xl border border-cborder bg-ccard2 px-3 py-2.5 text-[14px] outline-none focus:border-cprimary/60"
        />
        <button
          onClick={addTitle}
          aria-label="افزودن عنوان"
          className="flex min-h-[42px] shrink-0 items-center gap-1 rounded-xl border border-cborder bg-ccard2 px-3 text-[13.5px] font-bold text-csoft transition-colors hover:border-cprimary/50 hover:text-cprimary"
        >
          <Plus size={14} aria-hidden />
          افزودن
        </button>
      </div>

      <button
        onClick={() => {
          updateSettings({ councilTitles: titles });
          toast.success("عناوین جلسات ذخیره شد");
          onClose();
        }}
        className="w-full rounded-xl bg-cprimary py-3 text-[15.5px] font-extrabold text-white transition-transform active:scale-[0.98]"
      >
        ذخیره عناوین جلسات
      </button>
    </div>
  );
}

/** زنگ هشدار رویدادها فوق‌العاده (WebAudio، بدون فایل صوتی) */
export function playChime() {
  try {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new Ctx();
    const notes = [NOTE_A5, NOTE_D6, NOTE_G6];
    notes.forEach((f, i) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = "sine";
      o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, ctx.currentTime + i * AUDIO_NOTE_INTERVAL);
      g.gain.exponentialRampToValueAtTime(0.22, ctx.currentTime + i * AUDIO_NOTE_INTERVAL + AUDIO_NOTE_ATTACK);
      g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + i * AUDIO_NOTE_INTERVAL + AUDIO_NOTE_DURATION);
      o.connect(g).connect(ctx.destination);
      o.start(ctx.currentTime + i * AUDIO_NOTE_INTERVAL);
      o.stop(ctx.currentTime + i * AUDIO_NOTE_INTERVAL + AUDIO_NOTE_TOTAL);
    });
    setTimeout(() => ctx.close(), AUDIO_CLOSE_TIMEOUT);
  } catch {
    // بی‌صدا در محیط‌های بدون صدا
  }
}

/* ---------------- برگهٔ «دسترسی‌های من» ---------------- */

function MyAccessBody({ data, error }: { data: EffectiveAccess | null; error: string | null }) {
  if (error) {
    return (
      <p className="rounded-xl border border-cdanger/30 bg-cdanger/10 px-3 py-4 text-center text-[13px] font-bold text-cdanger">
        {error}
      </p>
    );
  }
  if (!data) {
    return <p className="py-8 text-center text-[13px] font-bold text-cmuted">در حال بارگذاری…</p>;
  }

  const groups = new Map<string, typeof data.permissions>();
  for (const p of data.permissions) {
    if (!groups.has(p.groupTitle)) groups.set(p.groupTitle, []);
    groups.get(p.groupTitle)!.push(p);
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2 rounded-xl border border-cborder bg-ccard2 px-3 py-2.5">
        <span className="text-[13px] font-bold text-csoft">نقش فعال:</span>
        {data.roleLabel ? (
          <span className="rounded-full bg-cprimary-soft px-2 py-0.5 text-[12px] font-black text-cprimary">
            {data.roleLabel}
          </span>
        ) : (
          <span className="rounded-full bg-cwarn/12 px-2 py-0.5 text-[12px] font-black text-cwarn">بدون نقش فعال</span>
        )}
        <span className="text-[12px] font-semibold text-cmuted">({data.user.roleTitle})</span>
      </div>

      {data.permissions.length === 0 ? (
        <p className="rounded-xl border border-cborder bg-ccard2 px-3 py-4 text-center text-[13px] font-semibold text-cmuted">
          شما مجوز سازمانی فعالی ندارید.
        </p>
      ) : (
        [...groups.entries()].map(([group, perms]) => (
          <div key={group} className="rounded-xl border border-cborder bg-ccard2 p-3">
            <p className="mb-1.5 text-[12px] font-black text-csoft">{group}</p>
            <ul className="space-y-1">
              {perms.map((p) => (
                <li key={p.id} className="text-[12.5px] leading-5">
                  <span className="font-bold text-ctext">{p.title}</span>
                  <span className="font-semibold text-cmuted"> — دامنه: {p.domainLabel}</span>
                </li>
              ))}
            </ul>
          </div>
        ))
      )}

      {data.constraints.length > 0 && (
        <div className="rounded-xl border border-cwarn/30 bg-cwarn/8 p-3">
          <p className="mb-1 text-[12px] font-black text-cwarn">محدودیت‌های مهم</p>
          <ul className="list-inside list-disc space-y-1 text-[11.5px] font-semibold leading-5 text-csoft">
            {data.constraints.map((c, i) => (
              <li key={i}>{c}</li>
            ))}
          </ul>
        </div>
      )}

      <div className="rounded-xl border border-cborder bg-ccard2 p-3">
        <p className="mb-1 text-[12px] font-black text-cmuted">قابلیت‌های هنوز پیاده‌سازی‌نشده</p>
        <ul className="list-inside list-disc space-y-1 text-[11px] font-semibold leading-5 text-cmuted">
          {data.pending.map((c, i) => (
            <li key={i}>{c}</li>
          ))}
        </ul>
      </div>
    </div>
  );
}
