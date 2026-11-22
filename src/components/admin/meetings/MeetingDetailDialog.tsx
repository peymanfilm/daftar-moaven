"use client";

// دیالوگ جزئیات رویداد — «شناسنامه و اتاق وضعیت» رویداد در وب:
// نوع، زمان، شرح/دستور جلسه، مکان تفصیلی، واحدها، شرکت‌کنندگان با نقش،
// مهمانان بیرونی، پذیرایی، یادداشت محرمانه، شمارش معکوس زنده،
// دعوت پیامکی، یادآوری پیامکی، وضعیت پیامک‌ها، لغو با علت و حذف دائمی.

import { useEffect, useMemo, useState } from "react";
import { Lock } from "lucide-react";
import { toast } from "sonner";
import { fetchMeetingSms, markMeetingDone, restoreMeeting } from "@/lib/admin-api";
import { errorMessage } from "@/lib/api";
import {
  meetingBadgeLabel,
  type Meeting,
  type MeetingStatus,
  type ParticipantRole,
  type ParticipantStatus,
  type SmsMessage,
  type SmsReminder,
} from "@/lib/types";
import type { ServerUser } from "@/lib/endpoints";
import { meetingTone } from "@/lib/constants";
import { dateToKey, meetingStartMs } from "@/lib/jalali";
import { useNow } from "@/hooks/use-now";
import { AdminDialog } from "../ui";
import { CancelMeetingDialog } from "./CancelMeetingDialog";
import { PurgeMeetingDialog } from "./PurgeMeetingDialog";
import { InviteSmsDialog } from "./InviteSmsDialog";
import { RemindersDialog } from "./RemindersDialog";
import { MeetingActionsBar } from "./MeetingActionsBar";
import { MeetingParticipantsSection } from "./MeetingParticipantsSection";
import { MeetingSmsSection } from "./MeetingSmsSection";
import { MeetingSummarySection } from "./MeetingSummarySection";

