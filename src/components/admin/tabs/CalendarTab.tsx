"use client";

// تب تقویم — معادل وب «کارساز/تقویم» و «مدیران کل» اپ موبایل
//
// • نمای روز و هفته (روز/هفته) هم‌راستا با اپ
// • فیلتر تفکیک‌شدهٔ هر مدیرکل (معادل صفحهٔ مدیران کل)
// • ثبت/ویرایش رویداد و مشاهدهٔ شناسنامهٔ رویداد
// • بر پایهٔ دادهٔ لایهٔ مدیریت (admin-api) و بدون وابستگی به استور موبایل

import { useEffect, useMemo, useState } from "react";
import {
  CalendarDays,
  CalendarRange,
  ChevronLeft,
  ChevronRight,
  LayoutGrid,
  MapPin,
  Plus,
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
import { meetingBadgeLabel, type Meeting, type Mission, type Person } from "@/lib/types";
import { TYPE_STYLE } from "@/lib/constants";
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
import { Avatar } from "@/components/app/Avatar";
import { DayChips } from "@/components/dashboard/DayChips";
import { EmptyDay } from "@/components/dashboard/EmptyDay";
import { AdminButton, AdminCard, CardHeader, EmptyState } from "../ui";
import { MeetingFormDialog } from "../meetings/MeetingFormDialog";
import { MeetingDetailDialog } from "../meetings/MeetingDetailDialog";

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
  // (باگ قبلی: تراشه‌های روز تا ۷ روز آینده می‌روند؛ روزهای خارج از هفتهٔ نمای
  // هفته در weekByDay نبودند و نمای روز همیشه خالی نشان می‌داد)
  const dayMeetings = useMemo(
    () =>
      scoped
        .filter((m) => m.dateKey === selectedDate)
        .sort((a, b) => a.start - b.start),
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

  // خلاصهٔ هفته — تعداد کل، امروز، پرکارترین روز (قابلیت جدید)
  const weekSummary = useMemo(() => {
    let total = 0;
    let busiestKey = "";
    let busiestCount = 0;
    for (const k of weekDayKeys) {
      const n = (weekByDay[k] ?? []).filter((m) => m.type !== "internal_training").length;
      total += n;
      if (n > busiestCount) {
        busiestCount = n;
        busiestKey = k;
      }
    }
    const todayCount = (weekByDay[todayKey] ?? []).filter((m) => m.type !== "internal_training").length;
    return { total, busiestKey, busiestCount, todayCount };
  }, [weekByDay, weekDayKeys, todayKey]);

  return (
    <div className="space-y-4">
      <AdminCard>
        <CardHeader
          title="تقویم"
          subtitle={selectedDg ? "نمای فیلترشده برای مدیرکل انتخاب‌شده" : "نمای روز و هفتهٔ رویدادها"}
          action={
            <AdminButton tone="primary" onClick={() => setFormOpen(true)}>
              <Plus size={13} />
              رویدادٔ جدید
            </AdminButton>
          }
        />

        {/* نوار ابزار: نمای روز/هفته + هفته پیش/بعد */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-cborder px-4 py-3">
          <div className="flex rounded-xl border border-cborder bg-ccard2 p-1">
            <button
              type="button"
              onClick={() => setView("day")}
              aria-pressed={view === "day"}
              className={
                "flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-[14px] font-bold transition-colors " +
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
                "flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-[14px] font-bold transition-colors " +
                (view === "week" ? "bg-cprimary text-white" : "text-cmuted hover:text-csoft")
              }
            >
              <LayoutGrid size={15} />
              هفته
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setWeekOffset((w) => w - 1)}
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-cborder bg-ccard2 text-csoft transition-colors hover:text-cprimary"
              aria-label="هفتهٔ قبل"
            >
              <ChevronRight size={16} />
            </button>
            <span className="num min-w-[150px] text-center text-[14px] font-bold text-csoft">
              {weekLabel}
            </span>
            <button
              type="button"
              onClick={() => setWeekOffset((w) => w + 1)}
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-cborder bg-ccard2 text-csoft transition-colors hover:text-cprimary"
              aria-label="هفتهٔ بعد"
            >
              <ChevronLeft size={16} />
            </button>
            {weekOffset !== 0 && (
              <button
                type="button"
                onClick={() => setWeekOffset(0)}
                className="rounded-lg border border-cborder bg-ccard2 px-2.5 py-1.5 text-[13px] font-bold text-csoft transition-colors hover:text-cprimary"
              >
                این هفته
              </button>
            )}
          </div>
        </div>

        {/* خلاصهٔ هفته — سه سنجهٔ فوری از وضعیت تقویم */}
        <div className="grid grid-cols-3 gap-2 border-b border-cborder px-4 py-3">
          <div className="rounded-xl bg-ccard2 px-3 py-2 text-center">
            <p className="num text-[18px] font-black text-cprimary">{toFa(weekSummary.total)}</p>
            <p className="text-[11.5px] font-bold text-cmuted">رویداد این هفته</p>
          </div>
          <div className="rounded-xl bg-ccard2 px-3 py-2 text-center">
            <p className="num text-[18px] font-black text-ctext">{toFa(weekSummary.todayCount)}</p>
            <p className="text-[11.5px] font-bold text-cmuted">رویداد امروز</p>
          </div>
          <div className="rounded-xl bg-ccard2 px-3 py-2 text-center">
            <p className="truncate text-[14px] font-black text-ctext">
              {weekSummary.busiestCount > 0
                ? `${J_WEEKDAYS[jalaliDow(keyToDate(weekSummary.busiestKey))]} · ${toFa(weekSummary.busiestCount)}`
                : "—"}
            </p>
            <p className="text-[11.5px] font-bold text-cmuted">پرکارترین روز</p>
          </div>
        </div>

        {/* فیلتر مدیران کل — معادل صفحهٔ مدیران کل اپ */}
        <div className="border-b border-cborder px-4 py-3">
          <div className="mb-2 flex items-center gap-1.5 text-[13.5px] font-bold text-cmuted">
            <Users size={13} />
            مدیران کل
          </div>
          <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1">
            <button
              type="button"
              onClick={() => setSelectedDg("")}
              className={
                "flex shrink-0 items-center gap-2 rounded-full border px-3 py-1.5 text-[13.5px] font-bold transition-colors " +
                (selectedDg === ""
                  ? "border-cprimary bg-cprimary-soft text-cprimary"
                  : "border-cborder bg-ccard2 text-csoft hover:border-cprimary/40")
              }
            >
              همهٔ مدیران
            </button>
            {directors.map((d) => {
              const sel = selectedDg === d.id;
              return (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => setSelectedDg(sel ? "" : d.id)}
                  className={
                    "flex shrink-0 items-center gap-2 rounded-full border px-2.5 py-1.5 text-[13.5px] font-bold transition-colors " +
                    (sel
                      ? "border-cprimary bg-cprimary-soft text-cprimary"
                      : "border-cborder bg-ccard2 text-csoft hover:border-cprimary/40")
                  }
                  title={d.role}
                >
                  <Avatar name={d.name} color={d.color} src={d.photo} size={20} />
                  {d.name}
                </button>
              );
            })}
          </div>
        </div>

        {/* نوار روزها */}
        <div className="px-4 pt-3">
          <DayChips
            todayKey={todayKey}
            selectedDate={selectedDate}
            onSelect={(k) => {
              setSelectedDate(k);
              setView("day");
              // همگام‌سازی پنجرهٔ نمای هفته با روز انتخابی — تا نمای هفته هم
              // همان روز را ببیند (تراشه‌ها تا ۷ روز آینده می‌روند و ممکن است
              // از مرز هفتهٔ جاری عبور کنند)
              const ws = addDaysKey(k, -jalaliDow(keyToDate(k)));
              setWeekOffset(Math.round(diffDaysKeys(ws, todayWeekStart) / 7));
            }}
          />
        </div>

        {loading ? (
          <EmptyState icon={<CalendarRange size={20} />} title="در حال بارگذاری تقویم..." />
        ) : view === "week" ? (
          <div className="space-y-3 p-4">
            {weekDayKeys.map((k) => {
              const list = (weekByDay[k] ?? []).filter((m) => m.type !== "internal_training");
              const j = parseJKey(k);
              const wd = jalaliDow(keyToDate(k));
              const isT = k === todayKey;
              return (
                <div
                  key={k}
                  className={
                    "overflow-hidden rounded-2xl border " +
                    (isT ? "border-cprimary/50 bg-cprimary-soft/30" : "border-cborder bg-ccard2")
                  }
                >
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedDate(k);
                      setView("day");
                    }}
                    className="flex w-full items-center justify-between gap-3 px-4 py-2.5 text-right transition-colors hover:bg-cprimary-soft/40"
                  >
                    <div className="flex items-center gap-2.5">
                      <span className={"text-[14.5px] font-extrabold " + (isT ? "text-cprimary" : "text-ctext")}>
                        {J_WEEKDAYS[wd]}
                      </span>
                      <span className="num text-[13px] font-semibold text-cmuted">
                        {toFa(j.jd)} {J_MONTHS[j.jm - 1]}
                      </span>
                      {isT && (
                        <span className="rounded-full bg-cprimary px-2 py-0.5 text-[12px] font-bold text-white">
                          امروز
                        </span>
                      )}
                    </div>
                    <span className="num text-[13px] font-bold text-cmuted">
                      {list.length > 0 ? `${toFa(list.length)} رویداد` : wd === 6 ? "تعطیل" : "بدون رویداد"}
                    </span>
                  </button>
                  {list.length > 0 && (
                    <div className="border-t border-cborder px-4 py-1">
                      {list.map((m) => {
                        const st = TYPE_STYLE[m.type] ?? TYPE_STYLE.internal_deputy;
                        return (
                          <button
                            key={m.id}
                            type="button"
                            onClick={() => openMeeting(m.id)}
                            className="flex w-full items-center gap-3 border-b border-cborder py-2 text-right last:border-b-0 transition-colors hover:bg-cprimary-soft/30"
                          >
                            <span className="num ltr text-[14px] font-semibold text-ctext">{fmtTime(m.start)}</span>
                            <span className={"h-8 w-1.5 shrink-0 rounded-full " + st.bg} />
                            <span className="min-w-0 flex-1 truncate text-[14.5px] font-bold text-ctext">
                              {m.title}
                            </span>
                            <span title={meetingBadgeLabel(m.type)} className={"inline-block max-w-[150px] truncate shrink-0 rounded-full px-2 py-0.5 text-[11.5px] font-bold text-white " + st.bg}>
                              {meetingBadgeLabel(m.type)}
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
        ) : (
          <div className="p-4">
            <div className="mb-3 flex items-center justify-center gap-2 rounded-2xl border border-cborder bg-ccard2 px-4 py-2.5">
              <CalendarDays size={16} className="shrink-0 text-cprimary" />
              <span className="text-[14.5px] font-bold text-ctext">
                {fmtJDate(selectedDate, { withWeekday: true, withYear: true })}
              </span>
              {isToday && (
                <span className="rounded-full bg-cprimary px-2.5 py-0.5 text-[12.5px] font-bold text-white">
                  امروز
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
              <div className="space-y-2.5">
                <div className="flex items-baseline justify-between">
                  <h3 className="text-[15px] font-extrabold text-ctext">برنامهٔ روز</h3>
                  <span className="num text-[13px] font-bold text-cmuted">
                    {toFa(dayMeetings.length)} رویداد
                  </span>
                </div>
                {dayMeetings.map((m) => {
                  const st = TYPE_STYLE[m.type] ?? TYPE_STYLE.internal_deputy;
                  const ongoing = isToday && m.start <= nowMin && nowMin < m.end;
                  const past = isToday && m.end <= nowMin;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => openMeeting(m.id)}
                      className={
                        "flex w-full items-center gap-3 rounded-2xl border border-cborder bg-ccard2 px-3.5 py-3 text-right transition-colors hover:border-cprimary/40 " +
                        (past ? "opacity-55" : "")
                      }
                    >
                      <div className="flex w-14 shrink-0 flex-col items-center">
                        <span className="num ltr text-[15px] font-extrabold text-ctext">{fmtTime(m.start)}</span>
                        <span className="num ltr text-[12.5px] font-semibold text-cmuted">{fmtTime(m.end)}</span>
                      </div>
                      <span className={"h-11 w-1.5 shrink-0 rounded-full " + st.bg} />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <span className="truncate text-[15px] font-extrabold text-ctext">{m.title}</span>
                          {ongoing && <span className={"pulse-dot h-2 w-2 shrink-0 rounded-full " + st.bg} />}
                        </div>
                        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12.5px] font-semibold text-cmuted">
                          <span className="flex items-center gap-1">
                            <CalendarRange size={11} />
                            {meetingBadgeLabel(m.type)}
                          </span>
                          {m.location && (
                            <span className="flex items-center gap-1">
                              <MapPin size={11} />
                              {m.location}
                            </span>
                          )}
                          <span className="num">{fmtDuration(m.end - m.start)}</span>
                        </div>
                      </div>
                      <ChevronLeft size={16} className="shrink-0 text-cmuted" />
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </AdminCard>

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
