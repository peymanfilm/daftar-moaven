"use client";

// صفحه ۸: تنظیمات دفتر و دسترسی‌ها (Executive Settings)

import { useState } from "react";
import {
  ChevronLeft,
  CalendarDays,
  Volume2,
  Server,
  Moon,
  Sun,
  LogOut,
  RefreshCw,
  Check,
  Clock,
  BellRing,
  MessageSquareText,
  Sunrise,
  Info,
} from "lucide-react";
import { toast } from "sonner";
import { useApp, isAdminRole } from "@/lib/store";
import { useMe } from "@/hooks/use-people";
import { J_WEEKDAYS } from "@/lib/jalali";
import { fmtTime, toFa } from "@/lib/format";
import { SYNC_TIMEOUT, NOTE_A5, NOTE_D6, NOTE_G6, AUDIO_NOTE_INTERVAL, AUDIO_NOTE_DURATION, AUDIO_NOTE_ATTACK, AUDIO_NOTE_TOTAL, AUDIO_CLOSE_TIMEOUT } from "@/lib/constants";
import { isNative } from "@/lib/native";
import { scheduleNativeReminders, sendTestNotification } from "@/lib/native-reminders";
import { Switch } from "@/components/shared/Switch";
import { Sheet, TimePickerSheet } from "./Pickers";
import { SmsSettingsSheet } from "./meeting-sms/SmsSettingsSheet";