export function MeetingDetailDialog({
  meeting,
  users,
  onClose,
  onEdit,
  onDuplicate,
  onChanged,
}: {
  meeting: Meeting;
  users: ServerUser[];
  onClose: () => void;
  onEdit: (m: Meeting) => void;
  /** ثبت دوباره از روی این رویداد — فرم با دادهٔ قابل استفادهٔ مجدد پیش‌پر می‌شود */
  onDuplicate?: (m: Meeting) => void;
  onChanged: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [confirmPurge, setConfirmPurge] = useState(false);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [remindersOpen, setRemindersOpen] = useState(false);
  const [smsMessages, setSmsMessages] = useState<SmsMessage[]>([]);
  const [smsReminders, setSmsReminders] = useState<SmsReminder[]>([]);
  // گیت زمانی: «ثبت «انجام شد»» فقط پس از فرا رسیدن وقت شروع رویداد
  // + شمارش معکوس زنده (هر ثانیه — هماهنگ با موبایل)
  const nowMs = useNow(1000);

  // ⚠️ مبنای شمارش: تایم‌استمپ واقعی رویداد (dateKey + ساعت شروع) — نه امروز
  const startTsMs = meetingStartMs(meeting.dateKey, meeting.start);
  const remaining = startTsMs - nowMs;
  const started = remaining <= 0;
  const ended = remaining + (meeting.end - meeting.start) * 60000 <= 0;

  // وضعیت پیامک‌ها و یادآوری‌ها — هنگام باز شدن جزئیات
  useEffect(() => {
    void (async () => {
      try {
        const res = await fetchMeetingSms(meeting.id);
        setSmsMessages(res.messages);
        setSmsReminders(res.reminders);
      } catch {
        /* وضعیت پیامک در دسترس نیست — بخش مخفی می‌ماند */
      }
    })();
  }, [meeting.id]);

  const byId = useMemo(() => {
    const map: Record<string, ServerUser> = {};
    for (const u of users) map[u.id] = u;
    return map;
  }, [users]);

  const groups = useMemo(() => {
    const g: Record<ParticipantStatus, { personId: string; status: ParticipantStatus; role?: ParticipantRole }[]> = {
      accepted: [],
      pending: [],
      declined: [],
    };
    for (const p of meeting.participants) g[p.status].push(p);
    return g;
  }, [meeting.participants]);

  const cancelled = meeting.status === "cancelled";
  const st: MeetingStatus = meeting.status ?? "scheduled";
  const tone = meetingTone(meeting.type);
  const isToday = meeting.dateKey === dateToKey(new Date());
  const guests = meeting.guests ?? [];
  const relatedNames = meeting.relatedUnitNames ?? [];
  const isJoint = relatedNames.length > 0 || (meeting.organizerUnitName && meeting.hostUnitName && meeting.organizerUnitName !== meeting.hostUnitName);

  const doRestore = async () => {
    setBusy(true);
    try {
      await restoreMeeting(meeting.id);
      toast.success("به حالت «تنظیم‌شده» بازگشت");
      onChanged();
      onClose();
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setBusy(false);
    }
  };

  const doMarkDone = async () => {
    setBusy(true);
    try {
      await markMeetingDone(meeting.id);
      toast.success("«انجام شد» ثبت شد", { description: "رویداد برگزار و تمام شده است" });
      onChanged();
      onClose();
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setBusy(false);
    }
  };

  return (
    <AdminDialog open wide onClose={onClose} title="جزئیات رویداد" subtitle={`${meetingBadgeLabel(meeting.type)} — ${meeting.title}`}>
      <MeetingSummarySection
        meeting={meeting}
        tone={tone}
        st={st}
        isToday={isToday}
        cancelled={cancelled}
        started={started}
        ended={ended}
        remaining={remaining}
        relatedNames={relatedNames}
        isJoint={isJoint}
      />

      <MeetingParticipantsSection meeting={meeting} groups={groups} byId={byId} guests={guests} />

      {/* یادداشت محرمانه */}
      <section className="mt-3 rounded-2xl border border-cwarn/40 bg-cwarn/10 p-4">
        <h3 className="flex items-center gap-2 text-[14px] font-extrabold text-cwarn">
          <Lock size={15} />
          یادداشت اختصاصی و محرمانهٔ مسئول دفتر
        </h3>
        <p className="mt-2 text-[13.5px] leading-6 text-csoft">{meeting.note || "—"}</p>
      </section>

      <MeetingSmsSection smsMessages={smsMessages} smsReminders={smsReminders} />

      <MeetingActionsBar
        meeting={meeting}
        st={st}
        busy={busy}
        nowMs={nowMs}
        onEdit={onEdit}
        onDuplicate={onDuplicate}
        doMarkDone={doMarkDone}
        doRestore={doRestore}
        setInviteOpen={setInviteOpen}
        setRemindersOpen={setRemindersOpen}
        setConfirmCancel={setConfirmCancel}
        setConfirmPurge={setConfirmPurge}
      />

      {confirmCancel && (
        <CancelMeetingDialog
          meeting={meeting}
          onClose={() => setConfirmCancel(false)}
          onDone={() => {
            setConfirmCancel(false);
            onChanged();
            onClose();
          }}
        />
      )}

      {confirmPurge && (
        <PurgeMeetingDialog
          meeting={meeting}
          onClose={() => setConfirmPurge(false)}
          onDone={() => {
            setConfirmPurge(false);
            onChanged();
            onClose();
          }}
        />
      )}

      {inviteOpen && (
        <InviteSmsDialog
          meeting={meeting}
          onClose={() => setInviteOpen(false)}
          onSent={() => {
            // وضعیت پیامک‌ها تازه شود
            void (async () => {
              try {
                const res = await fetchMeetingSms(meeting.id);
                setSmsMessages(res.messages);
                setSmsReminders(res.reminders);
              } catch {
                /* ignore */
              }
            })();
          }}
        />
      )}

      {remindersOpen && (
        <RemindersDialog
          meeting={meeting}
          onClose={() => setRemindersOpen(false)}
          onChanged={() => {
            void (async () => {
              try {
                const res = await fetchMeetingSms(meeting.id);
                setSmsMessages(res.messages);
                setSmsReminders(res.reminders);
              } catch {
                /* ignore */
              }
            })();
          }}
        />
      )}
    </AdminDialog>
  );
}
