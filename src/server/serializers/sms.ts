import type { SmsMessage, SmsReminder } from "@prisma/client";

export function serializeSmsMessage(s: SmsMessage) {
  return {
    id: s.id,
    meetingId: s.meetingId,
    meetingTitle: s.meetingTitle,
    phone: s.phone,
    message: s.message,
    kind: s.kind,
    status: s.status,
    error: s.error,
    scheduledFor: s.scheduledFor ? s.scheduledFor.getTime() : null,
    sentAt: s.sentAt ? s.sentAt.getTime() : null,
    deliveredAt: s.deliveredAt ? s.deliveredAt.getTime() : null,
    createdAt: s.createdAt.getTime(),
  };
}

export function serializeSmsReminder(r: SmsReminder) {
  return {
    id: r.id,
    meetingId: r.meetingId,
    kind: r.kind,
    nightHour: r.nightHour,
    leadMinutes: r.leadMinutes,
    /** timestamp دقیق ارسال (ms) */
    sendAt: r.sendAt.getTime(),
    status: r.status,
    error: r.error,
  };
}
