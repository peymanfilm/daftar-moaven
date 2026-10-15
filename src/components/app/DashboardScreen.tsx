"use client";

// صفحه ۲: میزکار و تقویم اجرایی معاونت — نسخهٔ Flat (بدون گرادیان، بدون سایه)
// اصول این بازطراحی بر اساس بازخورد کاربر:
//  ۱) هیچ گرادیانی در کارت‌ها — رنگ تختِ سازمانی به‌صورت «نوار باریک کنار کارت + چیپ نوع»
//  ۲) هیچ سایه‌ای روی دکمه‌ها و عناصر صفحه — تأکید فقط با رنگ و حاشیه
//  ۳) عنوان جلسات با کنتراست بالا: متن تیره روی کارت روشن (در تم تیره برعکس)
//  ۴) گپ‌های آزاد: بلوک سبزِ خط‌چین با «بازهٔ ساعتی درشت» → در یک نگاه مشخص است
//  ۵) همهٔ ساعت‌های محور دقیقاً یک سایز/یک وزن/یک ارتفاع خط (حتی «الان» و انتهای روز)
//  ۶) چیدمان خلوت: نوار روز → فیلتر → سوییچ روز/هفته → نوار خلاصهٔ تک‌ردیفی → خط زمانی

import { useEffect, useMemo, useRef, useState } from "react";
import {
  CalendarDays,
  CalendarX2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Coffee,
  MapPin,
  Plus,
  Search,
  Settings,
  X,
} from "lucide-react";
import { useApp } from "@/lib/store";
import type { Meeting, ParticipantStatus } from "@/lib/types";
import { personById } from "@/lib/data";
import { Avatar } from "./Avatar";
import {
  addDaysKey,
  dateToKey,
  diffDaysKeys,
  fmtJDate,
  jalaliDow,
  keyToDate,
  parseJKey,
  J_MONTHS,
  J_WEEKDAYS,
} from "@/lib/jalali";
import { fmtTime, fmtDuration, toFa } from "@/lib/format";
import { JalaliDatePicker } from "./Pickers";
import { SearchScreen } from "./SearchScreen";

type Filter = "boss" | "dg" | "me" | "all";

// ---------------- ردیف قابل کشیدن با دست ----------------
// لمس: اسکرول افقی طبیعی مرورگر (با مومنتوم) | ماوس: درگ با Pointer Event
// بعد از درگ، کلیک ناخواسته روی چیپ‌ها خنثی می‌شود و چیپ انتخاب‌شده خودکار وسط ردیف می‌آید.

function ScrollRow({
  className,
  children,
  activeKey,
}: {
  className: string;
  children: React.ReactNode;
  activeKey?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const dragged = useRef(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let down = false;
    let startX = 0;
    let startScroll = 0;

    const onDown = (e: PointerEvent) => {
      if (e.pointerType !== "mouse" || e.button !== 0) return; // لمس: اسکرول بومی
      down = true;
      dragged.current = false;
      startX = e.clientX;
      startScroll = el.scrollLeft;
    };
    const onMove = (e: PointerEvent) => {
      if (!down) return;
      const dx = e.clientX - startX;
      if (Math.abs(dx) > 4) {
        dragged.current = true;
        el.scrollLeft = startScroll - dx; // در RTL هم جهت درست است
      }
    };
    const onUp = () => {
      if (!down) return;
      down = false;
      if (dragged.current) setTimeout(() => (dragged.current = false), 60);
    };

    el.addEventListener("pointerdown", onDown);
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    return () => {
      el.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    };
  }, []);

  // آوردن خودکار چیپ فعال به میانهٔ ردیف (مثلاً بعد از انتخاب تاریخ از تقویم)
  useEffect(() => {
    const el = ref.current;
    if (!el || activeKey === undefined) return;
    const target = el.querySelector<HTMLElement>('[data-active="true"]');
    if (!target) return;
    const row = el.getBoundingClientRect();
    const t = target.getBoundingClientRect();
    const delta = t.left + t.width / 2 - (row.left + row.width / 2);
    if (Math.abs(delta) > 10) el.scrollTo({ left: el.scrollLeft + delta, behavior: "smooth" });
  }, [activeKey]);

  return (
    <div
      ref={ref}
      className={className + " no-scrollbar cursor-grab select-none active:cursor-grabbing"}
      onClickCapture={(e) => {
        if (dragged.current) {
          e.preventDefault();
          e.stopPropagation();
          dragged.current = false;
        }
      }}
    >
      {children}
    </div>
  );
}

// فیلترها بدون آیکون — خلوت‌تر و خواناتر
const FILTERS: { key: Filter; label: string }[] = [
  { key: "boss", label: "جلسات رئیس" },
  { key: "dg", label: "جلسات مدیرکل" },
  { key: "me", label: "تقویم من" },
  { key: "all", label: "همه جلسات" },
];

// رنگ تختِ سازمانی هر نوع جلسه — بدون گرادیان (روی هر دو تم با متن سفید کنتراست ≥ 4.5)
const TYPE_STYLE: Record<string, { solid: string; short: string }> = {
  urgent: { solid: "#dc2626", short: "فوری" },
  internal: { solid: "#2563eb", short: "داخلی" },
  guest: { solid: "#0f766e", short: "میهمان" },
  prayer: { solid: "#15803d", short: "نماز" },
};

