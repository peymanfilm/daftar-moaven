"use client";

// صفحه ماموریت‌ها — مدیریت ماموریت‌های استانی و خارج از شهر
// هر ماموریت یک بازه زمانی است که رویدادها و تکالیف به آن پیوند می‌خورند
// تا کل برنامه ماموریت (رویدادها، کارها و زمان‌ها) از یک نگاه مدیریت شود

import { useMemo, useState } from "react";
import { Plane, Plus } from "lucide-react";
import { toast } from "sonner";
import { useApp } from "@/lib/store";
import { hasAnyPerm } from "@/lib/menu-registry";
import { useMe } from "@/hooks/use-people";
import { type Mission, type MissionStatusKey } from "@/lib/types";
import { dateToKey } from "@/lib/jalali";
import { MissionCreateSheet } from "./MissionCreateSheet";
import { MissionDetailView } from "./MissionDetailView";
import { MissionListCard } from "./MissionListCard";
import { missionStatus } from "./missions-meta";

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
    return (
      <MissionDetailView
        selected={selected}
        todayKey={todayKey}
        meetings={meetings}
        assignments={assignments}
        isOffice={isOffice}
        confirmDelete={confirmDelete}
        setConfirmDelete={setConfirmDelete}
        setSelectedId={setSelectedId}
        removeMission={removeMission}
        linkMission={linkMission}
        setLinkMission={setLinkMission}
        setAssignmentMission={setAssignmentMission}
        onOpenMeeting={onOpenMeeting}
        onOpenAssignment={onOpenAssignment}
        onCreateInMission={onCreateInMission}
        onOpenTrip={onOpenTrip}
      />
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
            {sorted.map((m) => (
              <MissionListCard
                key={m.id}
                m={m}
                todayKey={todayKey}
                meetings={meetings}
                assignments={assignments}
                setSelectedId={setSelectedId}
              />
            ))}
          </div>
        )}
      </div>

      {/* برگه ثبت ماموریت جدید */}
      <MissionCreateSheet
        createOpen={createOpen}
        setCreateOpen={setCreateOpen}
        fTitle={fTitle}
        setFTitle={setFTitle}
        fDest={fDest}
        setFDest={setFDest}
        fStart={fStart}
        setFStart={setFStart}
        fEnd={fEnd}
        setFEnd={setFEnd}
        fNote={fNote}
        setFNote={setFNote}
        pickStart={pickStart}
        setPickStart={setPickStart}
        pickEnd={pickEnd}
        setPickEnd={setPickEnd}
        submitMission={submitMission}
      />
    </div>
  );
}
