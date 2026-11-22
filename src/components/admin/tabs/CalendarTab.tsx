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
//
// بخش‌های نمایشی به‌صورت مکانیکی (فقط جابجایی کد) به هم‌سایه‌ها منتقل شده‌اند:
// CalendarHeaderMetrics، CalendarViewToolbar، CalendarDirectorsFilter،
// CalendarDirectorMeetings، CalendarWeekView، CalendarDayView، CalendarDayEventCard.

import { useEffect, useMemo, useState } from "react";
import { CalendarDays, CalendarRange, Plus } from "lucide-react";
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
  type Meeting,
  type Mission,
  type Person,
} from "@/lib/types";
import {
  addDaysKey,
  dateToKey,
  diffDaysKeys,
  fmtJDate,
  jalaliDow,
  keyToDate,
  parseJKey,
  J_MONTHS,
} from "@/lib/jalali";
import { toFa } from "@/lib/format";
import { JalaliDatePicker } from "@/components/app/Pickers";
import { AdminButton, AdminCard, CardHeader, EmptyState } from "../ui";
import { MeetingFormDialog } from "../meetings/MeetingFormDialog";
import { MeetingDetailDialog } from "../meetings/MeetingDetailDialog";
import { CalendarHeaderMetrics } from "./CalendarHeaderMetrics";
import { CalendarViewToolbar } from "./CalendarViewToolbar";
import { CalendarDirectorsFilter } from "./CalendarDirectorsFilter";
import { CalendarDirectorMeetings } from "./CalendarDirectorMeetings";
import { CalendarWeekView } from "./CalendarWeekView";
import { CalendarDayView } from "./CalendarDayView";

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
        <CalendarHeaderMetrics
          isToday={isToday}
          selectedDow={selectedDow}
          selectedJ={selectedJ}
          dayMeetings={dayMeetings}
          dayMinutes={dayMinutes}
          weekSummary={weekSummary}
          goToday={goToday}
        />

        {/* ——— نوار ابزار: نمای روز/هفته + پیمایش ——— */}
        {!selectedDg && <CalendarViewToolbar
          view={view}
          setView={setView}
          weekOffset={weekOffset}
          setWeekOffset={setWeekOffset}
          weekLabel={weekLabel}
          isToday={isToday}
          goToday={goToday}
        />}

        {/* ——— فیلتر مدیران کل ——— */}
        <CalendarDirectorsFilter
          selectedDg={selectedDg}
          setSelectedDg={setSelectedDg}
          directors={directors}
          meetings={meetings}
        />

        {/* ——— نوار روزها ——— */}
        {!selectedDg && <div className="flex items-center justify-between gap-3 border-b border-cborder bg-ccard2/40 px-4 py-3 sm:px-5"><span className="text-sm text-csoft">برای نمایش برنامهٔ هر روز، تاریخ را انتخاب کنید.</span><button type="button" onClick={() => setDatePickerOpen(true)} className="flex min-h-11 shrink-0 items-center gap-2 rounded-xl border border-cborder bg-ccard px-3 text-sm font-bold text-cprimary"><CalendarDays size={16} /> انتخاب تاریخ</button></div>}

        {loading ? (
          <EmptyState icon={<CalendarRange size={20} />} title="در حال بارگذاری تقویم..." />
        ) : selectedDg ? (
          <CalendarDirectorMeetings
            directorMeetings={directorMeetings}
            openMeeting={openMeeting}
          />
        ) : view === "week" ? (
          <CalendarWeekView
            weekDayKeys={weekDayKeys}
            weekByDay={weekByDay}
            todayKey={todayKey}
            openDay={openDay}
            openMeeting={openMeeting}
            users={users}
          />
        ) : (
          <CalendarDayView
            isToday={isToday}
            selectedDate={selectedDate}
            nextMeeting={nextMeeting}
            dayMeetings={dayMeetings}
            dayMinutes={dayMinutes}
            scoped={scoped}
            setFormOpen={setFormOpen}
            nowMin={nowMin}
            openMeeting={openMeeting}
            users={users}
          />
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