// وضعیت اعضای جلسه (مطابق صفحهٔ جزئیات)
const P_STATUS: Record<ParticipantStatus, { label: string; color: string }> = {
  accepted: { label: "تأیید کرده", color: "var(--success)" },
  pending: { label: "در انتظار پاسخ", color: "var(--warn)" },
  declined: { label: "اعلام عدم حضور", color: "var(--danger)" },
};

// کلاس یکدست «همهٔ» ساعت‌های خط زمانی: یک سایز، یک وزن، یک ارتفاع خط، ارقام هم‌عرض
const AXIS_TIME_CLASS = "num whitespace-nowrap text-[12px] font-bold leading-[18px]";

export function DashboardScreen({
  onOpenMeeting,
  onCreate,
  onSettings,
}: {
  onOpenMeeting: (id: string) => void;
  onCreate: () => void;
  onSettings: () => void;
}) {
  const meetings = useApp((s) => s.meetings);
  const settings = useApp((s) => s.settings);
  const [selectedDate, setSelectedDate] = useState(() => dateToKey(new Date()));
  const [filter, setFilter] = useState<Filter>("boss");
  const [now, setNow] = useState(() => new Date());
  const [pickDate, setPickDate] = useState(false);
  const [membersOf, setMembersOf] = useState<Meeting | null>(null);
  const [view, setView] = useState<"day" | "week">("day");
  const [weekOffset, setWeekOffset] = useState(0); // ۰ = هفتهٔ جاری
  const [searchOpen, setSearchOpen] = useState(false);

  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 30000);
    return () => clearInterval(t);
  }, []);

  const nowMin = now.getHours() * 60 + now.getMinutes();
  const todayKey = dateToKey(now);
  const isToday = selectedDate === todayKey;

  // نوار دسترسی سریع: امروز، فردا، پس‌فردا + بقیه روزهای هفته (بدون جمعه)
  const weekDays = useMemo(() => {
    const days: { key: string; label: string }[] = [];
    let k = todayKey;
    let guard = 0;
    while (days.length < 7 && guard < 15) {
      guard++;
      const d = keyToDate(k);
      const wd = jalaliDow(d);
      if (wd !== 6) {
        const rel = diffDaysKeys(k, todayKey);
        const name =
          wd === 0
            ? "شنبه"
            : wd === 1
              ? "یکشنبه"
              : wd === 2
                ? "دوشنبه"
                : wd === 3
                  ? "سه‌شنبه"
                  : wd === 4
                    ? "چهارشنبه"
                    : "پنجشنبه";
        days.push({ key: k, label: rel === 0 ? "امروز" : rel === 1 ? "فردا" : rel === 2 ? "پس‌فردا" : name });
      }
      k = addDaysKey(k, 1);
    }
    return days;
  }, [todayKey]);

  // ---------- نمای هفته: محاسبهٔ هفتهٔ جلالی (شنبه تا جمعه) ----------
  const todayWeekStart = useMemo(() => addDaysKey(todayKey, -jalaliDow(keyToDate(todayKey))), [todayKey]);
  const weekStartKey = useMemo(() => addDaysKey(todayWeekStart, weekOffset * 7), [todayWeekStart, weekOffset]);
  const weekDayKeys = useMemo(() => Array.from({ length: 7 }, (_, i) => addDaysKey(weekStartKey, i)), [weekStartKey]);

  // جلسات هر روز هفته با فیلتر فعلی
  const weekByDay = useMemo(() => {
    const map: Record<string, Meeting[]> = {};
    for (const k of weekDayKeys) map[k] = [];
    for (const m of meetings) {
      if (map[m.dateKey] && (filter === "all" || m.owners.includes(filter))) map[m.dateKey].push(m);
    }
    for (const k of weekDayKeys) map[k].sort((a, b) => a.start - b.start);
    return map;
  }, [meetings, weekDayKeys, filter]);

  // آمار هفته (بدون نماز، هماهنگ با خلاصهٔ روز)
  const weekStats = useMemo(() => {
    const real = Object.values(weekByDay).flat().filter((m) => m.type !== "prayer");
    const totalMin = real.reduce((n, m) => n + (m.end - m.start), 0);
    let busiest: string | null = null;
    let best = -1;
    for (const k of weekDayKeys) {
      const mins = (weekByDay[k] ?? [])
        .filter((m) => m.type !== "prayer")
        .reduce((n, m) => n + (m.end - m.start), 0);
      if (mins > best) {
        best = mins;
        busiest = k;
      }
    }
    return { count: real.length, totalMin, busiest: best > 0 ? busiest : null };
  }, [weekByDay, weekDayKeys]);

  // عنوان بازهٔ هفته، مثال: «۲۵ مهر تا ۱ آبان ۱۴۰۴»
  const weekTitle = useMemo(() => {
    const s = parseJKey(weekStartKey);
    const e = parseJKey(addDaysKey(weekStartKey, 6));
    const tail = ` ${toFa(e.jy)}`;
    if (s.jy !== e.jy) return `${toFa(s.jd)} ${J_MONTHS[s.jm - 1]} ${toFa(s.jy)} تا ${toFa(e.jd)} ${J_MONTHS[e.jm - 1]}${tail}`;
    if (s.jm !== e.jm) return `${toFa(s.jd)} ${J_MONTHS[s.jm - 1]} تا ${toFa(e.jd)} ${J_MONTHS[e.jm - 1]}${tail}`;
    return `${toFa(s.jd)} تا ${toFa(e.jd)} ${J_MONTHS[s.jm - 1]}${tail}`;
  }, [weekStartKey]);

  // سوییچ نمای روز/هفته — هنگام ورود به هفته، هفتهٔ روز انتخاب‌شده نمایش داده شود
  const selectView = (v: "day" | "week") => {
    if (v === "week") {
      const targetWeek = addDaysKey(selectedDate, -jalaliDow(keyToDate(selectedDate)));
      setWeekOffset(Math.round(diffDaysKeys(targetWeek, todayWeekStart) / 7));
    }
    setView(v);
  };

  const dayAll = useMemo(() => meetings.filter((m) => m.dateKey === selectedDate), [meetings, selectedDate]);

  const dayMeetings = useMemo(
    () => dayAll.filter((m) => filter === "all" || m.owners.includes(filter)).sort((a, b) => a.start - b.start),
    [dayAll, filter],
  );

  // خلاصهٔ تک‌ردیفی: تعداد، اولین جلسه، بعدی (امروز) یا آخرین (سایر روزها)
  const summary = useMemo(() => {
    const real = dayMeetings.filter((m) => m.type !== "prayer");
    const first = real[0];
    const last = real[real.length - 1];
    const next = isToday ? real.find((m) => m.end > nowMin) : undefined;
    return {
      count: real.length,
      first: first?.start,
      next: isToday ? next?.start : last?.end,
    };
  }, [dayMeetings, nowMin, isToday]);

  return (
    <div className="flex h-full flex-col">
      {/* هدر ساده — بدون هاله و گرادیان */}
      <header className="flex items-center gap-2 px-4 pb-2 pt-4">
        <button
          onClick={onSettings}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-cborder bg-ccard2 text-csoft transition-colors hover:text-cprimary"
          aria-label="تنظیمات"
        >
          <Settings size={19} />
        </button>
        <h1 className="min-w-0 flex-1 truncate text-center text-[15px] font-extrabold">میزکار و تقویم اجرایی معاونت</h1>
        <div className="flex shrink-0 items-center gap-2">
          <button
            onClick={() => setSearchOpen(true)}
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-cborder bg-ccard2 text-csoft transition-colors hover:text-cprimary"
            aria-label="جستجوی جلسات"
          >
            <Search size={19} />
          </button>
          <button
            onClick={() => setPickDate(true)}
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-cborder bg-ccard2 text-csoft transition-colors hover:text-cprimary"
            aria-label="انتخاب تاریخ"
          >
            <CalendarDays size={19} />
          </button>
        </div>
      </header>

      <div className="slim-scroll min-h-0 flex-1 overflow-y-auto px-4 pb-28 pt-1">
        {/* نوار روزها — دو خطی، قابل کشیدن با دست */}
        <ScrollRow className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1" activeKey={selectedDate}>
          {weekDays.map((d) => {
            const sel = d.key === selectedDate;
            const j = parseJKey(d.key);
            return (
              <button
                key={d.key}
                data-active={sel ? "true" : "false"}
                onClick={() => setSelectedDate(d.key)}
                className={
                  "flex min-w-[68px] shrink-0 flex-col items-center gap-0.5 rounded-2xl border px-3 py-2 transition-all active:scale-95 " +
                  (sel ? "border-cprimary bg-cprimary text-white" : "border-cborder bg-ccard2 text-csoft")
                }
              >
                <span className={"text-[10.5px] font-bold " + (d.label === "امروز" && !sel ? "text-cprimary" : "")}>
                  {d.label}
                </span>
                <span className={"num whitespace-nowrap text-[12px] font-extrabold " + (sel ? "" : "text-ctext")}>
                  {toFa(j.jd)} <span className="text-[9.5px] font-semibold opacity-75">{J_MONTHS[j.jm - 1]}</span>
                </span>
              </button>
            );
          })}
        </ScrollRow>

        {/* فیلتر تقویم — چیپ‌های متنی ساده */}
        <ScrollRow className="-mx-4 mt-3 flex gap-2 overflow-x-auto px-4">
          {FILTERS.map((f) => {
            const sel = filter === f.key;
            return (
              <button
                key={f.key}
                onClick={() => setFilter(f.key)}
                className={
                  "shrink-0 rounded-full border px-3.5 py-1.5 text-[12px] font-bold transition-all active:scale-95 " +
                  (sel ? "border-cprimary bg-cprimary text-white" : "border-cborder bg-ccard2 text-csoft")
                }
              >
                {f.label}
              </button>
            );
          })}
        </ScrollRow>

        {/* سوییچ نمای روز/هفته + عنوان بازهٔ هفته */}
        <div className="mt-3 flex items-center justify-between gap-2">
          <div className="flex rounded-xl border border-cborder bg-ccard2 p-0.5" role="tablist" aria-label="نوع نمایش تقویم">
            {(["day", "week"] as const).map((v) => (
              <button
                key={v}
                role="tab"
                aria-selected={view === v}
                onClick={() => selectView(v)}
                className={
                  "rounded-[10px] px-4 py-1.5 text-[12px] font-extrabold transition-all active:scale-95 " +
                  (view === v ? "bg-cprimary text-white" : "text-csoft")
                }
              >
                {v === "day" ? "روز" : "هفته"}
              </button>
            ))}
          </div>
          {view === "week" && <span className="num truncate text-[11px] font-bold text-cmuted">{weekTitle}</span>}
        </div>

        {/* ناوبری هفته — فقط در نمای هفته */}
        {view === "week" && (
          <div className="mt-2.5 flex items-center justify-between">
            <button
              onClick={() => setWeekOffset((o) => o - 1)}
              className="flex items-center gap-0.5 rounded-full border border-cborder bg-ccard2 px-3 py-1.5 text-[11.5px] font-bold text-csoft transition-all active:scale-95"
            >
              <ChevronRight size={14} />
              هفتهٔ قبل
            </button>
            <button
              onClick={() => setWeekOffset(0)}
              disabled={weekOffset === 0}
              className={
                "rounded-full border border-cborder bg-ccard2 px-3 py-1.5 text-[11.5px] font-bold transition-all active:scale-95 " +
                (weekOffset === 0 ? "text-cmuted opacity-40" : "text-cprimary")
              }
            >
              این هفته
            </button>
            <button
              onClick={() => setWeekOffset((o) => o + 1)}
              className="flex items-center gap-0.5 rounded-full border border-cborder bg-ccard2 px-3 py-1.5 text-[11.5px] font-bold text-csoft transition-all active:scale-95"
            >
              هفتهٔ بعد
              <ChevronLeft size={14} />
            </button>
          </div>
        )}

        {/* خلاصهٔ در یک نگاه — در روز: آمار روز؛ در هفته: آمار کل هفته */}
        {view === "day" ? (
          <div className="glass-card mt-3 grid grid-cols-3 overflow-hidden">
            <Stat value={toFa(summary.count)} label="تعداد جلسات" className="border-e border-cborder" />
            <Stat
              value={summary.first !== undefined ? fmtTime(summary.first) : "—"}
              label="اولین جلسه"
              className="border-e border-cborder"
            />
            <Stat
              value={summary.next !== undefined ? fmtTime(summary.next) : "—"}
              label={isToday ? "جلسه بعدی" : "آخرین جلسه"}
              tone="var(--primary)"
              pulse={isToday && summary.next !== undefined}
            />
          </div>
        ) : (
          <div className="glass-card mt-3 grid grid-cols-3 overflow-hidden">
            <Stat value={toFa(weekStats.count)} label="جلسات هفته" className="border-e border-cborder" />
            <Stat value={fmtDuration(weekStats.totalMin)} label="مجموع زمان" className="border-e border-cborder" />
            <Stat
              value={weekStats.busiest ? J_WEEKDAYS[jalaliDow(keyToDate(weekStats.busiest))] : "—"}
              label="پرکارترین روز"
              tone="var(--primary)"
            />
          </div>
        )}

        {/* محتوا: خط زمانی روز یا بخش‌های هفته */}
        {view === "week" ? (
          <WeekView
            byDay={weekByDay}
            weekDayKeys={weekDayKeys}
            todayKey={todayKey}
            nowMin={nowMin}
            onOpenMeeting={onOpenMeeting}
            onPickDay={(k) => {
              setSelectedDate(k);
              setView("day");
            }}
          />
        ) : dayMeetings.length === 0 ? (
          <EmptyDay
            filteredOut={dayAll.length > 0}
            dateLabel={fmtJDate(selectedDate, { withYear: false, withWeekday: true })}
            onCreate={onCreate}
          />
        ) : (
          <>
            <div className="mb-2 mt-4 flex items-baseline justify-between">
              <h2 className="text-[13px] font-extrabold text-ctext">برنامهٔ روز</h2>
              <span className="num text-[11px] font-bold text-cmuted">{toFa(dayMeetings.length)} جلسه</span>
            </div>
            <TimelineView
              meetings={dayMeetings}
              isToday={isToday}
              nowMin={nowMin}
              workStart={settings.workStart}
              workEnd={settings.workEnd}
              onOpenMeeting={onOpenMeeting}
              onShowMembers={setMembersOf}
            />
          </>
        )}
      </div>

      {/* دکمه شناور افزودن جلسه — تخت، بدون سایه */}
      <button
        onClick={onCreate}
        className="absolute bottom-24 left-4 z-30 flex h-14 w-14 items-center justify-center rounded-2xl bg-cprimary text-white transition-transform active:scale-90"
        aria-label="ثبت جلسه جدید"
      >
        <Plus size={26} strokeWidth={2.4} />
      </button>

      <JalaliDatePicker open={pickDate} onClose={() => setPickDate(false)} value={selectedDate} onChange={setSelectedDate} />

      {/* جستجوی سراسری جلسات */}
      <SearchScreen
        open={searchOpen}
        meetings={meetings}
        todayKey={todayKey}
        onClose={() => setSearchOpen(false)}
        onOpenMeeting={onOpenMeeting}
      />

      {/* شیت اعضای جلسه — با لمس علامت + روی کارت */}
      <MemberSheet meeting={membersOf} onClose={() => setMembersOf(null)} />
    </div>
  );
}

