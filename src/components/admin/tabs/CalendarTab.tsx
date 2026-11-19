"use client";

// تب تقویم — معادل وب «کارساز/تقویم» و «مدیران کل» اپ موبایل
//
// • نمای روز و هفته (روز/هفته) هم‌راستا با اپ
// • فیلتر تفکیک‌شدهٔ هر مدیرکل (معادل صفحهٔ مدیران کل)
// • ثبت/ویرایش رویداد و مشاهدهٔ شناسنامهٔ رویداد
// • بر پایهٔ دادهٔ لایهٔ مدیریت (admin-api) و بدون وابستگی به استور موبایل
//
// رنگ‌ها: هر نوع رویداد یک توکن رنگ دارد (primary/indigo/cyan/success/warn/danger)
// و همان رنگ در نوار ردیف، چیپ نوع و کاشی هفته تکرار می‌شود — بدون سایه و گرادیان.
//
// بازطراحی کارت‌ها بر پایهٔ اسکیل UI/UX Pro Max (الگوی Data-Dense + قواعد کنترل فشرده):
// کارت رویداد روز پنج‌ناحیه‌ای (نوار نوع | ساعت | محتوا دوخطی | اشاره‌گر | پیشرفت زنده)
// و کارت کوچک هفته با نوار رنگ و عنوان دوم‌خطی — همهٔ ردیف‌ها تک‌خطی و کوتاه‌شده
// با مسیر متن کامل (title + دیالوگ جزئیات)؛ حلقهٔ فوکوس مرئی روی همهٔ کنترل‌ها.

