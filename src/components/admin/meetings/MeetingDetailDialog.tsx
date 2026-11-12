"use client";

// دیالوگ جزئیات رویداد — «شناسنامه و اتاق وضعیت» رویداد در وب:
// نوع، زمان، شرح/دستور جلسه، مکان تفصیلی، واحدها، شرکت‌کنندگان با نقش،
// مهمانان بیرونی، پذیرایی، یادداشت محرمانه، شمارش معکوس زنده،
// دعوت پیامکی، یادآوری پیامکی، وضعیت پیامک‌ها، لغو با علت و حذف دائمی.

import { useEffect, useMemo, useState } from "react";
import {
  AlarmClock,
  CalendarDays,
  CheckCircle2,
  Clock,
  Clock3,
  Coffee,
  Copy,
  Lock,
  MapPin,
  MessageSquareText,
  Network,
  Pencil,
  RotateCcw,
  ScrollText,
  Send,
  Timer,
  Trash2,
  Users,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { cancelMeeting, fetchMeetingSms, markMeetingDone, restoreMeeting } from "@/lib/admin-api";
import { errorMessage } from "@/lib/api";
import {
  meetingBadgeLabel,
  MEETING_STATUS_META,
  type Meeting,
  type MeetingStatus,
  type ParticipantRole,
  type ParticipantStatus,
} from "@/lib/types";
import { MEAL_TYPE_LABEL, PARTICIPANT_ROLE_LABEL, SMS_KIND_LABEL, SMS_STATUS_LABEL, toFa } from "@/lib/sms-templates";
import type { ServerUser } from "@/lib/endpoints";
import { meetingTone } from "@/lib/constants";
import { dateToKey, fmtJFull, meetingStartMs, startReached } from "@/lib/jalali";
import { fmtCountdownLong, fmtDuration, fmtTime } from "@/lib/format";
import { Avatar } from "@/components/app/Avatar";
import { useNow } from "@/hooks/use-now";
import { AdminButton, AdminDialog, Badge } from "../ui";
import { CancelMeetingDialog } from "./CancelMeetingDialog";
import { PurgeMeetingDialog } from "./PurgeMeetingDialog";
import { InviteSmsDialog } from "./InviteSmsDialog";
import { RemindersDialog } from "./RemindersDialog";
import type { SmsMessage, SmsReminder } from "@/lib/types";

const STATUS_META: Record<ParticipantStatus, { label: string; color: string; icon: React.ElementType }> = {
  accepted: { label: "حاضر", color: "var(--success)", icon: CheckCircle2 },
  pending: { label: "منتظر پاسخ", color: "var(--warn)", icon: Clock3 },
  declined: { label: "عذرخواهی کرده", color: "var(--danger)", icon: XCircle },
};

const SMS_STATUS_CLS: Record<string, string> = {
  queued: "bg-ccard2 text-cmuted",
  submitted: "bg-cprimary-soft text-cprimary",
  sent: "bg-csuccess/10 text-csuccess",
  delivered: "bg-csuccess/15 text-csuccess",
  failed: "bg-cdanger/10 text-cdanger",
  cancelled: "bg-ccard2 text-cmuted",
};

const REMINDER_STATUS_CLS: Record<string, string> = {
  pending: "bg-cwarn/10 text-cwarn",
  sent: "bg-csuccess/10 text-csuccess",
  failed: "bg-cdanger/10 text-cdanger",
  cancelled: "bg-ccard2 text-cmuted",
};
const REMINDER_STATUS_LABEL: Record<string, string> = {
  pending: "در انتظار ارسال",
  sent: "ارسال شد",
  failed: "ناموفق",
  cancelled: "لغوشده",
};
const REMINDER_KIND_LABEL: Record<string, string> = {
  hours_24: "۲۴ ساعت قبل",
  night_before: "شب قبل",
  custom_minutes: "دلخواه",
};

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
      <section className="rounded-2xl border border-cborder bg-ccard2 p-4">
        <div className="flex items-start gap-3">
          <span
            className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl"
            style={{ background: tone.soft, color: tone.color }}
          >
            <CalendarDays size={22} />
          </span>
          <div className="min-w-0 flex-1">
            <h2 className="text-[17px] font-extrabold leading-6">{meeting.title}</h2>
            <p className="num mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13.5px] font-bold text-cmuted">
              <span className="flex items-center gap-1">
                <CalendarDays size={13} /> {fmtJFull(meeting.dateKey)}
              </span>
              <span className="flex items-center gap-1">
                <Clock size={13} /> {fmtTime(meeting.start)} تا {fmtTime(meeting.end)}
              </span>
              <span className="flex items-center gap-1">
                <Timer size={13} /> {fmtDuration(meeting.end - meeting.start)}
              </span>
            </p>
          </div>
          <div className="flex shrink-0 flex-col items-end gap-1.5">
            <StatusBadge status={st} reason={meeting.cancelReason} />
            {isToday && st === "scheduled" && <Badge tone="primary">امروز</Badge>}
          </div>
        </div>

        {/* شرح / دستور جلسه */}
        {meeting.agenda && (
          <p className="mt-3 flex items-start gap-1.5 rounded-xl border border-cborder bg-ccard px-3 py-2.5 text-[13px] font-semibold leading-5 text-csoft">
            <ScrollText size={14} className="mt-0.5 shrink-0 text-cmuted" aria-hidden />
            <span>
              <span className="font-extrabold text-ctext">دستور جلسه: </span>
              {meeting.agenda}
            </span>
          </p>
        )}

        <div className="mt-3 grid gap-2 text-[13.5px] font-semibold text-csoft sm:grid-cols-2">
          <p className="flex items-start gap-1.5">
            <MapPin size={13} className="mt-0.5 shrink-0 text-cmuted" />
            <span>
              {meeting.location || "—"}
              {meeting.locationAddress && (
                <span className="block text-[12px] text-cmuted">آدرس: {meeting.locationAddress}</span>
              )}
              {meeting.locationNotes && (
                <span className="block text-[12px] text-cmuted">{meeting.locationNotes}</span>
              )}
            </span>
          </p>
          {meeting.missionId && (
            <p className="flex items-center gap-1.5 sm:col-span-2">
              <MapPin size={13} className="shrink-0 text-cmuted" />
              پیوند ماموریت: {meeting.missionId}
            </p>
          )}
        </div>

        {/* واحدهای سازمانی */}
        {(meeting.organizerUnitName || meeting.hostUnitName || relatedNames.length > 0) && (
          <div className="mt-3 flex flex-wrap items-center gap-1.5">
            <Network size={13} className="text-cmuted" aria-hidden />
            {meeting.organizerUnitName && (
              <span className="rounded-full border border-cborder bg-ccard px-2.5 py-1 text-[11.5px] font-bold text-csoft">
                برگزارکننده: {meeting.organizerUnitName}
              </span>
            )}
            {meeting.hostUnitName && (
              <span className="rounded-full border border-cborder bg-ccard px-2.5 py-1 text-[11.5px] font-bold text-csoft">
                میزبان: {meeting.hostUnitName}
              </span>
            )}
            {relatedNames.map((n) => (
              <span key={n} className="rounded-full border border-cprimary/40 bg-cprimary-soft px-2.5 py-1 text-[11.5px] font-bold text-cprimary">
                {n}
              </span>
            ))}
            {isJoint && <Badge tone="primary">جلسهٔ مشترک</Badge>}
          </div>
        )}

        {/* پذیرایی */}
        {meeting.mealEnabled && (
          <p className="mt-3 flex items-center gap-1.5 rounded-xl border border-cwarn/40 bg-cwarn/10 px-3 py-2.5 text-[13px] font-semibold text-cwarn">
            <Coffee size={14} className="shrink-0" aria-hidden />
            همراه با وعدهٔ غذایی: <span className="font-extrabold">{MEAL_TYPE_LABEL[meeting.mealType ?? "other"]}</span>
            {meeting.mealNotes ? ` — ${meeting.mealNotes}` : ""}
          </p>
        )}

        {cancelled && meeting.cancelReason && (
          <p className="mt-2.5 rounded-xl border border-cdanger/40 bg-cdanger/10 px-3 py-2.5 text-[13px] font-semibold leading-5 text-cdanger">
            علت لغو: {meeting.cancelReason}
          </p>
        )}
        {st === "done" && (
          <p className="mt-2.5 flex items-center gap-1.5 rounded-xl border border-csuccess/40 bg-csuccess/10 px-3 py-2.5 text-[13px] font-semibold leading-5 text-csuccess">
            <CheckCircle2 size={15} className="shrink-0" />
            این رویداد برگزار و تمام شده است — در آمار «انجام شد» شمرده می‌شود.
          </p>
        )}

        {/* شمارش معکوس زنده — هماهنگ با موبایل (مبنای تاریخ واقعی رویداد) */}
        {st === "scheduled" && (
          <div
            className="mt-3 flex items-center justify-between gap-3 rounded-2xl border px-4 py-3"
            style={{
              borderColor:
                started && !ended
                  ? "color-mix(in srgb, var(--success) 40%, transparent)"
                  : "color-mix(in srgb, var(--primary) 40%, transparent)",
              background:
                started && !ended
                  ? "color-mix(in srgb, var(--success) 8%, var(--card))"
                  : "color-mix(in srgb, var(--primary) 8%, var(--card))",
            }}
            role="status"
          >
            <div className="min-w-0">
              <p className="flex items-center gap-1.5 text-[13.5px] font-bold text-csoft">
                {started && !ended && (
                  <span
                    className="pulse-dot h-2 w-2 shrink-0 rounded-full"
                    style={{ background: "var(--success)" }}
                    aria-hidden
                  />
                )}
                {ended
                  ? "این رویداد زمانش گذشته است"
                  : started
                    ? "رویداد در حال برگزاری است"
                    : "زمان مانده تا شروع رویداد"}
              </p>
              <p className="mt-0.5 text-[12px] font-semibold text-cmuted">
                {ended
                  ? "برای ثبت نتیجه از دکمهٔ «انجام شد» استفاده کنید."
                  : started
                    ? "حضار در محل رویداد در حال جمع شدن هستند."
                    : "شمارشگر به‌صورت زنده به‌روزرسانی می‌شود."}
              </p>
            </div>
            <span
              className="num shrink-0 text-[24px] font-extrabold leading-none"
              style={{ color: started && !ended ? "var(--success)" : "var(--primary)" }}
            >
              {ended ? "۰۰:۰۰:۰۰" : started ? "در جریان" : fmtCountdownLong(remaining)}
            </span>
          </div>
        )}
      </section>

      {meeting.type.endsWith("_teaching") && (
        <section className="mt-3 rounded-2xl border border-cborder bg-ccard2 p-4">
          <h3 className="mb-2 text-[14.5px] font-extrabold">اطلاعات تدریس</h3>
          <div className="grid grid-cols-2 gap-2 text-[13.5px] font-semibold text-csoft sm:grid-cols-4">
            <p>ترم: <span className="num">{meeting.term || "—"}</span></p>
            <p>درس: {meeting.courseName || "—"}</p>
            <p>کلاس: {meeting.className || "—"}</p>
            <p>شماره جلسه: <span className="num">{meeting.sessionNumber ? toFa(meeting.sessionNumber) : "—"}</span></p>
          </div>
        </section>
      )}

      {/* شرکت‌کنندگان داخلی */}
      <section className="mt-3">
        <h3 className="mb-2 flex items-center gap-2 text-[14.5px] font-extrabold">
          <Users size={15} className="text-cmuted" />
          شرکت‌کنندگان
          <span className="num mr-auto text-[12.5px] font-bold text-cmuted">{toFa(meeting.participants.length)} نفر</span>
        </h3>
        {meeting.participants.length === 0 ? (
          <p className="rounded-xl border border-dashed border-cborder px-4 py-3 text-center text-[13px] font-bold text-cmuted">
            شرکت‌کننده‌ای ثبت نشده است
          </p>
        ) : (
          <div className="space-y-3">
            {(Object.keys(STATUS_META) as ParticipantStatus[]).map((k) => {
              const list = groups[k];
              if (list.length === 0) return null;
              const meta = STATUS_META[k];
              const Icon = meta.icon;
              return (
                <div key={k}>
                  <p className="mb-1.5 flex items-center gap-1.5 text-[13px] font-extrabold" style={{ color: meta.color }}>
                    <Icon size={13} />
                    {meta.label} ({toFa(list.length)})
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {list.map((p) => {
                      const u = byId[p.personId];
                      const isRequired = meeting.requiredParticipants?.includes(p.personId);
                      return (
                        <span
                          key={p.personId}
                          className="flex items-center gap-2 rounded-full border border-cborder bg-ccard px-2.5 py-1.5 text-[13px] font-bold"
                        >
                          <Avatar name={u?.name ?? p.personId} color={u?.color ?? "#5b7291"} src={u?.photo ?? undefined} size={20} />
                          {u?.name ?? p.personId}
                          {p.role && p.role !== "member" && (
                            <span className="rounded-full bg-cprimary-soft px-2 py-0.5 text-[10.5px] font-extrabold text-cprimary">
                              {PARTICIPANT_ROLE_LABEL[p.role]}
                            </span>
                          )}
                          {isRequired && <Badge tone="warn">اجباری</Badge>}
                        </span>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* مهمانان بیرونی */}
      {guests.length > 0 && (
        <section className="mt-3">
          <h3 className="mb-2 flex items-center gap-2 text-[14.5px] font-extrabold">
            <Users size={15} className="text-cmuted" />
            مهمانان بیرونی
            <span className="num mr-auto text-[12.5px] font-bold text-cmuted">{toFa(guests.length)} نفر</span>
          </h3>
          <div className="flex flex-wrap gap-2">
            {guests.map((g) => (
              <span key={g.id} className="flex flex-col items-start rounded-xl border border-cborder bg-ccard px-3 py-2 text-[12.5px] font-bold">
                <span className="flex items-center gap-1.5">
                  {g.name}
                  {g.role !== "member" && (
                    <span className="rounded-full bg-cprimary-soft px-2 py-0.5 text-[10.5px] font-extrabold text-cprimary">
                      {PARTICIPANT_ROLE_LABEL[g.role]}
                    </span>
                  )}
                </span>
                <span className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[11px] font-semibold text-cmuted">
                  {g.position && <span>{g.position}</span>}
                  {g.org && <span>{g.org}</span>}
                  {g.mobile && (
                    <span dir="ltr" className="num">
                      {g.mobile}
                    </span>
                  )}
                </span>
              </span>
            ))}
          </div>
        </section>
      )}

      {/* یادداشت محرمانه */}
      <section className="mt-3 rounded-2xl border border-cwarn/40 bg-cwarn/10 p-4">
        <h3 className="flex items-center gap-2 text-[14px] font-extrabold text-cwarn">
          <Lock size={15} />
          یادداشت اختصاصی و محرمانهٔ مسئول دفتر
        </h3>
        <p className="mt-2 text-[13.5px] leading-6 text-csoft">{meeting.note || "—"}</p>
      </section>

      {/* پیامک و یادآوری */}
      {(smsReminders.length > 0 || smsMessages.length > 0) && (
        <section className="mt-3 space-y-2 rounded-2xl border border-cborder bg-ccard2/50 p-4">
          <h3 className="flex items-center gap-2 text-[14px] font-extrabold">
            <MessageSquareText size={14} className="text-cmuted" />
            پیامک‌ها و یادآوری‌های پیامکی
          </h3>

          {smsReminders.length > 0 && (
            <div className="space-y-1">
              {smsReminders.map((r) => (
                <div key={r.id} className="flex items-center justify-between gap-2 text-[12.5px] font-bold text-csoft">
                  <span>
                    یادآوری {REMINDER_KIND_LABEL[r.kind] ?? r.kind}
                    {r.leadMinutes ? ` (${toFa(r.leadMinutes)} دقیقه قبل)` : ""}
                    {r.error ? ` — ${r.error}` : ""}
                  </span>
                  <span className={"rounded-full px-2 py-0.5 text-[11px] font-extrabold " + (REMINDER_STATUS_CLS[r.status] ?? "")}>
                    {REMINDER_STATUS_LABEL[r.status] ?? r.status}
                  </span>
                </div>
              ))}
            </div>
          )}

          {smsMessages.length > 0 && (
            <div className="space-y-1">
              {smsMessages.slice(0, 8).map((s) => (
                <div key={s.id} className="flex items-center justify-between gap-2 text-[12.5px] font-bold text-csoft">
                  <span className="min-w-0 truncate">
                    {SMS_KIND_LABEL[s.kind] ?? s.kind} — <span dir="ltr" className="num">{s.phone}</span>
                    {s.error ? <span className="text-cdanger"> — {s.error}</span> : null}
                  </span>
                  <span className={"shrink-0 rounded-full px-2 py-0.5 text-[11px] font-extrabold " + (SMS_STATUS_CLS[s.status] ?? "")}>
                    {SMS_STATUS_LABEL[s.status] ?? s.status}
                  </span>
                </div>
              ))}
              {smsMessages.length > 8 && (
                <p className="num text-[11.5px] font-bold text-cmuted">و {toFa(smsMessages.length - 8)} پیامک دیگر…</p>
              )}
            </div>
          )}
        </section>
      )}

      {/* عملیات */}
      <div className="mt-4 flex flex-wrap justify-end gap-2">
        {st === "scheduled" && (
          <>
            {startReached(meeting.dateKey, meeting.start, nowMs) ? (
              <AdminButton tone="success" onClick={() => void doMarkDone()} busy={busy} title="رویداد برگزار و تمام شده است">
                <CheckCircle2 size={14} />
                ثبت «انجام شد»
              </AdminButton>
            ) : null}
            <AdminButton onClick={() => onEdit(meeting)}>
              <Pencil size={14} />
              ویرایش
            </AdminButton>
            {onDuplicate && (
              <AdminButton onClick={() => onDuplicate(meeting)} title="ثبت رویداد مشابه با دادهٔ قابل استفادهٔ مجدد">
                <Copy size={14} />
                ثبت دوباره
              </AdminButton>
            )}
            <AdminButton onClick={() => setInviteOpen(true)} title="ارسال دعوت‌نامهٔ پیامکی به مدعوین">
              <Send size={14} />
              دعوت پیامکی
            </AdminButton>
            <AdminButton onClick={() => setRemindersOpen(true)} title="تنظیم یادآوری پیامکی زمان‌بندی‌شده">
              <AlarmClock size={14} />
              یادآوری پیامکی
            </AdminButton>
            <AdminButton tone="danger" onClick={() => setConfirmCancel(true)} title="این رویداد برگزار نشد">
              <XCircle size={14} />
              لغو
            </AdminButton>
          </>
        )}
        {st !== "scheduled" && (
          <AdminButton onClick={() => void doRestore()} busy={busy} title="بازگردانی به حالت تنظیم‌شده">
            <RotateCcw size={14} />
            بازگردانی به تنظیم‌شده
          </AdminButton>
        )}
        {/* حذف فیزیکی — همیشه در دسترس دفتر (سرور هم محدود می‌کند)؛ حتی برای لغوشده‌ها */}
        <AdminButton tone="danger" onClick={() => setConfirmPurge(true)} title="حذف دائمی از پایگاه داده">
          <Trash2 size={14} />
          حذف دائمی
        </AdminButton>
      </div>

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

/** بج وضعیت — مشترک با MeetingsTab (هماهنگی وب/موبایل الزامی است) */
function StatusBadge({ status, reason }: { status: MeetingStatus; reason?: string | null }) {
  const meta = MEETING_STATUS_META[status];
  const isDone = status === "done";
  const isCancelled = status === "cancelled";
  const cls = isDone
    ? "border border-csuccess/30 bg-csuccess/10 text-csuccess"
    : isCancelled
      ? "border border-cdanger/30 bg-cdanger/10 text-cdanger"
      : "border border-cborder bg-ccard2 text-csoft";
  const Icon = isDone ? CheckCircle2 : isCancelled ? XCircle : Clock3;
  return (
    <span
      title={isCancelled && reason ? `علت لغو: ${reason}` : meta.hint}
      className={"inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[12px] font-bold " + cls}
    >
      <Icon size={11.5} aria-hidden />
      {meta.label}
    </span>
  );
}