// ---------------- سلول آمار (تک‌ردیفی، بدون آیکون) ----------------

function Stat({
  label,
  value,
  tone,
  pulse,
  className,
}: {
  label: string;
  value: string;
  tone?: string;
  pulse?: boolean;
  className?: string;
}) {
  return (
    <div className={"flex flex-col items-center gap-0.5 px-2 py-2.5 text-center " + (className ?? "")}>
      <span className="num flex items-center gap-1.5 text-[15px] font-extrabold leading-5" style={tone ? { color: tone } : undefined}>
        {pulse && <span className="pulse-dot h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: tone }} />}
        <span className="truncate">{value}</span>
      </span>
      <span className="truncate text-[10px] font-bold text-cmuted">{label}</span>
    </div>
  );
}

// ---------------- نمای هفته: ۷ بخش روزانه با جلسات فشرده ----------------

function WeekView({
  byDay,
  weekDayKeys,
  todayKey,
  nowMin,
  onOpenMeeting,
  onPickDay,
}: {
  byDay: Record<string, Meeting[]>;
  weekDayKeys: string[];
  todayKey: string;
  nowMin: number;
  onOpenMeeting: (id: string) => void;
  onPickDay: (key: string) => void;
}) {
  return (
    <div className="mt-3 flex flex-col gap-2.5 pb-1">
      {weekDayKeys.map((k) => {
        const list = byDay[k] ?? [];
        const j = parseJKey(k);
        const wd = jalaliDow(keyToDate(k));
        const isToday = k === todayKey;
        const real = list.filter((m) => m.type !== "prayer");
        const dayMin = real.reduce((n, m) => n + (m.end - m.start), 0);
        return (
          <div key={k} className="glass-card overflow-hidden" style={isToday ? { borderColor: "var(--primary)" } : undefined}>
            {/* هدر روز — لمس: پرش به نمای روز */}
            <button
              onClick={() => onPickDay(k)}
              className="flex w-full items-center gap-2 px-3.5 py-2.5 text-right transition-colors"
              aria-label={"نمایش روز " + J_WEEKDAYS[wd]}
            >
              <span className={"text-[13px] font-extrabold " + (isToday ? "text-cprimary" : "text-ctext")}>{J_WEEKDAYS[wd]}</span>
              <span className="num text-[11px] font-bold text-cmuted">
                {toFa(j.jd)} {J_MONTHS[j.jm - 1]}
              </span>
              {isToday && (
                <span className="flex items-center gap-1 rounded-md bg-cprimary-soft px-1.5 py-0.5 text-[9.5px] font-extrabold text-cprimary">
                  <span className="pulse-dot h-1 w-1 rounded-full bg-cprimary" />
                  امروز
                </span>
              )}
              <span className="flex-1" />
              {real.length > 0 ? (
                <>
                  <span className="num text-[10.5px] font-bold text-cmuted">
                    {toFa(real.length)} جلسه · {fmtDuration(dayMin)}
                  </span>
                  <ChevronLeft size={14} className="shrink-0 text-cmuted" />
                </>
              ) : (
                <span className="text-[10.5px] font-bold text-cmuted">{wd === 6 ? "تعطیل" : "بدون جلسه"}</span>
              )}
            </button>
            {/* ردیف‌های فشردهٔ جلسات */}
            {list.length > 0 && (
              <div className="border-t border-cborder px-3.5 py-1">
                {list.map((m) => {
                  const st = TYPE_STYLE[m.type] ?? TYPE_STYLE.internal;
                  const ongoing = isToday && m.start <= nowMin && nowMin < m.end;
                  const past = isToday && m.end <= nowMin;
                  return (
                    <button
                      key={m.id}
                      onClick={() => onOpenMeeting(m.id)}
                      className={
                        "flex w-full items-center gap-2.5 border-b border-cborder py-2 text-right transition-opacity last:border-b-0 active:opacity-60 " +
                        (past ? "opacity-55 saturate-[.5] " : "")
                      }
                    >
                      <span className="num w-[92px] shrink-0 text-[11px] font-extrabold leading-[17px] text-ctext">
                        {fmtTime(m.start)}–{fmtTime(m.end)}
                      </span>
                      <span className="h-6 w-1 shrink-0 rounded-full" style={{ background: st.solid }} />
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center gap-1.5">
                          <span className="truncate text-[12.5px] font-bold leading-5 text-ctext">{m.title}</span>
                          {ongoing && <span className="pulse-dot h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: st.solid }} />}
                        </span>
                        {m.location && (
                          <span className="mt-0.5 flex items-center gap-1 text-[10px] font-semibold text-cmuted">
                            <MapPin size={10} className="shrink-0" />
                            <span className="truncate">{m.location}</span>
                          </span>
                        )}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        );
      })}
      {/* راهنمای پرش به روز */}
      <div className="flex items-center justify-center gap-1 pt-1 text-[10.5px] font-bold text-cmuted">
        <ChevronRight size={12} />
        برای برنامهٔ کامل هر روز، روی عنوان همان روز بزنید
      </div>
    </div>
  );
}

// ---------------- حالت خالی ----------------

function EmptyDay({
  filteredOut,
  dateLabel,
  onCreate,
}: {
  filteredOut: boolean;
  dateLabel: string;
  onCreate: () => void;
}) {
  return (
    <div className="glass-card mt-4 flex flex-col items-center justify-center gap-2 px-6 py-10 text-center">
      <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-cprimary-soft text-cprimary">
        <CalendarX2 size={26} />
      </span>
      <div className="mt-1 text-[14px] font-extrabold">{filteredOut ? "با این فیلتر جلسه‌ای نیست" : "این روز خالی است"}</div>
      <p className="max-w-[260px] text-[11px] leading-5 text-cmuted">
        {filteredOut
          ? "برای این روز جلسه ثبت شده است، اما با فیلتر فعلی چیزی نمایش داده نمی‌شود. فیلتر را تغییر دهید."
          : `هنوز جلسه‌ای برای ${dateLabel} ثبت نشده است. می‌توانید همین حالا برنامه این روز را تنظیم کنید.`}
      </p>
      <button
        onClick={onCreate}
        className="mt-2 flex items-center gap-1.5 rounded-xl bg-cprimary px-4 py-2.5 text-[12px] font-extrabold text-white transition-transform active:scale-95"
      >
        <Plus size={15} strokeWidth={2.6} />
        ثبت جلسه جدید
      </button>
    </div>
  );
}

// ---------------- خط زمانی (فهرستیِ تخت) ----------------

type TItem =
  | { kind: "meeting"; m: Meeting }
  | { kind: "gap"; start: number; end: number }
  | { kind: "now" };

function TimelineView({
  meetings,
  isToday,
  nowMin,
  workStart,
  workEnd,
  onOpenMeeting,
  onShowMembers,
}: {
  meetings: Meeting[];
  isToday: boolean;
  nowMin: number;
  workStart: number;
  workEnd: number;
  onOpenMeeting: (id: string) => void;
  onShowMembers: (m: Meeting) => void;
}) {
  // برچسب انتهای روز: پایان آخرین جلسه یا پایان وقت اداری (هر کدام دیرتر)
  const endLabel = useMemo(() => {
    let e = workEnd;
    for (const m of meetings) e = Math.max(e, m.end);
    return e;
  }, [meetings, workEnd]);

  // ساخت ردیف‌ها: (گپ آغازین) → جلسه → (الان) → گپ → جلسه ... → (گپ پایانی)
  const items = useMemo<TItem[]>(() => {
    const sorted = [...meetings].sort((a, b) => a.start - b.start);
    const out: TItem[] = [];

    // وقت آزاد از شروع ساعت اداری تا اولین جلسه
    if (sorted.length && sorted[0].start - workStart >= 30) {
      out.push({ kind: "gap", start: workStart, end: sorted[0].start });
    }

    // «الان» بعد از آخرین جلسه‌ای که شروعش رسیده درج می‌شود
    let nowAfter = -1;
    if (isToday) {
      for (let i = 0; i < sorted.length; i++) if (sorted[i].start <= nowMin) nowAfter = i;
    }

    for (let i = 0; i < sorted.length; i++) {
      out.push({ kind: "meeting", m: sorted[i] });
      if (isToday && i === nowAfter) out.push({ kind: "now" });
      const next = sorted[i + 1];
      if (next && next.start - sorted[i].end >= 30) {
        out.push({ kind: "gap", start: sorted[i].end, end: next.start });
      }
    }

    // وقت آزاد از پایان آخرین جلسه تا پایان ساعت اداری
    if (sorted.length) {
      const lastEnd = sorted[sorted.length - 1].end;
      if (workEnd - lastEnd >= 30) out.push({ kind: "gap", start: lastEnd, end: workEnd });
    }

    if (isToday && nowAfter === -1) {
      // قبل از اولین جلسه: اگر گپ آغازین داریم، «الان» بعد از آن یعنی داخل وقت آزاد
      if (out.length && out[0].kind === "gap") out.splice(1, 0, { kind: "now" });
      else out.unshift({ kind: "now" });
    }
    return out;
  }, [meetings, isToday, nowMin, workStart, workEnd]);

  return (
    <div>
      {items.map((it, idx) => {
        const first = idx === 0;
        if (it.kind === "meeting") {
          const st = TYPE_STYLE[it.m.type] ?? TYPE_STYLE.internal;
          return (
            <TimelineRow
              key={it.m.id}
              label={<span className={AXIS_TIME_CLASS + " text-csoft"}>{fmtTime(it.m.start)}</span>}
              dot={<span className="block h-[9px] w-[9px] rounded-full" style={{ background: st.solid }} />}
              railTop={first ? 20 : 0}
            >
              <MeetingCard m={it.m} isToday={isToday} nowMin={nowMin} onOpen={onOpenMeeting} onShowMembers={onShowMembers} />
            </TimelineRow>
          );
        }
        if (it.kind === "gap") {
          return (
            <TimelineRow
              key={`gap-${it.start}`}
              label={<span className={AXIS_TIME_CLASS + " text-csoft"}>{fmtTime(it.start)}</span>}
              dot={
                <span
                  className="block h-[9px] w-[9px] rounded-full border-2 bg-transparent"
                  style={{ borderColor: "var(--free)" }}
                />
              }
              railTop={first ? 20 : 0}
            >
              <FreeGap start={it.start} end={it.end} />
            </TimelineRow>
          );
        }
        // ردیف «الان» — همان سایز/وزن/ارتفاع خط بقیهٔ برچسب‌ها، فقط به رنگ خطر
        return (
          <TimelineRow
            key="now"
            label={<span className={AXIS_TIME_CLASS + " text-cdanger"}>الان</span>}
            dot={<span className="pulse-dot block h-[9px] w-[9px] rounded-full bg-cdanger" />}
            railTop={first ? 20 : 0}
          >
            <div className="flex h-6 items-center gap-2">
              <span className="h-[2px] flex-1 rounded-full bg-cdanger/60" />
              <span className={"num text-[12px] font-extrabold leading-[18px] text-cdanger"}>{fmtTime(nowMin)}</span>
            </div>
          </TimelineRow>
        );
      })}

      {/* انتهای روز */}
      <div className="flex items-stretch">
        <div className="flex w-12 shrink-0 items-start justify-start pt-[10px]">
          <span className={AXIS_TIME_CLASS + " text-csoft"}>{fmtTime(endLabel)}</span>
        </div>
        <div className="relative w-4 shrink-0">
          <span
            className="absolute bottom-0 right-[7px] top-0 w-[2px] rounded-full"
            style={{ background: "var(--card-border)" }}
          />
        </div>
        <div className="min-w-0 flex-1 ps-2.5">
          <div className="flex items-center pt-[9px]">
            <span className="text-[10.5px] font-bold text-cmuted">پایان برنامهٔ روز</span>
          </div>
        </div>
      </div>
    </div>
  );
}

// یک ردیف خط زمانی: برچسب ساعت (راست) + نقطه روی ریل + محتوا
function TimelineRow({
  label,
  dot,
  children: content,
  railTop,
  labelTop = 10,
  dotTop = 15,
}: {
  label: React.ReactNode;
  dot: React.ReactNode;
  children: React.ReactNode;
  railTop: number;
  labelTop?: number;
  dotTop?: number;
}) {
  return (
    <div className="flex items-stretch">
      {/* برچسب ساعت */}
      <div className="flex w-12 shrink-0 items-start justify-start" style={{ paddingTop: labelTop }}>
        {label}
      </div>
      {/* ریل و نقطه */}
      <div className="relative w-4 shrink-0">
        <span
          className="absolute bottom-0 right-[7px] top-0 w-[2px] rounded-full"
          style={{ top: railTop, background: "var(--card-border)" }}
        />
        <span className="absolute right-[3px]" style={{ top: dotTop }}>
          {dot}
        </span>
      </div>
      {/* محتوا */}
      <div className="min-w-0 flex-1 pb-2.5 ps-2.5">{content}</div>
    </div>
  );
}

// ---------------- بلوک وقت آزاد (گپ) — در یک نگاه ----------------

function FreeGap({ start, end }: { start: number; end: number }) {
  return (
    <div
      className="flex items-center gap-2.5 rounded-2xl border border-dashed px-3.5 py-2.5"
      style={{ background: "var(--free-soft)", borderColor: "var(--free-border)" }}
    >
      <Coffee size={16} className="shrink-0" style={{ color: "var(--free)" }} />
      <div className="min-w-0">
        <div className={"num whitespace-nowrap text-[12px] font-extrabold leading-[18px]"} style={{ color: "var(--free)" }}>
          {fmtTime(start)} تا {fmtTime(end)}
        </div>
        <div className="mt-0.5 truncate text-[10.5px] font-bold text-cmuted">{fmtDuration(end - start)} فرصت آزاد</div>
      </div>
    </div>
  );
}

// ---------------- کارت جلسه (تخت، کنتراست بالا) ----------------

function MeetingCard({
  m,
  isToday,
  nowMin,
  onOpen,
  onShowMembers,
}: {
  m: Meeting;
  isToday: boolean;
  nowMin: number;
  onOpen: (id: string) => void;
  onShowMembers: (m: Meeting) => void;
}) {
  const st = TYPE_STYLE[m.type] ?? TYPE_STYLE.internal;
  const ongoing = isToday && m.start <= nowMin && nowMin < m.end;
  const past = isToday && m.end <= nowMin;

  return (
    <button
      onClick={() => onOpen(m.id)}
      className={
        "relative block w-full overflow-hidden rounded-2xl border bg-ccard2 px-3.5 py-2.5 text-right transition-all active:scale-[0.985] " +
        (past ? "opacity-55 saturate-[.5] " : "") +
        (ongoing ? "" : "border-cborder")
      }
      style={ongoing ? { borderColor: st.solid } : undefined}
      aria-label={m.title}
    >
      {/* نوار رنگی نوع جلسه — لبهٔ راست (شروع در RTL) */}
      <span className="absolute inset-y-0 right-0 w-1" style={{ background: st.solid }} />

      {/* ردیف ساعت + چیپ نوع/وضعیت */}
      <div className="flex items-center justify-between gap-2">
        <span className={"num whitespace-nowrap text-[12px] font-extrabold leading-[18px] text-ctext"}>
          {fmtTime(m.start)} تا {fmtTime(m.end)}
        </span>
        {ongoing ? (
          <span
            className="flex shrink-0 items-center gap-1 rounded-md px-1.5 py-[3px] text-[9.5px] font-extrabold leading-none text-white"
            style={{ background: st.solid }}
          >
            <span className="pulse-dot h-1 w-1 rounded-full bg-white" />
            در جریان
          </span>
        ) : (
          <span
            className="shrink-0 rounded-md px-1.5 py-[3px] text-[9.5px] font-extrabold leading-none text-white"
            style={{ background: st.solid }}
          >
            {st.short}
          </span>
        )}
      </div>

      {/* عنوان — کنتراست بالا روی کارت روشن */}
      <div className="mt-1 truncate text-[14px] font-bold leading-6 text-ctext">{m.title}</div>

      {/* محل، مدت و آواتار اعضا */}
      <div className="mt-1.5 flex items-center gap-2 text-[10.5px] font-semibold text-cmuted">
        {/* حداکثر ۴ عکس دایره‌ای + علامت + برای بقیه — لمس: فهرست اعضا */}
        {m.participants.length > 0 && (
          <span
            role="button"
            tabIndex={0}
            onClick={(e) => {
              e.stopPropagation();
              onShowMembers(m);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.stopPropagation();
                onShowMembers(m);
              }
            }}
            className="flex shrink-0 items-center"
            aria-label={"اعضای جلسه، " + toFa(m.participants.length) + " نفر"}
          >
            {m.participants.slice(0, 4).map((p, i) => {
              const person = personById(p.personId);
              return (
                <span key={p.personId} className="relative" style={{ marginInlineStart: i === 0 ? 0 : -8, zIndex: 10 - i }}>
                  <Avatar name={person.name} color={person.color} src={person.photo} size={26} ring="var(--card-2)" />
                </span>
              );
            })}
            {m.participants.length > 4 && (
              <span
                className="num relative flex h-[26px] items-center justify-center rounded-full border-2 bg-cprimary-soft px-1 text-[10px] font-extrabold leading-none text-cprimary"
                style={{ marginInlineStart: -8, borderColor: "var(--card-2)", minWidth: 26, zIndex: 0 }}
              >
                +{toFa(m.participants.length - 4)}
              </span>
            )}
          </span>
        )}
        {m.location ? (
          <span className="flex min-w-0 flex-1 items-center gap-1">
            <MapPin size={11} className="shrink-0" />
            <span className="truncate">{m.location}</span>
          </span>
        ) : (
          <span className="flex-1" />
        )}
        <span className="num flex shrink-0 items-center gap-1">
          <Clock size={11} />
          {fmtDuration(m.end - m.start)}
        </span>
      </div>
    </button>
  );
}

// ---------------- شیت اعضای جلسه (لمس علامت +) ----------------

function MemberSheet({ meeting, onClose }: { meeting: Meeting | null; onClose: () => void }) {
  if (!meeting) return null;
  return (
    <div className="fixed inset-0 z-50" role="dialog" aria-modal="true">
      <div className="absolute inset-0 bg-black/55" onClick={onClose} />
      <div className="slide-in absolute inset-x-0 bottom-0 mx-auto flex max-h-[72%] w-full max-w-[430px] flex-col overflow-hidden rounded-t-3xl border border-b-0 border-cborder bg-[var(--bg)]">
        {/* هدر */}
        <div className="flex items-start justify-between gap-2 border-b border-cborder px-4 pb-3 pt-3.5">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h3 className="text-[13.5px] font-extrabold text-ctext">اعضای جلسه</h3>
              <span className="num rounded-md bg-cprimary-soft px-1.5 py-0.5 text-[10px] font-extrabold text-cprimary">
                {toFa(meeting.participants.length)} نفر
              </span>
            </div>
            <p className="mt-0.5 truncate text-[10.5px] font-bold text-cmuted">
              {meeting.title} · {fmtTime(meeting.start)} تا {fmtTime(meeting.end)}
            </p>
          </div>
          <button
            onClick={onClose}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-cborder bg-ccard2 text-csoft transition-colors hover:text-cprimary"
            aria-label="بستن"
          >
            <X size={15} />
          </button>
        </div>
        {/* فهرست اعضا با عکس */}
        <div className="slim-scroll min-h-0 flex-1 overflow-y-auto px-4 pb-5 pt-1">
          {meeting.participants.map((p) => {
            const person = personById(p.personId);
            const st = P_STATUS[p.status];
            return (
              <div key={p.personId} className="flex items-center gap-2.5 border-b border-cborder py-2.5 last:border-b-0">
                <Avatar name={person.name} color={person.color} src={person.photo} size={40} />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[12.5px] font-extrabold leading-5 text-ctext">{person.name}</div>
                  <div className="truncate text-[10.5px] font-bold text-cmuted">{person.role}</div>
                </div>
                <span className="flex shrink-0 items-center gap-1 text-[9.5px] font-extrabold" style={{ color: st.color }}>
                  <span className="h-1.5 w-1.5 rounded-full" style={{ background: st.color }} />
                  {st.label}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