export function SettingsScreen() {
  const settings = useApp((s) => s.settings);
  const updateSettings = useApp((s) => s.updateSettings);
  const lastSyncAt = useApp((s) => s.lastSyncAt);
  const syncNow = useApp((s) => s.syncNow);
  const logout = useApp((s) => s.logout);
  // تنظیمات دفتر فقط برای معاون/مسئول دفتر قابل تغییر است (سرور هم PATCH را ۴۰۳ می‌کند)
  const me = useMe();
  const isOffice = isAdminRole(me);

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
        <h1 className="text-[17px] font-extrabold">تنظیمات دفتر و دسترسی‌ها</h1>
        <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-cborder bg-ccard2 text-csoft">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden>
            <circle cx="12" cy="12" r="3.2" />
            <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.01a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.01a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
          </svg>
        </span>
      </header>

      <div className="slim-scroll flex-1 space-y-3 overflow-y-auto px-4 pb-28 pt-3">
        {/* ساعات کاری — برای دفتر قابل ویرایش، برای بقیه فقط نمایش */}
        {isOffice ? (
          <button onClick={() => setHoursOpen(true)} className="glass-card flex w-full items-center gap-3.5 px-4 py-4 text-right transition-colors hover:border-cprimary/40">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-cprimary text-white">
              <CalendarDays size={19} />
            </span>
            <div className="min-w-0 flex-1">
              <h3 className="text-[15.5px] font-extrabold">ساعات کاری معاونت</h3>
              <p className="num mt-1 text-[13px] text-cmuted">
                {daysLabel}، {fmtTime(settings.workStart)} تا {fmtTime(settings.workEnd)}
              </p>
            </div>
            <ChevronLeft size={17} className="shrink-0 text-cmuted" />
          </button>
        ) : (
          <section className="glass-card flex items-center gap-3.5 px-4 py-4">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-cprimary text-white">
              <CalendarDays size={19} />
            </span>
            <div className="min-w-0 flex-1">
              <h3 className="text-[15.5px] font-extrabold">ساعات کاری معاونت</h3>
              <p className="num mt-1 text-[13px] text-cmuted">
                {daysLabel}، {fmtTime(settings.workStart)} تا {fmtTime(settings.workEnd)}
              </p>
            </div>
          </section>
        )}

        {/* هشدار صوتی + یادآور سیستمی — فقط برای دفتر (فراخوانی updateSettings) */}
        {isOffice && (
          <>
            <section className="glass-card flex items-center gap-3.5 px-4 py-4">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-white" style={{ background: "var(--indigo)" }}>
                <Volume2 size={19} />
              </span>
              <div className="min-w-0 flex-1">
                <h3 className="text-[15.5px] font-extrabold">هشدار صوتی اختصاصی</h3>
                <p className="mt-1 text-[13px] text-cmuted">رویدادها فوق‌العاده و محرمانه (زنگ ویژه)</p>
              </div>
              <Switch
                checked={settings.specialAlert}
                onChange={(v) => {
                  updateSettings({ specialAlert: v });
                  if (v) playChime();
                  toast.success(v ? "هشدار صوتی ویژه فعال شد" : "هشدار صوتی ویژه غیرفعال شد");
                }}
              />
            </section>

            {/* یادآور سیستمی — حتی وقتی اپ بسته است */}
            <section className="glass-card px-4 py-4">
          <div className="flex items-center gap-3.5">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-cprimary text-white">
              <BellRing size={19} />
            </span>
            <div className="min-w-0 flex-1">
              <h3 className="text-[15.5px] font-extrabold">یادآور اعلان سیستمی</h3>
              <p className="mt-1 text-[13px] leading-5 text-cmuted">
                یادآوری رویدادها حتی وقتی برنامه بسته است (اعلان اندروید)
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
              {/* فاصله یادآوری */}
              <p className="mb-2 mt-4 text-[13.5px] font-bold text-csoft">فاصله یادآوری قبل از رویداد</p>
              <div className="grid grid-cols-4 gap-2">
                {[5, 10, 15, 30].map((mm) => (
                  <button
                    key={mm}
                    onClick={() => {
                      updateSettings({ reminderLead: mm });
                      toast.success(`یادآوری ${toFa(mm)} دقیقه قبل از رویداد`);
                    }}
                    className={
                      "num flex items-center justify-center rounded-xl border py-2.5 text-[14px] font-extrabold transition-all " +
                      (settings.reminderLead === mm
                        ? "border-cprimary bg-cprimary-soft text-cprimary"
                        : "border-cborder bg-ccard2 text-cmuted")
                    }
                  >
                    {toFa(mm)}
                    <span className="mr-1 text-[11px] font-bold">دقیقه</span>
                  </button>
                ))}
              </div>

              {/* خلاصه صبحگاهی */}
              <div className="mt-4 flex items-center gap-3.5 border-t border-cborder pt-3.5">
                <span
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-white"
                  style={{ background: "var(--indigo)" }}
                >
                  <Sunrise size={17} />
                </span>
                <div className="min-w-0 flex-1">
                  <h4 className="text-[14.5px] font-extrabold">خلاصه برنامه صبح</h4>
                  <p className="num mt-0.5 text-[12.5px] text-cmuted">
                    هر روز ساعت {fmtTime(settings.digestMin)} — تعداد رویدادها و تکالیف موعددار
                  </p>
                </div>
                <Switch
                  checked={settings.morningDigest}
                  onChange={(v) => {
                    updateSettings({ morningDigest: v });
                    toast.success(v ? "خلاصه صبح فعال شد" : "خلاصه صبح خاموش شد");
                  }}
                />
              </div>
              {settings.morningDigest && (
                <button
                  onClick={() => setDigestPick(true)}
                  className="num mt-2.5 flex w-full items-center justify-between rounded-xl border border-cborder bg-ccard2 px-3.5 py-3 transition-colors hover:border-cprimary/50"
                >
                  <span className="text-[13px] text-cmuted">ساعت ارسال خلاصه</span>
                  <span className="flex items-center gap-1.5 text-[15.5px] font-extrabold">
                    <Clock size={13} className="text-cprimary" />
                    {fmtTime(settings.digestMin)}
                  </span>
                </button>
              )}

              <p className="mt-3 flex items-start gap-1.5 rounded-xl border border-cborder bg-ccard2/60 px-3 py-2.5 text-[12px] font-bold leading-4.5 text-cmuted">
                <Info size={13} className="mt-0.5 shrink-0 text-cprimary" />
                {!isNative()
                  ? "در پیش‌نمایش وب بی‌اثر است؛ روی گوشی (APK) اعلان‌های واقعی حتی با بسته بودن برنامه ارسال می‌شوند."
                  : "اعلان‌ها با تقویم شما سینک می‌مانند؛ با هر تغییر رویداد، زمان‌بندی خودکار به‌روز می‌شود."}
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
                  className="mt-2.5 flex w-full items-center justify-center gap-2 rounded-xl border border-cborder bg-ccard2 py-3 text-[13.5px] font-extrabold text-csoft transition-colors hover:border-cprimary/50 hover:text-cprimary"
                >
                  <BellRing size={15} className="text-cprimary" />
                  ارسال اعلان آزمایشی
                </button>
              )}
            </>
          )}
            </section>

            {/* تنظیمات پیامک — پل دستگاه (ارسال با گوشی شخصی) */}
            <section
              role="button"
              tabIndex={0}
              onClick={() => setSmsSheetOpen(true)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") setSmsSheetOpen(true);
              }}
              className="glass-card flex cursor-pointer items-center gap-3.5 px-4 py-4 transition-colors hover:border-cprimary/40"
            >
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-csuccess/15 text-csuccess">
                <MessageSquareText size={19} />
              </span>
              <div className="min-w-0 flex-1">
                <h3 className="text-[15.5px] font-extrabold">پیامک سازمانی</h3>
                <p className="mt-1 text-[13px] leading-5 text-cmuted">
                  روش ارسال دعوت‌نامه و یادآوری — پنل سازمانی یا پل دستگاه (سیم‌کارت شخصی)
                </p>
              </div>
              <ChevronLeft size={18} className="shrink-0 text-cmuted" aria-hidden />
            </section>
          </>
        )}

        {/* حالت فقط-نمایش برای غیر دفتر — اطلاع‌رسانی + وضعیت یادآورها به شکل چیپ متنی */}
        {!isOffice && (
          <>
            <section className="glass-card flex items-start gap-3 px-4 py-4">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-cprimary-soft text-cprimary">
                <Info size={19} />
              </span>
              <div className="min-w-0 flex-1">
                <h3 className="text-[15.5px] font-extrabold">تنظیمات دفتر</h3>
                <p className="mt-1 text-[13px] leading-5 text-cmuted">
                  تنظیمات دفتر فقط توسط معاون یا مسئول دفتر قابل تغییر است.
                </p>
              </div>
            </section>

            <section className="glass-card px-4 py-4">
              <div className="flex items-center gap-3.5">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-cprimary text-white">
                  <BellRing size={19} />
                </span>
                <div className="min-w-0 flex-1">
                  <h3 className="text-[15.5px] font-extrabold">یادآورها و اعلان‌ها</h3>
                  <p className="mt-1 text-[13px] leading-5 text-cmuted">وضعیت فعلی — فقط برای نمایش</p>
                </div>
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                <span className="rounded-full border border-cborder bg-ccard2 px-3 py-1.5 text-[12.5px] font-bold text-csoft">
                  {settings.specialAlert ? "هشدار صوتی ویژه: فعال" : "هشدار صوتی ویژه: غیرفعال"}
                </span>
                <span className="num rounded-full border border-cborder bg-ccard2 px-3 py-1.5 text-[12.5px] font-bold text-csoft">
                  {settings.sysReminders
                    ? `یادآور سیستمی: ${toFa(settings.reminderLead)} دقیقه قبل`
                    : "یادآور سیستمی: غیرفعال"}
                </span>
                <span className="num rounded-full border border-cborder bg-ccard2 px-3 py-1.5 text-[12.5px] font-bold text-csoft">
                  {settings.morningDigest ? `خلاصه صبح: ${fmtTime(settings.digestMin)}` : "خلاصه صبح: غیرفعال"}
                </span>
              </div>
            </section>
          </>
        )}

        {/* وضعیت سرور */}
        <section className="glass-card flex items-center gap-3.5 px-4 py-4">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-csuccess text-white">
            <Server size={19} />
          </span>
          <div className="min-w-0 flex-1">
            <h3 className="text-[15.5px] font-extrabold">وضعیت سرور سازمان</h3>
            <p className="mt-1 flex items-center gap-1.5 text-[13px] font-bold text-csuccess">
              <span className="h-1.5 w-1.5 rounded-full bg-csuccess pulse-dot" />
              متصل و همگام‌سازی لحظه‌ای
            </p>
            <p className="num mt-0.5 text-[12px] text-cmuted">
              آخرین همگام‌سازی: {new Date(lastSyncAt || Date.now()).toLocaleTimeString("fa-IR")}
            </p>
          </div>
          <button
            onClick={() => {
              setSpin(true);
              setTimeout(() => {
                syncNow();
                setSpin(false);
                toast.success("همگام‌سازی با سرور سازمان انجام شد");
              }, SYNC_TIMEOUT);
            }}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-cborder bg-ccard2 text-csoft transition-colors hover:text-cprimary"
            aria-label="همگام‌سازی"
          >
            <RefreshCw size={16} className={spin ? "animate-spin" : ""} />
          </button>
        </section>

        {/* حالت نمایش — تغییر پوسته فقط برای دفتر (PATCH تنظیمات محافظت‌شده است) */}
        <section className="glass-card px-4 py-4">
          <div className="flex items-center gap-3.5">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-white" style={{ background: "var(--indigo)" }}>
              {settings.theme === "dark" ? <Moon size={19} /> : <Sun size={19} />}
            </span>
            <div className="min-w-0 flex-1">
              <h3 className="text-[15.5px] font-extrabold">حالت نمایش</h3>
              <p className="mt-1 text-[13px] text-cmuted">
                {settings.theme === "dark" ? "پوسته تیره سازمانی (مناسب نور کم)" : "پوسته روشن سازمانی"}
              </p>
            </div>
          </div>
          {isOffice ? (
            <div className="mt-3 grid grid-cols-2 gap-2">
              <button
                onClick={() => applyTheme("dark")}
                className={
                  "flex items-center justify-center gap-2 rounded-xl border py-2.5 text-[14px] font-bold transition-all " +
                  (settings.theme === "dark"
                    ? "border-cprimary bg-cprimary-soft text-cprimary"
                    : "border-cborder bg-ccard2 text-cmuted")
                }
              >
                <Moon size={14} />
                پوسته تیره
                {settings.theme === "dark" && <Check size={13} />}
              </button>
              <button
                onClick={() => applyTheme("light")}
                className={
                  "flex items-center justify-center gap-2 rounded-xl border py-2.5 text-[14px] font-bold transition-all " +
                  (settings.theme === "light"
                    ? "border-cprimary bg-cprimary-soft text-cprimary"
                    : "border-cborder bg-ccard2 text-cmuted")
                }
              >
                <Sun size={14} />
                پوسته روشن
                {settings.theme === "light" && <Check size={13} />}
              </button>
            </div>
          ) : (
            <p className="mt-3 rounded-xl border border-cborder bg-ccard2/60 px-3 py-2.5 text-[12px] font-bold leading-4.5 text-cmuted">
              تغییر پوسته توسط معاون یا مسئول دفتر انجام می‌شود.
            </p>
          )}
        </section>

        {/* خروج */}
        <button
          onClick={() => {
            logout();
            toast.info("از حساب خارج شدید");
          }}
          className="glass-card flex w-full items-center gap-3.5 px-4 py-4 text-right transition-colors hover:border-cdanger/40"
        >
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-cdanger/15 text-cdanger">
            <LogOut size={19} />
          </span>
          <div className="flex-1">
            <h3 className="text-[15.5px] font-extrabold text-cdanger">خروج از حساب کاربری</h3>
            <p className="mt-1 text-[12.5px] text-cmuted">پایان نشست مسئول دفتر معاونت</p>
          </div>
        </button>

        <p className="pt-2 text-center text-[12px] leading-5 text-cmuted">
          نسخه ۱.۴.۰ — سامانه کارساز معاونت
          <br />
          همگام با تقویم سازمانی و سرور داخلی
        </p>
      </div>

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
