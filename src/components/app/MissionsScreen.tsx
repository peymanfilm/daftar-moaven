"use client";

// صفحه ماموریت‌ها — مدیریت ماموریت‌های استانی و خارج از شهر
// هر ماموریت یک بازه زمانی است که رویدادها و تکالیف به آن پیوند می‌خورند
// تا کل برنامه ماموریت (رویدادها، کارها و زمان‌ها) از یک نگاه مدیریت شود

import { useMemo, useState } from "react";
import {
  CalendarDays,
  CalendarPlus,
  Check,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Link2,
  MapPin,
  NotebookPen,
  Navigation,
  Plane,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { useApp } from "@/lib/store";
import { hasAnyPerm } from "@/lib/menu-registry";
import { useMe } from "@/hooks/use-people";
import {
  ASSIGNMENT_STATUS_LABEL,
  MISSION_STATUS,
  isPrayerMeeting,
  type Assignment,
  type Mission,
  type MissionStatusKey,
} from "@/lib/types";
import { dateToKey, diffDaysKeys, fmtJDate } from "@/lib/jalali";
import { fmtTime, missionDayCount, toFa } from "@/lib/format";
import { JalaliDatePicker, Sheet } from "./Pickers";
import { PrayerMark } from "@/components/dashboard/PrayerMark";

/** وضعیت ماموریت نسبت به امروز */
function missionStatus(m: Mission, todayKey: string): MissionStatusKey {
  if (m.closed) return "closed";
  if (m.endDateKey < todayKey) return "past";
  if (m.startDateKey <= todayKey) return "ongoing";
  return "upcoming";
}

const STATUS_TONE: Record<MissionStatusKey, { bg: string; fg: string }> = {
  ongoing: { bg: "color-mix(in srgb, var(--success) 14%, transparent)", fg: "var(--success)" },
  upcoming: { bg: "color-mix(in srgb, var(--primary) 12%, transparent)", fg: "var(--primary)" },
  past: { bg: "var(--ccard2)", fg: "var(--muted)" },
  closed: { bg: "var(--ccard2)", fg: "var(--muted)" },
};

/** برچسب شمارش نسبت به امروز: «۲ روز مانده» / «روز دوم ماموریت» */
function countdownLabel(m: Mission, todayKey: string): string | null {
  const st = missionStatus(m, todayKey);
  if (st === "upcoming") {
    const d = diffDaysKeys(m.startDateKey, todayKey);
    return d === 1 ? "فردا شروع می‌شود" : `شروع تا ${toFa(d)} روز دیگر`;
  }
  if (st === "ongoing") {
    const d = diffDaysKeys(todayKey, m.startDateKey) + 1;
    return `روز ${toFa(d)} ماموریت`;
  }
  return null;
}

export function MissionsScreen({
  onOpenMeeting,
  onOpenAssignment,
  onCreateInMission,
  onOpenTrip,
}: {
  onOpenMeeting: (id: string) => void;
  onOpenAssignment: (id: string) => void;
  onCreateInMission: (missionId: string) => void;
  onOpenTrip: (missionId: string) => void;
}) {
  const missions = useApp((s) => s.missions);
  const meetings = useApp((s) => s.meetings);
  const assignments = useApp((s) => s.assignments);
  const addMission = useApp((s) => s.addMission);
  const removeMission = useApp((s) => s.removeMission);
  const setAssignmentMission = useApp((s) => s.setAssignmentMission);
  // ثبت/حذف ماموریت مخصوص دفتر است — بقیه فقط مشاهده و ورود به جزئیات
  const me = useMe();
  const isOffice = hasAnyPerm(me?.permissions, ["missions.write"]); // نوشتن ماموریت — مجوزمحور

  const todayKey = dateToKey(new Date());
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [linkMission, setLinkMission] = useState<Mission | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  // ---- فرم ماموریت جدید ----
  const [fTitle, setFTitle] = useState("");
  const [fDest, setFDest] = useState("");
  const [fStart, setFStart] = useState(todayKey);
  const [fEnd, setFEnd] = useState(todayKey);
  const [fNote, setFNote] = useState("");
  const [pickStart, setPickStart] = useState(false);
  const [pickEnd, setPickEnd] = useState(false);

  const selected = selectedId ? missions.find((m) => m.id === selectedId) : undefined;

  // مرتب‌سازی: در حال انجام → پیش‌رو → پایان‌یافته/بسته‌شده؛ هر گروه بر اساس تاریخ شروع
  const orderOf: Record<MissionStatusKey, number> = { ongoing: 0, upcoming: 1, past: 2, closed: 3 };
  const sorted = useMemo(
    () =>
      [...missions].sort((a, b) => {
        const d = orderOf[missionStatus(a, todayKey)] - orderOf[missionStatus(b, todayKey)];
        return d !== 0 ? d : a.startDateKey.localeCompare(b.startDateKey);
      }),
    [missions, todayKey],
  );

  const submitMission = () => {
    if (!fTitle.trim()) {
      toast.error("عنوان ماموریت را وارد کنید");
      return;
    }
    if (!fDest.trim()) {
      toast.error("مقصد ماموریت را وارد کنید");
      return;
    }
    if (fEnd < fStart) {
      toast.error("بازه زمانی نامعتبر است", { description: "تاریخ پایان نمی‌تواند پیش از شروع باشد." });
      return;
    }
    addMission({
      title: fTitle.trim(),
      destination: fDest.trim(),
      startDateKey: fStart,
      endDateKey: fEnd,
      note: fNote.trim(),
    });
    toast.success("ماموریت ثبت شد", { description: "حالا رویدادها و تکالیف ماموریت را به آن پیوند بزنید." });
    setFTitle("");
    setFDest("");
    setFStart(todayKey);
    setFEnd(todayKey);
    setFNote("");
    setCreateOpen(false);
  };

  // ================= جزئیات ماموریت =================
  if (selected) {
    const st = missionStatus(selected, todayKey);
    const tone = STATUS_TONE[st];
    const mMeetings = meetings
      .filter((m) => m.missionId === selected.id)
      .sort((a, b) => a.dateKey.localeCompare(b.dateKey) || a.start - b.start);
    const mAssignments = assignments.filter((a) => a.missionId === selected.id && a.status !== "archived");
    const cd = countdownLabel(selected, todayKey);

    return (
      <div className="screen-in flex h-full flex-col" dir="rtl">
        <header className="flex items-center gap-2 border-b border-cborder px-4 py-3.5">
          <button
            onClick={() => {
              setSelectedId(null);
              setConfirmDelete(false);
            }}
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-cborder bg-ccard2 text-csoft transition-colors hover:text-cprimary"
            aria-label="بازگشت به فهرست ماموریت‌ها"
          >
            <ChevronRight size={18} />
          </button>
          <h1 className="min-w-0 flex-1 truncate text-[17px] font-extrabold text-ctext">جزئیات ماموریت</h1>
          {/* حذف دومرحله‌ای — بدون پنجره سیستمی؛ فقط دفتر اجازهٔ حذف دارد */}
          {isOffice && (
            <button
              onClick={() => {
                if (!confirmDelete) {
                  setConfirmDelete(true);
                  toast.info("برای حذف ماموریت، دوباره بزنید");
                  return;
                }
                removeMission(selected.id);
                setSelectedId(null);
                setConfirmDelete(false);
                toast.success("ماموریت حذف شد", { description: "پیوند رویدادها و تکالیف آن باز شد." });
              }}
              className={
                "flex h-9 items-center gap-1.5 rounded-xl border px-3 text-[13.5px] font-bold transition-colors " +
                (confirmDelete
                  ? "border-cdanger bg-cdanger/10 text-cdanger"
                  : "border-cborder bg-ccard2 text-cmuted hover:text-cdanger")
              }
              aria-label="حذف ماموریت"
            >
              <Trash2 size={14} />
              {confirmDelete ? "تایید حذف" : "حذف"}
            </button>
          )}
        </header>

        <div className="slim-scroll min-h-0 flex-1 overflow-y-auto px-4 pb-28 pt-3">
          {/* شناسنامه ماموریت */}
          <section className="glass-card px-4 py-4">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <h2 className="text-[17px] font-extrabold leading-6 text-ctext">{selected.title}</h2>
                <p className="mt-1 flex items-center gap-1.5 text-[13.5px] font-bold text-cmuted">
                  <MapPin size={13} className="shrink-0" style={{ color: "var(--indigo)" }} />
                  {selected.destination}
                </p>
              </div>
              <span
                className="shrink-0 rounded-full px-2.5 py-1 text-[12px] font-extrabold"
                style={{ background: tone.bg, color: tone.fg }}
              >
                {MISSION_STATUS[st]}
              </span>
            </div>
            <div className="num mt-2.5 flex flex-wrap items-center gap-2 text-[13.5px] font-bold text-csoft">
              <CalendarDays size={14} className="shrink-0 text-cmuted" />
              {fmtJDate(selected.startDateKey)} تا {fmtJDate(selected.endDateKey)}
              <span className="rounded-full bg-cprimary-soft px-2 py-0.5 text-[12px] font-extrabold text-cprimary">
                {toFa(missionDayCount(selected.startDateKey, selected.endDateKey))} روز ماموریت
              </span>
              {cd && (
                <span
                  className="mr-auto rounded-full px-2 py-0.5 text-[12px] font-extrabold"
                  style={{ background: tone.bg, color: tone.fg }}
                >
                  {cd}
                </span>
              )}
            </div>
            {selected.note && (
              <p className="mt-2.5 rounded-xl border border-cborder bg-ccard2 px-3 py-2.5 text-[13px] font-medium leading-5 text-csoft">
                {selected.note}
              </p>
            )}
          </section>

          {/* حالت سفر — برنامه ساعتی ماموریت */}
          {st !== "past" && st !== "closed" && (
            <button
              onClick={() => onOpenTrip(selected.id)}
              className="mt-3 flex w-full items-center justify-center gap-2 rounded-2xl py-3 text-[15px] font-extrabold text-white transition-transform active:scale-[0.97]"
              style={{ background: "var(--indigo)" }}
            >
              <Navigation size={16} />
              ورود به حالت ماموریت (برنامه ساعتی)
            </button>
          )}

          {/* اقدامات سریع */}
          <div className="mt-2.5 grid grid-cols-2 gap-2.5">
            <button
              onClick={() => onCreateInMission(selected.id)}
              className="flex items-center justify-center gap-2 rounded-2xl bg-cprimary py-3 text-[14.5px] font-extrabold text-white transition-transform active:scale-[0.97]"
            >
              <CalendarPlus size={16} />
              ثبت رویداد در ماموریت
            </button>
            <button
              onClick={() => setLinkMission(selected)}
              className="flex items-center justify-center gap-2 rounded-2xl border border-cborder bg-ccard py-3 text-[14.5px] font-extrabold text-csoft transition-transform active:scale-[0.97]"
            >
              <Link2 size={16} className="text-cprimary" />
              پیوند تکلیف
            </button>
          </div>

          {/* رویدادها ماموریت */}
          <h3 className="mb-2 mt-5 flex items-center justify-between px-0.5 text-[15px] font-extrabold text-ctext">
            <span className="flex items-center gap-2">
              <Plane size={15} style={{ color: "var(--indigo)" }} />
              برنامه رویدادهای ماموریت
            </span>
            <span className="num text-[12.5px] font-bold text-cmuted">{toFa(mMeetings.length)} رویداد</span>
          </h3>
          {mMeetings.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-cborder bg-ccard2/50 px-4 py-5 text-center">
              <p className="text-[13.5px] font-bold text-cmuted">هنوز رویداد‌ای برای این ماموریت ثبت نشده است</p>
              <p className="mt-1 text-[12px] text-cmuted">با «ثبت رویداد در ماموریت» برنامه روزهای ماموریت را بچینید</p>
            </div>
          ) : (
            <div className="space-y-2">
              {mMeetings.map((m) => (
                <button
                  key={m.id}
                  onClick={() => onOpenMeeting(m.id)}
                  className="flex w-full items-center gap-3 rounded-2xl border border-cborder bg-ccard px-3.5 py-3 text-right transition-transform active:scale-[0.98]"
                >
                  <span
                    className="num flex h-11 w-11 shrink-0 flex-col items-center justify-center rounded-xl"
                    style={{
                      background: "color-mix(in srgb, var(--indigo) 13%, transparent)",
                      color: "var(--indigo)",
                    }}
                  >
                    <span className="text-[11px] font-bold leading-3">{fmtJDate(m.dateKey, { withYear: false })}</span>
                    <span className="text-[12.5px] font-extrabold leading-4">
                      {fmtTime(m.start)}
                    </span>
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-1.5">
                      {isPrayerMeeting(m) && <PrayerMark size={11} />}
                      <span className="min-w-0 truncate text-[14.5px] font-extrabold text-ctext">{m.title}</span>
                    </span>
                    <span className="mt-0.5 block truncate text-[12px] font-bold text-cmuted">
                      {fmtTime(m.start)} تا {fmtTime(m.end)} — {m.location}
                    </span>
                  </span>
                  <ChevronLeft size={14} className="shrink-0 text-cmuted/60" aria-hidden />
                </button>
              ))}
            </div>
          )}

          {/* تکالیف مرتبط */}
          <h3 className="mb-2 mt-5 flex items-center justify-between px-0.5 text-[15px] font-extrabold text-ctext">
            <span className="flex items-center gap-2">
              <ClipboardList size={15} style={{ color: "var(--indigo)" }} />
              تکالیف مرتبط با ماموریت
            </span>
            <span className="num text-[12.5px] font-bold text-cmuted">{toFa(mAssignments.length)} تکلیف</span>
          </h3>
          {mAssignments.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-cborder bg-ccard2/50 px-4 py-5 text-center">
              <p className="text-[13.5px] font-bold text-cmuted">تکلیفی پیوند نشده است</p>
              <p className="mt-1 text-[12px] text-cmuted">از «پیوند تکلیف»، کارهای قبل و حین ماموریت را متصل کنید</p>
            </div>
          ) : (
            <div className="space-y-2">
              {mAssignments.map((a) => (
                <div
                  key={a.id}
                  className="flex items-center gap-2.5 rounded-2xl border border-cborder bg-ccard px-3.5 py-3"
                >
                  <button onClick={() => onOpenAssignment(a.id)} className="min-w-0 flex-1 text-right" aria-label={`مشاهده جزئیات ${a.title}`}>
                    <span className="block truncate text-[14.5px] font-extrabold text-ctext">{a.title}</span>
                    <span className="mt-1 flex items-center gap-2">
                      <span className="h-1.5 w-16 overflow-hidden rounded-full bg-ccard2">
                        <span
                          className="block h-full rounded-full"
                          style={{ width: `${a.progress}%`, background: "var(--indigo)" }}
                        />
                      </span>
                      <span className="num text-[11.5px] font-bold text-cmuted">{toFa(a.progress)}٪</span>
                      <span className="truncate text-[11.5px] font-bold text-cmuted">
                        {ASSIGNMENT_STATUS_LABEL[a.status]}
                      </span>
                    </span>
                  </button>
                  <button
                    onClick={() => {
                      setAssignmentMission(a.id, undefined);
                      toast.success("پیوند تکلیف باز شد");
                    }}
                    className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-cborder bg-ccard2 text-cmuted transition-colors hover:text-cdanger"
                    aria-label={`برداشتن پیوند ${a.title}`}
                  >
                    <X size={13} />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* برگه پیوند تکلیف */}
        <LinkAssignmentSheet mission={linkMission} onClose={() => setLinkMission(null)} onLink={setAssignmentMission} />
      </div>
    );
  }

  // ================= فهرست ماموریت‌ها =================
  return (
    <div className="screen-in flex h-full flex-col" dir="rtl">
      <header className="flex items-center gap-2 px-4 pb-2 pt-4">
        <h1 className="flex-1 text-[17px] font-extrabold text-ctext">ماموریت‌ها</h1>
        {isOffice && (
          <button
            onClick={() => setCreateOpen(true)}
            className="flex items-center gap-1.5 rounded-xl bg-cprimary px-3.5 py-2.5 text-[14px] font-extrabold text-white transition-transform active:scale-95"
            aria-label="ثبت ماموریت جدید"
          >
            <Plus size={16} />
            ماموریت جدید
          </button>
        )}
      </header>

      <div className="slim-scroll min-h-0 flex-1 overflow-y-auto px-4 pb-28 pt-1">
        <p className="mb-3 px-0.5 text-[13px] font-bold leading-5 text-cmuted">
          ماموریت‌های استانی و خارج از شهر را اینجا ثبت کنید تا رویدادها و کارهای هر ماموریت، با زمان دقیق‌شان یکجا مدیریت شود.
        </p>

        {sorted.length === 0 ? (
          <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-cborder bg-ccard2/50 px-6 py-10 text-center">
            <span
              className="flex h-14 w-14 items-center justify-center rounded-2xl"
              style={{
                background: "color-mix(in srgb, var(--indigo) 13%, transparent)",
                color: "var(--indigo)",
              }}
            >
              <Plane size={26} strokeWidth={1.8} />
            </span>
            <p className="text-[15px] font-extrabold text-ctext">هنوز ماموریتی ثبت نشده است</p>
            <p className="text-[13px] font-bold leading-5 text-cmuted">
              اولین سفر را ثبت کنید؛ بعد رویدادها و تکالیفش را به آن پیوند بزنید تا همه‌چیز یکجا باشد.
            </p>
            {isOffice && (
              <button
                onClick={() => setCreateOpen(true)}
                className="mt-1 flex items-center gap-1.5 rounded-xl bg-cprimary px-4 py-2.5 text-[14px] font-extrabold text-white transition-transform active:scale-95"
              >
                <Plus size={15} />
                ثبت ماموریت
              </button>
            )}
          </div>
        ) : (
          <div className="space-y-2.5">
            {sorted.map((m) => {
              const st = missionStatus(m, todayKey);
              const tone = STATUS_TONE[st];
              const cd = countdownLabel(m, todayKey);
              const mc = meetings.filter((x) => x.missionId === m.id).length;
              const ac = assignments.filter((x) => x.missionId === m.id && x.status !== "archived").length;
              return (
                <button
                  key={m.id}
                  onClick={() => setSelectedId(m.id)}
                  className="w-full rounded-2xl border border-cborder bg-ccard px-4 py-3.5 text-right transition-transform active:scale-[0.98]"
                  aria-label={`مشاهده جزئیات ${m.title}`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h2 className="truncate text-[15.5px] font-extrabold text-ctext">{m.title}</h2>
                      <p className="mt-1 flex items-center gap-1.5 text-[13px] font-bold text-cmuted">
                        <MapPin size={12} className="shrink-0" style={{ color: "var(--indigo)" }} />
                        {m.destination}
                        <span className="num">· {fmtJDate(m.startDateKey, { withYear: false })} تا {fmtJDate(m.endDateKey, { withYear: false })}</span>
                      </p>
                    </div>
                    <span
                      className="shrink-0 rounded-full px-2.5 py-1 text-[11.5px] font-extrabold"
                      style={{ background: tone.bg, color: tone.fg }}
                    >
                      {MISSION_STATUS[st]}
                    </span>
                  </div>
                  <div className="mt-2.5 flex flex-wrap items-center gap-2">
                    <span className="num flex items-center gap-1 rounded-full border border-cborder bg-ccard2 px-2 py-0.5 text-[11.5px] font-bold text-csoft">
                      <CalendarDays size={10} style={{ color: "var(--indigo)" }} />
                      {toFa(missionDayCount(m.startDateKey, m.endDateKey))} روز
                    </span>
                    <span className="num flex items-center gap-1 rounded-full border border-cborder bg-ccard2 px-2 py-0.5 text-[11.5px] font-bold text-csoft">
                      <Plane size={10} style={{ color: "var(--indigo)" }} />
                      {toFa(mc)} رویداد
                    </span>
                    <span className="num flex items-center gap-1 rounded-full border border-cborder bg-ccard2 px-2 py-0.5 text-[11.5px] font-bold text-csoft">
                      <ClipboardList size={10} style={{ color: "var(--indigo)" }} />
                      {toFa(ac)} تکلیف
                    </span>
                    {cd && (
                      <span className="mr-auto text-[11.5px] font-extrabold" style={{ color: tone.fg }}>
                        {cd}
                      </span>
                    )}
                    <ChevronLeft size={14} className="shrink-0 text-cmuted/60" aria-hidden />
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* برگه ثبت ماموریت جدید */}
      <Sheet open={createOpen} onClose={() => setCreateOpen(false)} title="ثبت ماموریت جدید">
        <div className="space-y-3 pb-2">
          <div>
            <label className="mb-1.5 block text-[13.5px] font-bold text-csoft">عنوان ماموریت</label>
            <input
              value={fTitle}
              onChange={(e) => setFTitle(e.target.value)}
              className="w-full rounded-xl border border-cborder bg-ccard2 px-3.5 py-2.5 text-[15px] font-semibold outline-none transition-colors placeholder:text-cmuted focus:border-cprimary/60"
              placeholder="مثال: سفر استانی اردبیل"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-[13.5px] font-bold text-csoft">مقصد (شهر / استان)</label>
            <input
              value={fDest}
              onChange={(e) => setFDest(e.target.value)}
              className="w-full rounded-xl border border-cborder bg-ccard2 px-3.5 py-2.5 text-[15px] font-semibold outline-none transition-colors placeholder:text-cmuted focus:border-cprimary/60"
              placeholder="مثال: اردبیل"
            />
          </div>
          <div>
            <label className="mb-1.5 flex items-center gap-1.5 text-[13.5px] font-bold text-csoft">
              <CalendarDays size={13} />
              بازه سفر
            </label>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setPickStart(true)}
                className="num flex flex-1 items-center justify-between rounded-xl border border-cborder bg-ccard2 px-3 py-2.5 text-[14px] font-bold transition-colors hover:border-cprimary/50"
              >
                <span className="text-[12px] text-cmuted">از</span>
                {fmtJDate(fStart, { withYear: false })}
              </button>
              <button
                onClick={() => setPickEnd(true)}
                className="num flex flex-1 items-center justify-between rounded-xl border border-cborder bg-ccard2 px-3 py-2.5 text-[14px] font-bold transition-colors hover:border-cprimary/50"
              >
                <span className="text-[12px] text-cmuted">تا</span>
                {fmtJDate(fEnd, { withYear: false })}
              </button>
            </div>
          </div>
          <div>
            <label className="mb-1.5 flex items-center gap-1.5 text-[13.5px] font-bold text-csoft">
              <NotebookPen size={13} />
              یادداشت (اختیاری)
            </label>
            <input
              value={fNote}
              onChange={(e) => setFNote(e.target.value)}
              className="w-full rounded-xl border border-cborder bg-ccard2 px-3.5 py-2.5 text-[15px] font-semibold outline-none transition-colors placeholder:text-cmuted focus:border-cprimary/60"
              placeholder="هتل، بلیت، نکات هماهنگی..."
            />
          </div>
          <button
            onClick={submitMission}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-cprimary py-3 text-[15.5px] font-extrabold text-white transition-transform active:scale-[0.98]"
          >
            <Check size={16} />
            ثبت ماموریت
          </button>
        </div>
      </Sheet>

      <JalaliDatePicker open={pickStart} onClose={() => setPickStart(false)} value={fStart} onChange={setFStart} />
      <JalaliDatePicker open={pickEnd} onClose={() => setPickEnd(false)} value={fEnd} onChange={setFEnd} />
    </div>
  );
}

/** برگه پیوند تکالیف موجود به ماموریت */
function LinkAssignmentSheet({
  mission,
  onClose,
  onLink,
}: {
  mission: Mission | null;
  onClose: () => void;
  onLink: (assignmentId: string, missionId: string | undefined) => void;
}) {
  const assignments = useApp((s) => s.assignments);
  const live = useMemo(
    () => assignments.filter((a: Assignment) => a.status !== "archived"),
    [assignments],
  );

  return (
    <Sheet open={!!mission} onClose={onClose} title="پیوند تکلیف به ماموریت">
      <p className="mb-2.5 text-[12.5px] font-bold leading-5 text-cmuted">
        تکلیف را بزنید تا به «{mission?.title}» پیوند بخورد؛ تکالیف متصل با علامت تایید مشخص‌اند.
      </p>
      <div className="slim-scroll max-h-[52dvh] space-y-2 overflow-y-auto pb-2">
        {live.length === 0 && (
          <p className="rounded-xl border border-dashed border-cborder px-4 py-5 text-center text-[13.5px] font-bold text-cmuted">
            تکلیف فعالی برای پیوند وجود ندارد
          </p>
        )}
        {live.map((a) => {
          const linked = mission ? a.missionId === mission.id : false;
          return (
            <button
              key={a.id}
              onClick={() => {
                if (!mission) return;
                onLink(a.id, linked ? undefined : mission.id);
                toast.success(linked ? "پیوند تکلیف باز شد" : "تکلیف به ماموریت پیوند خورد");
              }}
              className={
                "flex w-full items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-right transition-colors " +
                (linked ? "border-cprimary bg-cprimary-soft" : "border-cborder bg-ccard2 hover:border-cprimary/40")
              }
            >
              <span className="min-w-0">
                <span className="block truncate text-[14px] font-bold text-ctext">{a.title}</span>
                <span className="num mt-0.5 block text-[11.5px] font-bold text-cmuted">
                  {toFa(a.progress)}٪ · {ASSIGNMENT_STATUS_LABEL[a.status]}
                </span>
              </span>
              <span
                className={
                  "flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 transition-colors " +
                  (linked ? "border-cprimary bg-cprimary text-white" : "border-cmuted/50 text-transparent")
                }
              >
                <Check size={13} />
              </span>
            </button>
          );
        })}
      </div>
    </Sheet>
  );
}
