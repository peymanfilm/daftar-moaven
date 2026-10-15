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
} from "lucide-react";
import { toast } from "sonner";
import { useApp } from "@/lib/store";
import { J_WEEKDAYS } from "@/lib/jalali";
import { fmtTime, toFa } from "@/lib/format";
import { Switch } from "./CreateMeetingScreen";
import { Sheet, TimePickerSheet } from "./Pickers";

export function SettingsScreen() {
  const settings = useApp((s) => s.settings);
  const updateSettings = useApp((s) => s.updateSettings);
  const lastSyncAt = useApp((s) => s.lastSyncAt);
  const syncNow = useApp((s) => s.syncNow);
  const logout = useApp((s) => s.logout);

  const [hoursOpen, setHoursOpen] = useState(false);
  const [spin, setSpin] = useState(false);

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
        <div className="pointer-events-none absolute inset-x-0 top-0 h-16" style={{ background: "radial-gradient(50% 100% at 50% 0%, var(--header-glow), transparent)" }} />
        <h1 className="text-[15px] font-extrabold">تنظیمات دفتر و دسترسی‌ها</h1>
        <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-cborder bg-ccard2 text-csoft">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden>
            <circle cx="12" cy="12" r="3.2" />
            <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.01a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.01a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
          </svg>
        </span>
      </header>

      <div className="slim-scroll flex-1 space-y-3 overflow-y-auto px-4 pb-28 pt-3">
        {/* ساعات کاری */}
        <button onClick={() => setHoursOpen(true)} className="glass-card flex w-full items-center gap-3.5 px-4 py-4 text-right transition-colors hover:border-cprimary/40">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-cprimary text-white shadow-[0_10px_24px_-8px_rgba(47,125,246,.7)]">
            <CalendarDays size={19} />
          </span>
          <div className="min-w-0 flex-1">
            <h3 className="text-[13.5px] font-extrabold">ساعات کاری معاونت</h3>
            <p className="num mt-1 text-[11px] text-cmuted">
              {daysLabel}، {fmtTime(settings.workStart)} تا {fmtTime(settings.workEnd)}
            </p>
          </div>
          <ChevronLeft size={17} className="shrink-0 text-cmuted" />
        </button>

        {/* هشدار صوتی */}
        <section className="glass-card flex items-center gap-3.5 px-4 py-4">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-white" style={{ background: "#8b5cf6", boxShadow: "0 10px 24px -8px rgba(139,92,246,.6)" }}>
            <Volume2 size={19} />
          </span>
          <div className="min-w-0 flex-1">
            <h3 className="text-[13.5px] font-extrabold">هشدار صوتی اختصاصی</h3>
            <p className="mt-1 text-[11px] text-cmuted">جلسات فوق‌العاده و محرمانه (زنگ ویژه)</p>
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

        {/* وضعیت سرور */}
        <section className="glass-card flex items-center gap-3.5 px-4 py-4">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-csuccess text-white shadow-[0_10px_24px_-8px_rgba(34,197,94,.6)]">
            <Server size={19} />
          </span>
          <div className="min-w-0 flex-1">
            <h3 className="text-[13.5px] font-extrabold">وضعیت سرور سازمان</h3>
            <p className="mt-1 flex items-center gap-1.5 text-[11px] font-bold text-csuccess">
              <span className="h-1.5 w-1.5 rounded-full bg-csuccess pulse-dot" />
              متصل و همگام‌سازی لحظه‌ای
            </p>
            <p className="num mt-0.5 text-[10px] text-cmuted">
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
              }, 800);
            }}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-cborder bg-ccard2 text-csoft transition-colors hover:text-cprimary"
            aria-label="همگام‌سازی"
          >
            <RefreshCw size={16} className={spin ? "animate-spin" : ""} />
          </button>
        </section>

        {/* حالت نمایش */}
        <section className="glass-card px-4 py-4">
          <div className="flex items-center gap-3.5">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-white" style={{ background: "#4f6ef7", boxShadow: "0 10px 24px -8px rgba(79,110,247,.6)" }}>
              {settings.theme === "dark" ? <Moon size={19} /> : <Sun size={19} />}
            </span>
            <div className="min-w-0 flex-1">
              <h3 className="text-[13.5px] font-extrabold">حالت نمایش</h3>
              <p className="mt-1 text-[11px] text-cmuted">
                {settings.theme === "dark" ? "پوسته تیره سازمانی (مناسب نور کم)" : "پوسته روشن سازمانی"}
              </p>
            </div>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <button
              onClick={() => applyTheme("dark")}
              className={
                "flex items-center justify-center gap-2 rounded-xl border py-2.5 text-[12px] font-bold transition-all " +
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
                "flex items-center justify-center gap-2 rounded-xl border py-2.5 text-[12px] font-bold transition-all " +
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
            <h3 className="text-[13.5px] font-extrabold text-cdanger">خروج از حساب کاربری</h3>
            <p className="mt-1 text-[10.5px] text-cmuted">پایان نشست مسئول دفتر معاونت</p>
          </div>
        </button>

        <p className="pt-2 text-center text-[10px] leading-5 text-cmuted">
          نسخه ۱.۰.۰ — سامانه مدیریت زمان مدیران معاونت
          <br />
          همگام با تقویم سازمانی و سرور داخلی
        </p>
      </div>

      {/* برگه ساعات کاری */}
      <Sheet open={hoursOpen} onClose={() => setHoursOpen(false)} title="ساعات کاری و بازه‌های مجاز وقت‌دهی">
        <WorkHoursEditor
          initial={workDays}
          onClose={() => setHoursOpen(false)}
        />
      </Sheet>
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
        <p className="mb-2 text-[12px] font-bold text-csoft">روزهای کاری</p>
        <div className="flex flex-wrap gap-2">
          {J_WEEKDAYS.map((d, i) => {
            const sel = days.includes(i);
            return (
              <button
                key={d}
                onClick={() => setDays((ds) => (sel ? ds.filter((x) => x !== i) : [...ds, i]))}
                className={
                  "rounded-xl border px-3.5 py-2 text-[11.5px] font-bold transition-all active:scale-95 " +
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
          <span className="text-[11px] text-cmuted">شروع کار</span>
          <span className="flex items-center gap-1.5 text-[13.5px] font-extrabold">
            <Clock size={13} className="text-cprimary" />
            {fmtTime(start)}
          </span>
        </button>
        <button
          onClick={() => setPickEnd(true)}
          className="num flex flex-1 items-center justify-between rounded-xl border border-cborder bg-ccard2 px-3.5 py-3 transition-colors hover:border-cprimary/50"
        >
          <span className="text-[11px] text-cmuted">پایان کار</span>
          <span className="flex items-center gap-1.5 text-[13.5px] font-extrabold">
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
        className="w-full rounded-xl bg-cprimary py-3 text-[13.5px] font-extrabold text-white shadow-[0_12px_30px_-10px_rgba(47,125,246,.7)] transition-transform active:scale-[0.98]"
      >
        ذخیره تنظیمات
      </button>

      <TimePickerSheet open={pickStart} onClose={() => setPickStart(false)} value={start} onChange={setStart} />
      <TimePickerSheet open={pickEnd} onClose={() => setPickEnd(false)} value={end} onChange={setEnd} />
    </div>
  );
}

/** زنگ هشدار جلسات فوق‌العاده (WebAudio، بدون فایل صوتی) */
export function playChime() {
  try {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new Ctx();
    const notes = [880, 1174.66, 1567.98];
    notes.forEach((f, i) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = "sine";
      o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, ctx.currentTime + i * 0.16);
      g.gain.exponentialRampToValueAtTime(0.22, ctx.currentTime + i * 0.16 + 0.03);
      g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + i * 0.16 + 0.3);
      o.connect(g).connect(ctx.destination);
      o.start(ctx.currentTime + i * 0.16);
      o.stop(ctx.currentTime + i * 0.16 + 0.32);
    });
    setTimeout(() => ctx.close(), 1500);
  } catch {
    // بی‌صدا در محیط‌های بدون صدا
  }
}
