"use client";

// دیالوگ جزئیات ماموریت — معادل وب «صفحه ماموریت‌ها»ی اپ موبایل:
// شناسنامهٔ سفر، پنجرهٔ دسترس‌پذیری، برنامهٔ ساعتی (حالت سفر)، رویدادها و
// تکالیف پیوندخورده، پیوند دوبارهٔ تکلیف و ثبت رویداد در ماموریت.

import { useMemo, useState } from "react";
import { toast } from "sonner";
import { linkAssignmentMission, removeTripStop, type ServerUser } from "@/lib/endpoints";
import { updateMission } from "@/lib/admin-api";
import { errorMessage } from "@/lib/api";
import {
  type Assignment,
  type Meeting,
  type Mission,
  type TripStop,
} from "@/lib/types";
import { addDaysKey, dateToKey, diffDaysKeys } from "@/lib/jalali";
import { AdminDialog } from "../ui";
import { MissionIdentitySection } from "./detail/sections/MissionIdentitySection";
import { ContactWindowSection } from "./detail/sections/ContactWindowSection";
import { TripItinerarySection } from "./detail/sections/TripItinerarySection";
import { MissionMeetingsSection } from "./detail/sections/MissionMeetingsSection";
import { MissionAssignmentsSection } from "./detail/sections/MissionAssignmentsSection";
import { DetailDialogsBlock } from "./detail/sections/DetailDialogsBlock";


export function MissionDetailDialog({
  mission,
  users,
  meetings,
  assignments,
  onClose,
  onChanged,
  onOpenMeeting,
}: {
  mission: Mission;
  users: ServerUser[];
  meetings: Meeting[];
  assignments: Assignment[];
  onClose: () => void;
  onChanged: () => void;
  onOpenMeeting?: (id: string) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const [linkOpen, setLinkOpen] = useState(false);
  const [meetingOpen, setMeetingOpen] = useState(false);
  const [pickContact, setPickContact] = useState<"from" | "to" | null>(null);

  const todayKey = dateToKey(new Date());
  const totalDays = diffDaysKeys(mission.endDateKey, mission.startDateKey) + 1;
  const dayKeys = useMemo(() => {
    const list: string[] = [];
    for (let i = 0; i < totalDays; i += 1) list.push(addDaysKey(mission.startDateKey, i));
    return list;
  }, [mission.startDateKey, totalDays]);

  const stops = useMemo(
    () => [...(mission.stops ?? [])].sort((a, b) => a.dateKey.localeCompare(b.dateKey) || a.startMin - b.startMin),
    [mission.stops],
  );
  const byDay = dayKeys.map((dk) => ({ dateKey: dk, items: stops.filter((s) => s.dateKey === dk) }));

  const missionMeetings = useMemo(
    () =>
      meetings
        .filter((m) => m.missionId === mission.id && m.status !== "cancelled")
        .sort((a, b) => a.dateKey.localeCompare(b.dateKey) || a.start - b.start),
    [meetings, mission.id],
  );
  const missionAssignments = useMemo(
    () => assignments.filter((a) => a.missionId === mission.id),
    [assignments, mission.id],
  );
  const unlinked = useMemo(() => assignments.filter((a) => !a.missionId), [assignments]);

  const contactFrom = mission.contactFrom ?? 18 * 60;
  const contactTo = mission.contactTo ?? 21 * 60;

  const setContact = async (min: number) => {
    setBusy(true);
    try {
      if (pickContact === "from") await updateMission(mission.id, { contactFrom: min });
      else await updateMission(mission.id, { contactTo: min });
      toast.success("پنجرهٔ دسترس‌پذیری به‌روزرسانی شد");
      onChanged();
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setBusy(false);
      setPickContact(null);
    }
  };

  const delStop = async (stop: TripStop) => {
    try {
      await removeTripStop(mission.id, stop.id);
      toast.info("آیتم از برنامهٔ سفر حذف شد");
      onChanged();
    } catch (error) {
      toast.error(errorMessage(error));
    }
  };

  const unlink = async (a: Assignment) => {
    try {
      await linkAssignmentMission(a.id, null);
      toast.success("پیوند تکلیف باز شد");
      onChanged();
    } catch (error) {
      toast.error(errorMessage(error));
    }
  };

  const isOngoing = !mission.closed && mission.startDateKey <= todayKey;
  const dayNo = diffDaysKeys(todayKey, mission.startDateKey) + 1;
  const statusKey = mission.closed ? "closed" : mission.endDateKey < todayKey ? "past" : mission.startDateKey <= todayKey ? "ongoing" : "upcoming";

  return (
    <AdminDialog open wide onClose={onClose} title={mission.title} subtitle={`${mission.destination} — ماموریت`}>
      <MissionIdentitySection
        mission={mission}
        statusKey={statusKey}
        isOngoing={isOngoing}
        dayNo={dayNo}
        totalDays={totalDays}
        setMeetingOpen={setMeetingOpen}
      />

      <ContactWindowSection
        contactFrom={contactFrom}
        contactTo={contactTo}
        busy={busy}
        setPickContact={setPickContact}
      />

      <TripItinerarySection
        stops={stops}
        byDay={byDay}
        delStop={delStop}
        setAddOpen={setAddOpen}
      />

      <MissionMeetingsSection
        missionMeetings={missionMeetings}
        onOpenMeeting={onOpenMeeting}
      />

      <MissionAssignmentsSection
        missionAssignments={missionAssignments}
        unlink={unlink}
        setLinkOpen={setLinkOpen}
      />

      <DetailDialogsBlock
        mission={mission}
        users={users}
        dayKeys={dayKeys}
        unlinked={unlinked}
        contactFrom={contactFrom}
        contactTo={contactTo}
        addOpen={addOpen}
        setAddOpen={setAddOpen}
        linkOpen={linkOpen}
        setLinkOpen={setLinkOpen}
        meetingOpen={meetingOpen}
        setMeetingOpen={setMeetingOpen}
        pickContact={pickContact}
        setPickContact={setPickContact}
        setContact={setContact}
        onChanged={onChanged}
      />
    </AdminDialog>
  );
}
