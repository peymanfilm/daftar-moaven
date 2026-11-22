"use client";

// جزئیات ماموریت — استخراج‌شده به‌صورت مکانیکی از MissionsScreen.
import type { Dispatch, SetStateAction } from "react";
import {
  CalendarDays,
  CalendarPlus,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Link2,
  MapPin,
  Navigation,
  Plane,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import {
  ASSIGNMENT_STATUS_LABEL,
  MISSION_STATUS,
  isPrayerMeeting,
  type Assignment,
  type Meeting,
  type Mission,
} from "@/lib/types";
import { fmtJDate } from "@/lib/jalali";
import { fmtTime, missionDayCount, toFa } from "@/lib/format";
import { PrayerMark } from "@/components/dashboard/PrayerMark";
import { countdownLabel, missionStatus, STATUS_TONE } from "./missions-meta";
import { LinkAssignmentSheet } from "./LinkAssignmentSheet";

export function MissionDetailView({
  selected,
  todayKey,
  meetings,
  assignments,
  isOffice,
  confirmDelete,
  setConfirmDelete,
  setSelectedId,
  removeMission,
  linkMission,
  setLinkMission,
  setAssignmentMission,
  onOpenMeeting,
  onOpenAssignment,
  onCreateInMission,
  onOpenTrip,
}: {
  selected: Mission;
  todayKey: string;
  meetings: Meeting[];
  assignments: Assignment[];
  isOffice: boolean;
  confirmDelete: boolean;
  setConfirmDelete: Dispatch<SetStateAction<boolean>>;
  setSelectedId: Dispatch<SetStateAction<string | null>>;
  removeMission: (id: string) => void;
  linkMission: Mission | null;
  setLinkMission: Dispatch<SetStateAction<Mission | null>>;
  setAssignmentMission: (assignmentId: string, missionId: string | undefined) => void;
  onOpenMeeting: (id: string) => void;
  onOpenAssignment: (id: string) => void;
  onCreateInMission: (missionId: string) => void;
  onOpenTrip: (missionId: string) => void;
}) {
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
