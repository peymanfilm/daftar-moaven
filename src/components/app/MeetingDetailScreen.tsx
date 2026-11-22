"use client";

// صفحه ۴: شناسنامه و اتاق وضعیت رویداد (Meeting Detail & Action)

import { useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { errorMessage } from "@/lib/api";
import { sendCancelSms } from "@/lib/endpoints";
import { useApp, isAdminRole } from "@/lib/store";
import { useMe } from "@/hooks/use-people";
import { usePersonLookup } from "@/hooks/use-people";
import type { ParticipantStatus, ParticipantRole } from "@/lib/types";
import { buildCancelMessage } from "@/lib/sms-templates";
import { dateToKey, meetingStartMs } from "@/lib/jalali";
import { toFa } from "@/lib/format";
import { useNow } from "@/hooks/use-now";
import { MeetingDetailHeader } from "./MeetingDetailHeader";
import { MeetingDetailInfoCard } from "./MeetingDetailInfoCard";
import { MeetingDetailLifecycle } from "./MeetingDetailLifecycle";
import { MeetingDetailAttendance } from "./MeetingDetailAttendance";
import { MeetingDetailOutcome } from "./MeetingDetailOutcome";
import { MeetingDetailQuickActions } from "./MeetingDetailQuickActions";
import { MeetingDetailParticipants } from "./MeetingDetailParticipants";
import { MeetingDetailNote } from "./MeetingDetailNote";
import { MeetingDetailActionBar } from "./MeetingDetailActionBar";
import { MeetingDetailDialogs } from "./MeetingDetailDialogs";

export function MeetingDetailScreen({
  meetingId,
  onDone,
  onEdit,
  onDuplicate,
}: {
  meetingId: string;
  onDone: () => void;
  onEdit: (id: string) => void;
  /** ثبت دوبارهٔ این رویداد — فرم ثبت با دادهٔ قابل استفادهٔ مجدد پیش‌پر می‌شود */
  onDuplicate: (id: string) => void;
}) {
  const meeting = useApp((s) => s.meetings.find((m) => m.id === meetingId));
  const setNote = useApp((s) => s.setNote);
  const cancelMeeting = useApp((s) => s.cancelMeeting);
  const restoreMeeting = useApp((s) => s.restoreMeeting);
  const markMeetingDone = useApp((s) => s.markMeetingDone);
  const respondToMeeting = useApp((s) => s.respondToMeeting);
  const deleteMeeting = useApp((s) => s.deleteMeeting);
  const personById = usePersonLookup();
  // مجوز مدیریت رویداد: دفتر (رئیس/مسئول دفتر) یا سازندهٔ همان رویداد.
  // گرداننده/شرکت‌کننده بودن به‌تنهایی مجوز ویرایش یا لغو نیست.
  // اقدام‌های رکوردی از سرور (allowed_actions) — دفتر یا سازنده + مجوز meetings.update
  const me = useMe();
  const canManage = !!meeting?.actions?.canUpdate;
  // یادداشت محرمانه مخصوص دفتر است — آینهٔ قاعدهٔ MEETING_NOTE_ROLES سرور (تصمیم مجوز نیست)
  const isOffice = isAdminRole(me);

  const now = useNow();
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [cancelReason, setCancelReason] = useState("");
  const [cancelNotify, setCancelNotify] = useState(false);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [remindersOpen, setRemindersOpen] = useState(false);
  const [confirmPurge, setConfirmPurge] = useState(false);
  const [purgeText, setPurgeText] = useState("");
  const [saveTplOpen, setSaveTplOpen] = useState(false);
  const [templateName, setTemplateName] = useState("");
  const [savingTpl, setSavingTpl] = useState(false);
  const noteRef = useRef<HTMLTextAreaElement>(null);

  // نمایش تدریجی برای محتوای طولانی — دستور جلسه و فهرست اعضا
  const [agendaOpen, setAgendaOpen] = useState(false);
  const [showAllByGroup, setShowAllByGroup] = useState<Record<string, boolean>>({});
  const [guestsOpen, setGuestsOpen] = useState(false);

  // پیش‌نمایش پیامک لغو — همان قالبی که سرور ارسال می‌کند
  const cancelSmsPreview = useMemo(
    () =>
      meeting
        ? buildCancelMessage(
            {
              title: meeting.title,
              dateKey: meeting.dateKey,
              start: meeting.start,
              location: meeting.location,
              locationAddress: meeting.locationAddress,
            },
            { reason: cancelReason, includeReason: true },
          )
        : "",
    [meeting, cancelReason],
  );

  // بازکردن برگهٔ لغو — ریست فیلدها
  const openCancel = () => {
    setCancelReason("");
    setCancelNotify(false);
    setPurgeText("");
    setConfirmCancel(true);
  };

  const submitCancel = async () => {
    if (!meeting) return;
    try {
      await cancelMeeting(meeting.id, cancelReason.trim() || undefined);
      toast.success("رویداد لغو شد", { description: "رکورد با وضعیت لغوشده حفظ شد" });
      if (cancelNotify) {
        try {
          const res = await sendCancelSms(meeting.id, { includeReason: true });
          toast.success(`اطلاع‌رسانی لغو: ${toFa(res.sentCount)} موفق، ${toFa(res.failedCount)} ناموفق`);
        } catch (error) {
          toast.error(`اطلاع‌رسانی پیامکی: ${errorMessage(error)}`);
        }
      }
      setConfirmCancel(false);
      onDone();
    } catch (error) {
      toast.error(errorMessage(error));
    }
  };

  // وضعیت چرخهٔ عمر رویداد — مبنای بنرها، اکشن‌ها و کارت‌های شرطی
  const lifeStatus = meeting?.status ?? "scheduled";
  const isDone = lifeStatus === "done";
  const isCancelled = lifeStatus === "cancelled";

  const groups = useMemo(() => {
    const g: Record<ParticipantStatus, { personId: string; status: ParticipantStatus; role?: ParticipantRole }[]> = {
      accepted: [],
      pending: [],
      declined: [],
    };
    for (const p of meeting?.participants ?? []) g[p.status].push(p);
    return g;
  }, [meeting]);

  if (!meeting) return null;

  // ⚠️ مبنای شمارش معکوس: تاریخِ خودِ رویداد (dateKey) + ساعت شروع — نه امروز!
  // (باگ قبلی: startTs از تاریخ امروز ساخته می‌شد و برای رویدادهای روزهای دیگر
  // مثلاً رویداد فردا را «در جریان» یا منفی نشان می‌داد)
  const startTsMs = meetingStartMs(meeting.dateKey, meeting.start);
  const isTodayMeeting = meeting.dateKey === dateToKey(new Date(now));

  const remaining = startTsMs - now;
  const started = remaining <= 0;
  const ended = remaining + (meeting.end - meeting.start) * 60000 <= 0;

  // وضعیت شرکت‌کنندگی کاربر جاری — مبنای نوار تایید حضور
  const myParticipation = meeting.participants.find((p) => p.personId === me?.id);

  return (
    <div className="slide-in flex h-full flex-col bg-cbg">
      {/* هدر */}
      <MeetingDetailHeader
        canManage={canManage}
        lifeStatus={lifeStatus}
        meeting={meeting}
        openCancel={openCancel}
        onEdit={onEdit}
        onDone={onDone}
      />

      <div className="slim-scroll flex-1 space-y-3 overflow-y-auto px-4 pb-8 pt-3">
        {/* شناسنامه رویداد — سلسله‌مراتب: عنوان + وضعیت → زمان → مکان → شرح */}
        <MeetingDetailInfoCard
          meeting={meeting}
          lifeStatus={lifeStatus}
          agendaOpen={agendaOpen}
          setAgendaOpen={setAgendaOpen}
        />

        <MeetingDetailLifecycle
          isDone={isDone}
          isCancelled={isCancelled}
          lifeStatus={lifeStatus}
          canManage={canManage}
          meeting={meeting}
          restoreMeeting={restoreMeeting}
          started={started}
          ended={ended}
          isTodayMeeting={isTodayMeeting}
          remaining={remaining}
        />

        <MeetingDetailAttendance
          myParticipation={myParticipation}
          ended={ended}
          lifeStatus={lifeStatus}
          meeting={meeting}
          me={me}
          respondToMeeting={respondToMeeting}
        />

        <MeetingDetailOutcome
          canManage={canManage}
          lifeStatus={lifeStatus}
          started={started}
          meeting={meeting}
          markMeetingDone={markMeetingDone}
          setConfirmCancel={setConfirmCancel}
        />

        <MeetingDetailQuickActions
          lifeStatus={lifeStatus}
          meeting={meeting}
          onDuplicate={onDuplicate}
          setTemplateName={setTemplateName}
          setSaveTplOpen={setSaveTplOpen}
        />

        <MeetingDetailParticipants
          meeting={meeting}
          groups={groups}
          showAllByGroup={showAllByGroup}
          setShowAllByGroup={setShowAllByGroup}
          guestsOpen={guestsOpen}
          setGuestsOpen={setGuestsOpen}
          personById={personById}
        />

        <MeetingDetailNote
          isOffice={isOffice}
          meeting={meeting}
          noteRef={noteRef}
          setNote={setNote}
        />

      </div>

      <MeetingDetailActionBar
        canManage={canManage}
        lifeStatus={lifeStatus}
        isOffice={isOffice}
        noteRef={noteRef}
        setInviteOpen={setInviteOpen}
        setRemindersOpen={setRemindersOpen}
        setConfirmPurge={setConfirmPurge}
      />

      <MeetingDetailDialogs
        meeting={meeting}
        confirmCancel={confirmCancel}
        setConfirmCancel={setConfirmCancel}
        cancelReason={cancelReason}
        setCancelReason={setCancelReason}
        cancelNotify={cancelNotify}
        setCancelNotify={setCancelNotify}
        cancelSmsPreview={cancelSmsPreview}
        submitCancel={submitCancel}
        confirmPurge={confirmPurge}
        setConfirmPurge={setConfirmPurge}
        purgeText={purgeText}
        setPurgeText={setPurgeText}
        onDone={onDone}
        deleteMeeting={deleteMeeting}
        saveTplOpen={saveTplOpen}
        setSaveTplOpen={setSaveTplOpen}
        templateName={templateName}
        setTemplateName={setTemplateName}
        savingTpl={savingTpl}
        setSavingTpl={setSavingTpl}
        inviteOpen={inviteOpen}
        setInviteOpen={setInviteOpen}
        remindersOpen={remindersOpen}
        setRemindersOpen={setRemindersOpen}
      />
    </div>
  );
}