import { useEffect, useMemo, useState } from "react";
import {
  CalendarCheck2,
  CalendarDays,
  CalendarRange,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Coffee,
  LayoutGrid,
  MapPin,
  Plus,
  Timer,
  UserRound,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import {
  fetchAllMeetings,
  fetchAllMissions,
  fetchAllUsers,
  fetchLocations,
  type AdminLocation,
} from "@/lib/admin-api";
import { errorMessage } from "@/lib/api";
import { toPerson, type ServerUser } from "@/lib/endpoints";
import {
  meetingBadgeLabel,
  MEETING_TYPE_LABEL,
  type Meeting,
  type Mission,
  type Person,
} from "@/lib/types";
import { MEETING_TYPE_ICONS, meetingTone } from "@/lib/constants";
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
import { fmtDuration, fmtTime, toFa } from "@/lib/format";
import { Avatar } from "@/components/app/Avatar";
import { JalaliDatePicker } from "@/components/app/Pickers";
import { EmptyDay } from "@/components/dashboard/EmptyDay";
import { AdminButton, AdminCard, CardHeader, EmptyState } from "../ui";
import { MeetingFormDialog } from "../meetings/MeetingFormDialog";
import { MeetingDetailDialog } from "../meetings/MeetingDetailDialog";

const WEEKDAY_SHORT = J_WEEKDAYS;

export function CalendarTab() {
  const [meetings, setMeetings] = useState<Meeting[]>([]);
  const [users, setUsers] = useState<ServerUser[]>([]);
  const [locations, setLocations] = useState<AdminLocation[]>([]);
  const [missions, setMissions] = useState<Mission[]>([]);
  const [loading, setLoading] = useState(true);

  const [selectedDate, setSelectedDate] = useState(() => dateToKey(new Date()));
  const [view, setView] = useState<"day" | "week">("day");
  const [weekOffset, setWeekOffset] = useState(0);
  const [selectedDg, setSelectedDg] = useState<string>("");
  const [datePickerOpen, setDatePickerOpen] = useState(false);

  const [formOpen, setFormOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<Meeting | null>(null);
  const [detail, setDetail] = useState<Meeting | null>(null);

  const [now, setNow] = useState(() => new Date());

  const load = async () => {
    setLoading(true);
    try {
      const [ms, us, locs, mis] = await Promise.all([
        fetchAllMeetings(),
        fetchAllUsers(),
        fetchLocations(),
        fetchAllMissions(),
      ]);
      setMeetings(ms.filter((m) => m.status !== "cancelled"));
      setUsers(us);
      setLocations(locs);
      setMissions(mis);
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 30_000);
    return () => clearInterval(t);
  }, []);

  const todayKey = dateToKey(now);
  const nowMin = now.getHours() * 60 + now.getMinutes();
  const isToday = selectedDate === todayKey;

  const directors = useMemo(
    () =>
      users
        .map((u) => toPerson(u))
        .filter((p): p is Person => p.kind === "director" || p.kind === "boss"),
    [users],
  );

  // رویدادها پس از اعمال فیلتر مدیرکل
  const scoped = useMemo(
    () => (selectedDg ? meetings.filter((m) => m.owners.includes(selectedDg)) : meetings),
    [meetings, selectedDg],
  );
  const directorMeetings = useMemo(
    () => selectedDg ? scoped.filter((meeting) => (meeting.status ?? "scheduled") === "scheduled").sort((first, second) => first.dateKey.localeCompare(second.dateKey) || first.start - second.start) : [],
    [scoped, selectedDg],
  );

  const todayWeekStart = useMemo(
    () => addDaysKey(todayKey, -jalaliDow(keyToDate(todayKey))),
    [todayKey],
  );
  const weekStartKey = useMemo(
    () => addDaysKey(todayWeekStart, weekOffset * 7),
    [todayWeekStart, weekOffset],
  );
  const weekDayKeys = useMemo(
    () => Array.from({ length: 7 }, (_, i) => addDaysKey(weekStartKey, i)),
    [weekStartKey],
  );

  const weekByDay = useMemo(() => {
    const map: Record<string, Meeting[]> = {};
    for (const k of weekDayKeys) map[k] = [];
    for (const m of scoped) {
      if (map[m.dateKey]) map[m.dateKey].push(m);
    }
    for (const k of weekDayKeys) map[k].sort((a, b) => a.start - b.start);
    return map;
  }, [scoped, weekDayKeys]);

  // ⚠️ نمای روز: فیلتر مستقیم روی کل داده — نه محدود به پنجرهٔ هفتهٔ جاری.
  const dayMeetings = useMemo(
    () => scoped.filter((m) => m.dateKey === selectedDate).sort((a, b) => a.start - b.start),
    [scoped, selectedDate],
  );

  const openMeeting = (id: string) => {
    const m = meetings.find((x) => x.id === id);
    if (m) setDetail(m);
  };

  const weekLabel = useMemo(() => {
    const a = parseJKey(weekDayKeys[0]);
    const b = parseJKey(weekDayKeys[6]);
    return `${toFa(a.jd)} ${J_MONTHS[a.jm - 1]} تا ${toFa(b.jd)} ${J_MONTHS[b.jm - 1]} ${toFa(b.jy)}`;
  }, [weekDayKeys]);

  const selectedJ = useMemo(() => parseJKey(selectedDate), [selectedDate]);
  const selectedDow = jalaliDow(keyToDate(selectedDate));

  // خلاصهٔ هفته — تعداد کل، امروز، در حال برگزاری، پرکارترین روز
  const weekSummary = useMemo(() => {
    let total = 0;
    let busiestKey = "";
    let busiestCount = 0;
    let ongoing = 0;
    for (const k of weekDayKeys) {
      const list = weekByDay[k] ?? [];
      total += list.length;
      if (list.length > busiestCount) {
        busiestCount = list.length;
        busiestKey = k;
      }
      if (k === todayKey) {
        ongoing += list.filter((m) => m.start <= nowMin && nowMin < m.end).length;
      }
    }
    const todayCount = (weekByDay[todayKey] ?? []).length;
    return { total, busiestKey, busiestCount, todayCount, ongoing };
  }, [weekByDay, weekDayKeys, todayKey, nowMin]);

  const dayMinutes = useMemo(
    () => dayMeetings.reduce((sum, m) => sum + Math.max(0, m.end - m.start), 0),
    [dayMeetings],
  );

  const nextMeeting = useMemo(
    () => dayMeetings.find((m) => isToday && m.end > nowMin) ?? null,
    [dayMeetings, isToday, nowMin],
  );

  const goToday = () => {
    setSelectedDate(todayKey);
    setWeekOffset(0);
    setView("day");
  };

  const openDay = (k: string) => {
    setSelectedDate(k);
    setView("day");
    const ws = addDaysKey(k, -jalaliDow(keyToDate(k)));
    setWeekOffset(Math.round(diffDaysKeys(ws, todayWeekStart) / 7));
  };

  return (
    <div className="space-y-4">
      <AdminCard>
        <CardHeader
          title="تقویم"
          subtitle={
            selectedDg
              ? `رویدادهای تنظیم‌شدهٔ ${directors.find((director) => director.id === selectedDg)?.name ?? "مدیر انتخاب‌شده"}`
              : view === "day"
                ? `نمای روز · ${fmtJDate(selectedDate, { withWeekday: true })}`
                : `نمای هفته · ${weekLabel}`
          }
          action={
            <AdminButton tone="primary" onClick={() => setFormOpen(true)}>
              <Plus size={13} />
              رویداد تازه
            </AdminButton>
          }
        />

        {/* ——— هدر تاریخ + سنجه‌های هفته ——— */}
        <div className="grid gap-4 border-b border-cborder bg-cbg p-4 sm:grid-cols-[minmax(0,220px)_1fr] sm:p-5">
          <div
            className="overflow-hidden rounded-2xl border"
            style={{
              borderColor: isToday
                ? "color-mix(in srgb, var(--primary) 38%, transparent)"
                : "var(--card-border)",
              background: isToday
                ? "color-mix(in srgb, var(--primary) 9%, transparent)"
                : "var(--card-2)",
            }}
          >
            <div className="flex items-center justify-between gap-2 px-3 pt-2.5">
              <span
                className="text-[12px] font-extrabold"
                style={{ color: isToday ? "var(--primary)" : "var(--cmuted)" }}
              >
                {WEEKDAY_SHORT[selectedDow]}
              </span>
              {isToday ? (
                <span className="rounded-full bg-cprimary px-2 py-0.5 text-[11px] font-bold text-white">
                  امروز
                </span>
              ) : (
                <button
                  type="button"
                  onClick={goToday}
                  className="rounded-full border border-cborder bg-ccard px-2 py-0.5 text-[11px] font-bold text-csoft transition-colors hover:border-cprimary/50 hover:text-cprimary"
                >
                  بازگشت به امروز
                </button>
              )}
            </div>
            <div className="flex items-end gap-2 px-3 pb-2.5 pt-1">
              <span className="num text-[38px] font-black leading-none text-ctext">
                {toFa(selectedJ.jd)}
              </span>
              <span className="mb-1 text-[13px] font-bold text-csoft">
                {J_MONTHS[selectedJ.jm - 1]} {toFa(selectedJ.jy)}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2 border-t border-cborder/70 px-3 py-2">
              <span className="num flex items-center gap-1 text-[12px] font-bold text-csoft">
                <CalendarCheck2 size={12} className="text-cmuted" />
                {toFa(dayMeetings.length)} رویداد
              </span>
              <span className="num flex items-center gap-1 text-[12px] font-semibold text-cmuted">
                <Timer size={12} />
                {dayMeetings.length > 0 ? fmtDuration(dayMinutes) : "—"}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Metric
              label="رویدادهای این هفته"
              value={toFa(weekSummary.total)}
              token="--primary"
              icon={<CalendarRange size={13} />}
              hint={weekSummary.total > 0 ? "در ۷ روز این هفته" : "هفتهٔ خالی"}
            />
            <Metric
              label="رویداد امروز"
              value={toFa(weekSummary.todayCount)}
              token="--indigo"
              icon={<CalendarDays size={13} />}
              hint={weekSummary.todayCount > 0 ? "در جریان امروز" : "امروز خالی است"}
            />
            <Metric
              label="در حال برگزاری"
              value={toFa(weekSummary.ongoing)}
              token="--success"
              icon={<Clock3 size={13} />}
              hint={weekSummary.ongoing > 0 ? "همین حالا" : "چیزی در جریان نیست"}
            />
            <Metric
              label="پرکارترین روز"
              value={
                weekSummary.busiestCount > 0
                  ? WEEKDAY_SHORT[jalaliDow(keyToDate(weekSummary.busiestKey))]
                  : "—"
              }
              token="--warn"
              icon={<Users size={13} />}
              hint={
                weekSummary.busiestCount > 0
                  ? `${toFa(weekSummary.busiestCount)} رویداد`
                  : "رویدادی ثبت نشده"
              }
            />
          </div>
        </div>

        {/* ——— نوار ابزار: نمای روز/هفته + پیمایش ——— */}
        {!selectedDg && <div className="flex flex-wrap items-center justify-between gap-3 border-b border-cborder px-4 py-4 sm:px-5">
          <div className="flex rounded-xl border border-cborder bg-ccard2 p-1">
            <button
              type="button"
              onClick={() => setView("day")}
              aria-pressed={view === "day"}
              className={
                "flex min-h-[38px] items-center gap-1.5 rounded-lg px-3.5 text-[13.5px] font-bold transition-colors " +
                (view === "day" ? "bg-cprimary text-white" : "text-cmuted hover:text-csoft")
              }
            >
              <CalendarDays size={15} />
              روز
            </button>
            <button
              type="button"
              onClick={() => setView("week")}
              aria-pressed={view === "week"}
              className={
                "flex min-h-[38px] items-center gap-1.5 rounded-lg px-3.5 text-[13.5px] font-bold transition-colors " +
                (view === "week" ? "bg-cprimary text-white" : "text-cmuted hover:text-csoft")
              }
            >
              <LayoutGrid size={15} />
              هفته
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setWeekOffset((w) => w - 1)}
              className="flex h-11 w-11 items-center justify-center rounded-xl border border-cborder bg-ccard2 text-csoft transition-colors hover:border-cprimary/50 hover:text-cprimary"
              aria-label="هفتهٔ قبل"
            >
              <ChevronRight size={16} />
            </button>
            <span className="num min-w-[150px] text-center text-[13.5px] font-bold text-csoft">
              {weekLabel}
            </span>
            <button
              type="button"
              onClick={() => setWeekOffset((w) => w + 1)}
              className="flex h-11 w-11 items-center justify-center rounded-xl border border-cborder bg-ccard2 text-csoft transition-colors hover:border-cprimary/50 hover:text-cprimary"
              aria-label="هفتهٔ بعد"
            >
              <ChevronLeft size={16} />
            </button>
            <button
              type="button"
              onClick={goToday}
              className={
                "ms-1 rounded-xl border px-2.5 py-1.5 text-[12.5px] font-bold transition-colors " +
                (isToday && weekOffset === 0
                  ? "border-cprimary/50 bg-cprimary-soft text-cprimary"
                  : "border-cborder bg-ccard2 text-csoft hover:border-cprimary/50 hover:text-cprimary")
              }
            >
              امروز
            </button>
          </div>
        </div>}

        {/* ——— فیلتر مدیران کل ——— */}
        <div className="border-b border-cborder px-4 py-4 sm:px-5">
          <div className="mb-2 flex items-center gap-1.5 text-[12.5px] font-bold text-cmuted">
            <Users size={13} />
            مدیران کل
          </div>
          <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1">
            <button
              type="button"
              onClick={() => setSelectedDg("")}
              aria-pressed={selectedDg === ""}
              className={
                "flex min-h-[34px] shrink-0 items-center gap-2 rounded-full border px-3 text-[12.5px] font-bold transition-colors " +
                (selectedDg === ""
                  ? "border-cprimary bg-cprimary-soft text-cprimary"
                  : "border-cborder bg-ccard2 text-csoft hover:border-cprimary/40")
              }
            >
              همهٔ مدیران
              <span className="num rounded-full bg-ccard px-1.5 py-0.5 text-[11px] font-black text-cmuted">
                {toFa(meetings.filter((meeting) => (meeting.status ?? "scheduled") === "scheduled").length)}
              </span>
            </button>
            {directors.map((d) => {
              const sel = selectedDg === d.id;
              const list = meetings.filter((meeting) => meeting.owners.includes(d.id) && (meeting.status ?? "scheduled") === "scheduled").length;
              return (
                <button
                  key={d.id}
                  type="button"
                onClick={() => setSelectedDg(sel ? "" : d.id)}
                aria-pressed={sel}
                  className={
                    "flex min-h-11 shrink-0 items-center gap-2 rounded-full border px-3 text-[12.5px] font-bold transition-colors " +
                    (sel
                      ? "border-cprimary bg-cprimary-soft text-cprimary"
                      : "border-cborder bg-ccard2 text-csoft hover:border-cprimary/40")
                  }
                  title={d.role}
                >
                  <Avatar name={d.name} color={d.color} src={d.photo} size={20} />
                  {d.name}
                  <span className="num rounded-full bg-ccard px-1.5 py-0.5 text-[11px] font-black text-cmuted">
                    {toFa(list)}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* ——— نوار روزها ——— */}
        {!selectedDg && <div className="flex items-center justify-between gap-3 border-b border-cborder bg-ccard2/40 px-4 py-3 sm:px-5"><span className="text-sm text-csoft">برای نمایش برنامهٔ هر روز، تاریخ را انتخاب کنید.</span><button type="button" onClick={() => setDatePickerOpen(true)} className="flex min-h-11 shrink-0 items-center gap-2 rounded-xl border border-cborder bg-ccard px-3 text-sm font-bold text-cprimary"><CalendarDays size={16} /> انتخاب تاریخ</button></div>}

        {loading ? (
          <EmptyState icon={<CalendarRange size={20} />} title="در حال بارگذاری تقویم..." />
        ) : selectedDg ? (
          <div className="space-y-3 bg-cbg p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="text-base font-bold text-ctext">رویدادهای تنظیم‌شده</h3><span className="num text-sm text-cmuted">{toFa(directorMeetings.length)} رویداد</span></div>
            {directorMeetings.length === 0 ? <EmptyState icon={<CalendarDays size={20} />} title="رویداد تنظیم‌شده‌ای برای این مدیر ثبت نشده است" /> : directorMeetings.map((meeting) => {
              const tone = meetingTone(meeting.type);
              return <button key={meeting.id} type="button" onClick={() => openMeeting(meeting.id)} className="flex w-full flex-wrap items-center gap-3 rounded-2xl border border-cborder bg-ccard p-4 text-right transition-colors hover:border-cprimary/50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-cprimary"><span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-cprimary-soft text-cprimary"><CalendarDays size={19} /></span><span className="min-w-0 flex-1"><span className="block break-words text-base font-bold leading-7 text-ctext [overflow-wrap:anywhere]">{meeting.title}</span><span className="num mt-1 block text-xs text-cmuted">{fmtJDate(meeting.dateKey, { withWeekday: true, withYear: true })} · {fmtTime(meeting.start)} تا {fmtTime(meeting.end)}</span></span><span className="rounded-full px-2.5 py-1 text-xs font-bold" style={{ background: tone.soft, color: tone.color }}>{meetingBadgeLabel(meeting.type)}</span><ChevronLeft size={17} className="text-cmuted" /></button>;
            })}
          </div>
        ) : view === "week" ? (
          <>
            {/* نمای هفته — موبایل: فهرست روزها */}
            <div className="space-y-3 bg-cbg p-4 sm:p-5">
              {weekDayKeys.map((k) => {
                const list = weekByDay[k] ?? [];
                const j = parseJKey(k);
                const wd = jalaliDow(keyToDate(k));
                const isT = k === todayKey;
                return (
                  <div
                    key={k}
                    className="overflow-hidden rounded-2xl border"
                    style={{
                      borderColor: isT
                        ? "color-mix(in srgb, var(--primary) 45%, transparent)"
                        : "var(--card-border)",
                      background: isT ? "color-mix(in srgb, var(--primary) 6%, transparent)" : "var(--card-2)",
                    }}
                  >
                    <button
                      type="button"
                      onClick={() => openDay(k)}
                      className="flex min-h-14 w-full items-center justify-between gap-3 px-4 py-3 text-right"
                    >
                      <span className="flex items-center gap-2">
                        <span
                          className={
                            "text-[13px] font-extrabold " + (isT ? "text-cprimary" : "text-ctext")
                          }
                        >
                          {WEEKDAY_SHORT[wd]}
                        </span>
                        <span className="num text-[12px] font-semibold text-cmuted">
                          {toFa(j.jd)} {J_MONTHS[j.jm - 1]}
                        </span>
                        {isT && (
                          <span className="rounded-full bg-cprimary px-2 py-0.5 text-[11px] font-bold text-white">
                            امروز
                          </span>
                        )}
                      </span>
                      <span className="num text-[12px] font-bold text-cmuted">
                        {list.length > 0 ? `${toFa(list.length)} رویداد` : wd === 6 ? "تعطیل" : "بدون رویداد"}
                      </span>
                    </button>
                    {list.length > 0 && (
                      <div className="space-y-2 border-t border-cborder p-3">
                        {list.map((m) => {
                          const t = meetingTone(m.type);
                          return (
                            /* ردیف رویداد موبایل — ساعت | نوار رنگ | عنوان تک‌خطی | چیپ نوع */
                            <button
                              key={m.id}
                              type="button"
                              onClick={() => openMeeting(m.id)}
                              className="flex min-h-14 w-full flex-wrap items-center gap-2 rounded-xl border border-cborder bg-ccard p-3 text-right transition-colors hover:border-cprimary/50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-cprimary"
                            >
                              <span className="num w-10 shrink-0 text-[12.5px] font-bold text-csoft">
                                {fmtTime(m.start)}
                              </span>
                              <span
                                className="h-6 w-1 shrink-0 rounded-full"
                                style={{ background: t.color }}
                                aria-hidden
                              />
                              <span className="min-w-0 flex-1 break-words text-sm font-bold leading-6 text-ctext [overflow-wrap:anywhere]" title={m.title}>
                                {m.title}
                              </span>
                              {m.participants.length > 0 && <span className="flex items-center" aria-label={`${toFa(m.participants.length)} شرکت‌کننده`}>{m.participants.slice(0, 4).map((participant, index) => { const person = users.find((user) => user.id === participant.personId); return <span key={participant.personId} title={person?.name ?? "شرکت‌کننده"} style={{ marginInlineStart: index ? -7 : 0 }}><Avatar name={person?.name ?? "؟"} color={person?.color ?? "var(--muted)"} src={person?.photo ?? undefined} size={28} ring="var(--card)" /></span>; })}</span>}
                              <span
                                className="shrink-0 rounded-full px-1.5 py-0.5 text-[10.5px] font-bold"
                                style={{ background: t.soft, color: t.color }}
                              >
                                {MEETING_TYPE_LABEL[m.type]}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </>
        ) : (
          <div className="p-4 sm:p-5">
            {/* سرفصل روز */}
            <div
              className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl border px-3.5 py-2.5"
              style={{
                borderColor: isToday
                  ? "color-mix(in srgb, var(--primary) 38%, transparent)"
                  : "var(--card-border)",
                background: isToday ? "color-mix(in srgb, var(--primary) 8%, transparent)" : "var(--card-2)",
              }}
            >
              <div className="flex items-center gap-2">
                <CalendarDays size={16} className={isToday ? "text-cprimary" : "text-csoft"} />
                <span className="text-[14.5px] font-bold text-ctext">
                  {fmtJDate(selectedDate, { withWeekday: true, withYear: true })}
                </span>
                {isToday && (
                  <span className="rounded-full bg-cprimary px-2.5 py-0.5 text-[12px] font-bold text-white">
                    امروز
                  </span>
                )}
              </div>
              {nextMeeting && (
                <span className="flex items-center gap-1.5 text-[12px] font-semibold text-cmuted">
                  <Clock3 size={12} />
                  رویداد بعدی:
                  <span className="num font-bold text-csoft">{fmtTime(nextMeeting.start)}</span>
                  <span className="max-w-[180px] truncate font-bold text-csoft">{nextMeeting.title}</span>
                </span>
              )}
            </div>

            {dayMeetings.length === 0 ? (
              <EmptyDay
                filteredOut={scoped.some((m) => m.dateKey === selectedDate)}
                dateLabel={fmtJDate(selectedDate, { withWeekday: true, withYear: false })}
                onCreate={() => setFormOpen(true)}
              />
            ) : (
              <div className="space-y-2">
                <div className="mb-1 flex items-baseline justify-between">
                  <h3 className="text-[14.5px] font-extrabold text-ctext">برنامهٔ روز</h3>
                  <span className="num text-[12.5px] font-bold text-cmuted">
                    {toFa(dayMeetings.length)} رویداد · {fmtDuration(dayMinutes)}
                  </span>
                </div>

                {dayMeetings.map((m) => {
                  const t = meetingTone(m.type);
                  const Icon = MEETING_TYPE_ICONS[m.type];
                  const ongoing = isToday && m.start <= nowMin && nowMin < m.end;
                  const past = isToday && m.end <= nowMin;
                  // درصد گذشتهٔ رویداد در جریان — نوار پیشرفت زنده، هم‌راستا با موبایل
                  const progress =
                    ongoing && m.end > m.start ? Math.min(100, Math.max(0, ((nowMin - m.start) / (m.end - m.start)) * 100)) : 0;

                  const people = m.participants
                    .map((p) => users.find((u) => u.id === p.personId))
                    .filter((u): u is ServerUser => Boolean(u));
                  const guests = m.guests?.length ?? 0;

                  return (
                    <div key={m.id}>
                      <button
                        type="button"
                        onClick={() => openMeeting(m.id)}
                        aria-label={`جزئیات ${m.title} — ${fmtTime(m.start)}`}
                        className={
                          "group relative flex w-full cursor-pointer items-start gap-3 overflow-hidden rounded-2xl border p-4 text-right transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-cprimary " +
                          (ongoing ? "" : "hover:border-cprimary/40")
                        }
                        style={{
                          // کارت همیشه زمینهٔ خنثی — رنگ نوع فقط در نوار لبه؛
                          // حاشیهٔ رنگی فقط برای رویداد در جریان (هم‌راستا با موبایل)
                          borderColor: ongoing ? t.color : "var(--card-border)",
                          background: "var(--card-2)",
                          opacity: past && !ongoing ? 0.85 : 1,
                        }}
                      >
                        {/* نوار رنگ نوع رویداد */}
                        <span
                          aria-hidden
                          className="absolute inset-y-0 start-0 w-[3px]"
                          style={{ background: t.color }}
                        />

                        {/* ناحیهٔ ساعت — ستون ثابت، وسط‌چین عمودی */}
                        <div className="flex w-16 shrink-0 flex-col items-center justify-center gap-1 rounded-xl bg-ccard px-2 py-3">
                          <span className="num ltr text-[14.5px] font-extrabold leading-5 text-ctext">
                            {fmtTime(m.start)}
                          </span>
                          <span className="num ltr text-[11.5px] font-semibold leading-4 text-cmuted">
                            {fmtTime(m.end)}
                          </span>
                        </div>

                        {/* ناحیهٔ محتوا — دو ردیف منظم و تک‌خطی: عنوان/وضعیت + متادیتا */}
                        <div className="flex min-w-0 flex-1 flex-col justify-center gap-2">
                          <div className="flex min-w-0 flex-wrap items-center gap-2">
                            <span
                              className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md"
                              style={{ background: t.soft, color: t.color }}
                              aria-hidden
                            >
                              <Icon size={13} />
                            </span>
                            {/* عنوان تک‌خطی — کوتاه‌شده با «…»؛ متن کامل با title و دیالوگ جزئیات */}
                            <span className="min-w-0 flex-1 break-words text-base font-bold leading-7 text-ctext [overflow-wrap:anywhere]" title={m.title}>
                              {m.title}
                            </span>
                            {ongoing && (
                              <span
                                className="flex shrink-0 items-center gap-1 rounded-full px-1.5 py-0.5 text-[10.5px] font-black"
                                style={{
                                  background: "color-mix(in srgb, var(--success) 14%, transparent)",
                                  color: "var(--success)",
                                }}
                              >
                                <span className="pulse-dot h-1.5 w-1.5 rounded-full" style={{ background: "var(--success)" }} />
                                در حال برگزاری
                              </span>
                            )}
                            {m.status === "done" && (
                              <span className="flex shrink-0 items-center gap-1 rounded-full bg-csuccess/12 px-1.5 py-0.5 text-[10.5px] font-black text-csuccess">
                                <CheckCircle2 size={10} />
                                برگزار شد
                              </span>
                            )}
                            {m.recurring && (
                              <span
                                className="shrink-0 rounded-full px-1.5 py-0.5 text-[10.5px] font-bold"
                                style={{
                                  background: "color-mix(in srgb, var(--indigo) 12%, transparent)",
                                  color: "var(--indigo)",
                                }}
                              >
                                تکراری
                              </span>
                            )}
                          </div>

                          {/* متادیتا تک‌خطی — هر بخش min-w-0 و کوتاه‌شده؛ شکستن خط نداریم */}
                          <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-2 text-[12px] text-cmuted">
                            <span
                              className="shrink-0 rounded-md px-1.5 py-0.5 font-bold"
                              style={{ background: t.soft, color: t.color }}
                            >
                              {meetingBadgeLabel(m.type)}
                            </span>
                            {m.location && (
                              <span className="inline-flex min-w-0 items-center gap-1">
                                <MapPin size={11} className="shrink-0" aria-hidden />
                                <span className="max-w-[140px] truncate" title={m.location}>
                                  {m.location}
                                </span>
                              </span>
                            )}
                            <span className="num inline-flex shrink-0 items-center gap-1">
                              <Timer size={11} aria-hidden />
                              {ongoing ? `${fmtDuration(m.end - nowMin)} تا پایان` : fmtDuration(m.end - m.start)}
                            </span>
                            {people.length > 0 && (
                              <span className="num inline-flex shrink-0 items-center gap-1">
                                <span className="flex items-center -space-x-1.5 space-x-reverse" aria-hidden>
                                  {people.slice(0, 3).map((u) => (
                                    <Avatar
                                      key={u.id}
                                      name={u.name}
                                      color={u.color ?? "var(--primary)"}
                                      src={u.photo ?? undefined}
                                      size={16}
                                      ring="var(--card-2)"
                                    />
                                  ))}
                                </span>
                                {toFa(people.length)} نفر
                              </span>
                            )}
                            {guests > 0 && (
                              <span className="num inline-flex shrink-0 items-center gap-1">
                                <UserRound size={11} aria-hidden />
                                {toFa(guests)} مهمان
                              </span>
                            )}
                            {m.mealEnabled && (
                              <span className="inline-flex shrink-0 items-center gap-1 text-cwarn">
                                <Coffee size={11} aria-hidden />
                                پذیرایی
                              </span>
                            )}
                            {m.courseName && (
                              <span className="max-w-[120px] truncate" title={m.courseName}>
                                {m.courseName}
                              </span>
                            )}
                          </div>
                        </div>

                        {/* ناحیهٔ اشاره‌گر — نشان ثابت «ورود به جزئیات» */}
                        <ChevronLeft
                          size={16}
                          className="shrink-0 self-center text-cmuted transition-transform group-hover:-translate-x-0.5"
                          aria-hidden
                        />

                        {/* نوار پیشرفت زندهٔ رویداد در جریان — هم‌راستا با موبایل */}
                        {ongoing && (
                          <div
                            className="absolute inset-x-0 bottom-0 h-[3px]"
                            style={{ background: t.line }}
                            role="progressbar"
                            aria-valuenow={Math.round(progress)}
                            aria-valuemin={0}
                            aria-valuemax={100}
                            aria-label="پیشرفت رویداد"
                          >
                            <div
                              className="h-full transition-[width] duration-1000"
                              style={{ width: `${progress}%`, background: t.color }}
                            />
                          </div>
                        )}
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </AdminCard>

      <JalaliDatePicker open={datePickerOpen} onClose={() => setDatePickerOpen(false)} value={selectedDate} onChange={openDay} />

      {(formOpen || editTarget) && (
        <MeetingFormDialog
          meeting={editTarget}
          users={users}
          locations={locations}
          missions={missions}
          meetings={meetings}
          onClose={() => {
            setFormOpen(false);
            setEditTarget(null);
          }}
          onDone={() => {
            setFormOpen(false);
            setEditTarget(null);
            void load();
          }}
        />
      )}

      {detail && (
        <MeetingDetailDialog
          meeting={detail}
          users={users}
          onClose={() => setDetail(null)}
          onEdit={(m) => {
            setDetail(null);
            setEditTarget(m);
          }}
          onChanged={() => {
            setDetail(null);
            void load();
          }}
        />
      )}
    </div>
  );
}

/** کاشی سنجهٔ هفته — هر سنجه رنگ تأکید خودش را دارد */
function Metric({
  label,
  value,
  token,
  icon,
  hint,
}: {
  label: string;
  value: string;
  token: string;
  icon: React.ReactNode;
  hint?: string;
}) {
  return (
    <div
      className="rounded-2xl border px-4 py-4"
      style={{
        borderColor: "var(--card-border)",
        background: "var(--card)",
      }}
    >
      <div className="flex items-center gap-1.5">
        <span style={{ color: `var(${token})` }} aria-hidden>
          {icon}
        </span>
        <span className="min-w-0 truncate text-[11.5px] font-bold text-cmuted">{label}</span>
      </div>
      <p
        className="num mt-1 text-[19px] font-black leading-none"
        style={{ color: `var(${token})` }}
      >
        {value}
      </p>
      {hint && <p className="mt-0.5 truncate text-[10.5px] font-semibold text-cmuted">{hint}</p>}
    </div>
  );
}
