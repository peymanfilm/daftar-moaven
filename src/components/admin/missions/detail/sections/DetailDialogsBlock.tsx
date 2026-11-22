"use client";

// بلوک زیردیالوگ‌های جزئیات ماموریت — از MissionDetailDialog جدا شده (بخش دیالوگ‌ها)
import type { Dispatch, SetStateAction } from "react";
import { toast } from "sonner";
import { addTripStop, linkAssignmentMission, type ServerUser } from "@/lib/endpoints";
import { errorMessage } from "@/lib/api";
import { type Assignment, type Mission } from "@/lib/types";
import { AddStopDialog, ContactTimeDialog, LinkAssignmentDialog, MissionMeetingDialog } from "../dialogs";

export function DetailDialogsBlock({
  mission,
  users,
  dayKeys,
  unlinked,
  contactFrom,
  contactTo,
  addOpen,
  setAddOpen,
  linkOpen,
  setLinkOpen,
  meetingOpen,
  setMeetingOpen,
  pickContact,
  setPickContact,
  setContact,
  onChanged,
}: {
  mission: Mission;
  users: ServerUser[];
  dayKeys: string[];
  unlinked: Assignment[];
  contactFrom: number;
  contactTo: number;
  addOpen: boolean;
  setAddOpen: Dispatch<SetStateAction<boolean>>;
  linkOpen: boolean;
  setLinkOpen: Dispatch<SetStateAction<boolean>>;
  meetingOpen: boolean;
  setMeetingOpen: Dispatch<SetStateAction<boolean>>;
  pickContact: "from" | "to" | null;
  setPickContact: Dispatch<SetStateAction<"from" | "to" | null>>;
  setContact: (min: number) => Promise<void>;
  onChanged: () => void;
}) {
  return (
    <>
      {addOpen && (
        <AddStopDialog
          dayKeys={dayKeys}
          onClose={() => setAddOpen(false)}
          onSave={async (stop) => {
            try {
              await addTripStop(mission.id, stop);
              toast.success("به برنامهٔ سفر افزوده شد");
              setAddOpen(false);
              onChanged();
            } catch (error) {
              toast.error(errorMessage(error));
            }
          }}
        />
      )}

      {linkOpen && (
        <LinkAssignmentDialog
          candidates={unlinked}
          onClose={() => setLinkOpen(false)}
          onPick={async (a) => {
            try {
              await linkAssignmentMission(a.id, mission.id);
              toast.success("تکلیف به ماموریت پیوند خورد");
              setLinkOpen(false);
              onChanged();
            } catch (error) {
              toast.error(errorMessage(error));
            }
          }}
        />
      )}

      {meetingOpen && (
        <MissionMeetingDialog
          mission={mission}
          users={users}
          dayKeys={dayKeys}
          onClose={() => setMeetingOpen(false)}
          onDone={() => {
            setMeetingOpen(false);
            onChanged();
          }}
        />
      )}

      {pickContact && (
        <ContactTimeDialog
          value={pickContact === "from" ? contactFrom : contactTo}
          title={pickContact === "from" ? "ساعت شروع دسترس‌پذیری" : "ساعت پایان دسترس‌پذیری"}
          onClose={() => setPickContact(null)}
          onSave={(min) => void setContact(min)}
        />
      )}
    </>
  );
}
