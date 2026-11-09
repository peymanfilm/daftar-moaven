"use client";

// صفحه ۴: شناسنامه و اتاق وضعیت رویداد (Meeting Detail & Action)

import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlarmClock,
  CalendarDays,
  ChevronRight,
  Clock,
  Timer,
  MapPin,
  Lock,
  CheckCircle2,
  Clock3,
  XCircle,
  ShieldCheck,
  MessageSquareText,
  StickyNote,
  Trash2,
  Pencil,
  RotateCcw,
  Coffee,
  Network,
  ScrollText,
  Send,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import { errorMessage } from "@/lib/api";
import { useApp, isAdminRole } from "@/lib/store";
import { useMe } from "@/hooks/use-people";
import { usePersonLookup } from "@/hooks/use-people";
import type { ParticipantStatus, ParticipantRole } from "@/lib/types";
import { MEETING_STATUS_META } from "@/lib/types";
import { MEAL_TYPE_LABEL, PARTICIPANT_ROLE_LABEL, buildCancelMessage } from "@/lib/sms-templates";
import { sendCancelSms } from "@/lib/endpoints";
import { dateToKey, fmtJFull, meetingStartMs } from "@/lib/jalali";
import { fmtTime, fmtDuration, fmtCountdownLong, toFa } from "@/lib/format";
import { Avatar } from "./Avatar";
import { useNow } from "@/hooks/use-now";
import { InviteSmsSheet } from "./meeting-sms/InviteSmsSheet";
import { RemindersSheet } from "./meeting-sms/RemindersSheet";

const STATUS_META: Record<ParticipantStatus, { label: string; color: string; icon: React.ElementType; bg: string }> = {
  accepted: { label: "حاضر", color: "var(--success)", icon: CheckCircle2, bg: "color-mix(in srgb, var(--success) 10%, transparent)" },
  pending: { label: "منتظر پاسخ", color: "var(--warn)", icon: Clock3, bg: "color-mix(in srgb, var(--warn) 10%, transparent)" },
  declined: { label: "عذرخواهی کرده", color: "var(--danger)", icon: XCircle, bg: "color-mix(in srgb, var(--danger) 10%, transparent)" },
};

export function MeetingDetailScreen({ meetingId, onDone, onEdit }: { meetingId: string; onDone: () => void; onEdit: (id: string) => void }) {
  const meeting = useApp((s) => s.meetings.find((m) => m.id === meetingId));
  const setNote = useApp((s) => s.setNote);
  const cancelMeeting = useApp((s) => s.cancelMeeting);
  const restoreMeeting = useApp((s) => s.restoreMeeting);
  const markMeetingDone = useApp((s) => s.markMeetingDone);
  const respondToMeeting = useApp((s) => s.respondToMeeting);
  const deleteMeeting = useApp((s) => s.deleteMeeting);
  const settings = useApp((s) => s.settings);
  const personById = usePersonLookup();
  // مجوز مدیریت رویداد: دفتر (رئیس/مسئول دفتر) یا سازندهٔ همان رویداد.
  // گرداننده/شرکت‌کننده بودن به‌تنهایی مجوز ویرایش یا لغو نیست.
  const me = useMe();
  const canManage = isAdminRole(me) || (!!me && meeting?.createdById === me.id);
  // یادداشت محرمانه مخصوص دفتر است — سازندهٔ مدیرکل هم به آن دسترسی ندارد
  const isOffice = isAdminRole(me);

  const now = useNow();
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [cancelReason, setCancelReason] = useState("");
  const [cancelNotify, setCancelNotify] = useState(false);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [remindersOpen, setRemindersOpen] = useState(false);
  const [confirmPurge, setConfirmPurge] = useState(false);
  const [purgeText, setPurgeText] = useState("");
  const noteRef = useRef<HTMLTextAreaElement>(null);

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
      <header className="relative flex items-center justify-between border-b border-cborder px-4 py-3.5">
        <h1 className="text-[17px] font-extrabold">جزئیات رویداد</h1>
        <div className="flex items-center gap-2">
          {canManage && lifeStatus === "scheduled" && (
            <>
          <button
            onClick={openCancel}
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-cborder bg-ccard2 text-cmuted transition-colors hover:border-cdanger/50 hover:text-cdanger"
            aria-label="لغو رویداد با ثبت علت اختیاری"
          >
            <XCircle size={16} />
          </button>
          <button
            onClick={() => onEdit(meeting.id)}
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-cborder bg-ccard2 text-cmuted transition-colors hover:text-cprimary"
            aria-label="ویرایش رویداد"
          >
            <Pencil size={15} />
            </button>
            </>
          )}
          <button
            onClick={onDone}
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-cborder bg-ccard2 text-csoft transition-colors hover:text-cprimary"
            aria-label="بازگشت"
          >
            {/* RTL: بازگشت به سمت راست */}
            <ChevronRight size={18} />
          </button>
        </div>
      </header>

      <div className="slim-scroll flex-1 space-y-3 overflow-y-auto px-4 pb-8 pt-3">
        {/* شناسنامه رویداد */}
        <section className="glass-card relative overflow-hidden px-4 py-4">
          <div className="pointer-events-none absolute -left-8 -top-8 h-28 w-28 rounded-full bg-cprimary/10 blur-2xl" />
          <div className="flex items-start gap-3.5">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-cprimary text-white">
              <CalendarDays size={22} />
            </span>
            <div className="flex-1">
              <h2 className="text-[17px] font-extrabold leading-6">{meeting.title}</h2>
              <div className="mt-2 space-y-1.5 text-[13.5px] text-csoft">
                <Row icon={<CalendarDays size={13} className="text-cprimary" />} text={fmtJFull(meeting.dateKey)} />
                <Row icon={<Clock size={13} className="text-cprimary" />} text={<span className="num">{fmtTime(meeting.start)} تا {fmtTime(meeting.end)}</span>} />
                <Row icon={<Timer size={13} className="text-cprimary" />} text={<span className="num">{fmtDuration(meeting.end - meeting.start)}</span>} />
                <Row icon={<MapPin size={13} className="text-cprimary" />} text={meeting.location} />
                {meeting.locationAddress && (
                  <Row icon={<MapPin size={13} className="text-cmuted" />} text={<span className="text-[12px] text-cmuted">آدرس: {meeting.locationAddress}</span>} />
                )}
                {meeting.locationNotes && (
                  <Row icon={<MapPin size={13} className="text-cmuted" />} text={<span className="text-[12px] text-cmuted">{meeting.locationNotes}</span>} />
                )}
              </div>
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

          {/* واحدهای سازمانی */}
          {Boolean(meeting.organizerUnitName || meeting.hostUnitName || (meeting.relatedUnitNames && meeting.relatedUnitNames.length > 0)) && (
            <div className="mt-3 flex flex-wrap items-center gap-1.5">
              <Network size={13} className="text-cmuted" aria-hidden />
              {meeting.organizerUnitName && (
                <span className="rounded-full border border-cborder bg-ccard2 px-2.5 py-1 text-[11px] font-bold text-csoft">
                  برگزارکننده: {meeting.organizerUnitName}
                </span>
              )}
              {meeting.hostUnitName && (
                <span className="rounded-full border border-cborder bg-ccard2 px-2.5 py-1 text-[11px] font-bold text-csoft">
                  میزبان: {meeting.hostUnitName}
                </span>
              )}
              {(meeting.relatedUnitNames ?? []).map((n) => (
                <span key={n} className="rounded-full border border-cprimary/40 bg-cprimary-soft px-2.5 py-1 text-[11px] font-bold text-cprimary">
                  {n}
                </span>
              ))}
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
        </section>

        {/* بنر وضعیت چرخهٔ عمر — انجام شد / انجام نشد (هماهنگ با وب) */}
        {isDone && (
          <section
            className="glass-card flex items-center gap-3 border-csuccess/40 px-4 py-3.5"
            style={{ background: "color-mix(in srgb, var(--success) 10%, var(--card))" }}
            role="status"
          >
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-csuccess/15 text-csuccess">
              <CheckCircle2 size={20} />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-[15px] font-extrabold text-csuccess">این رویداد انجام شده است</p>
              <p className="mt-0.5 text-[12.5px] font-bold text-cmuted">برگزار و تمام شده — در آمار «انجام شد» شمرده می‌شود</p>
            </div>
            {canManage && (
              <button
                onClick={() => {
                  restoreMeeting(meeting.id);
                  toast.success("به حالت «تنظیم‌شده» بازگشت");
                }}
                className="flex h-10 shrink-0 items-center gap-1.5 rounded-xl border border-cborder bg-ccard2 px-3 text-[13px] font-extrabold text-csoft transition-colors active:scale-95"
                aria-label="بازگردانی به تنظیم‌شده"
              >
                <RotateCcw size={14} />
                بازگردانی
              </button>
            )}
          </section>
        )}
        {isCancelled && (
          <section
            className="glass-card border-cdanger/40 px-4 py-3.5"
            style={{ background: "color-mix(in srgb, var(--danger) 8%, var(--card))" }}
            role="status"
          >
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-cdanger/15 text-cdanger">
                <XCircle size={20} />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-[15px] font-extrabold text-cdanger">این رویداد انجام نشد</p>
                <p className="mt-0.5 text-[12.5px] font-bold text-cmuted">
                  {meeting.cancelReason ? `دلیل: ${meeting.cancelReason}` : MEETING_STATUS_META.cancelled.hint}
                </p>
              </div>
              {canManage && (
                <button
                  onClick={() => {
                    restoreMeeting(meeting.id);
                    toast.success("رویداد احیا شد");
                  }}
                  className="flex h-10 shrink-0 items-center gap-1.5 rounded-xl border border-cborder bg-ccard2 px-3 text-[13px] font-extrabold text-csoft transition-colors active:scale-95"
                  aria-label="احیای رویداد"
                >
                  <RotateCcw size={14} />
                  احیا
                </button>
              )}
            </div>
          </section>
        )}

        {/* شمارشگر معکوس زنده */}
        <section
          className="glass-card relative overflow-hidden px-4 py-4"
          style={{
            /* تینت تخت سازمانی — بدون گرادیان */
            background: "color-mix(in srgb, var(--primary) 9%, var(--card))",
          }}
        >
          <div className="flex items-center justify-between">
            <div>
              <div className="text-[14px] font-bold text-csoft">
                {isDone
                  ? "نتیجهٔ رویداد"
                  : isCancelled
                    ? "نتیجهٔ رویداد"
                    : ended
                      ? "این رویداد زمانش گذشته است"
                      : started
                        ? "رویداد در حال برگزاری است"
                        : "زمان مانده تا شروع رویداد"}
              </div>
              <div
                dir="auto"
                className="num mt-1 text-[36px] font-extrabold leading-none tracking-wide"
                style={{
                  color: isDone
                    ? "var(--success)"
                    : isCancelled
                      ? "var(--danger)"
                      : started && !ended
                        ? "var(--success)"
                        : "var(--primary)",
                }}
              >
                {isDone ? "انجام شد" : isCancelled ? "انجام نشد" : ended ? "۰۰:۰۰:۰۰" : started ? "در جریان" : fmtCountdownLong(remaining)}
              </div>
              <div className="mt-1.5 text-[12px] text-cmuted">
                {isDone
                  ? "این رویداد برگزار و تمام شده است."
                  : isCancelled
                    ? "با وجود تنظیم وقت، این رویداد برگزار نشد."
                    : ended
                      ? "برای ثبت نتیجه از دکمهٔ «انجام شد» استفاده کنید."
                      : started
                        ? "حضار در محل رویداد در حال جمع شدن هستند."
                        : isTodayMeeting
                          ? "شمارشگر به‌صورت زنده به‌روزرسانی می‌شود."
                          : "شمارشگر روز و ساعت باقی‌مانده را زنده نشان می‌دهد."}
              </div>
            </div>
            <span
              className={"flex h-14 w-14 items-center justify-center rounded-full border-2 " + (!started ? "ring-pulse" : "")}
              style={{ borderColor: "var(--primary)", background: "color-mix(in srgb, var(--primary) 12%, transparent)" }}
            >
              <Clock size={26} className="text-cprimary" />
            </span>
          </div>
        </section>

        {/* تایید حضور عضو — هر شرکت‌کننده باید حضورش را اعلام کند (تا پایان رویداد)
            استثنا: معاون پژوهش (نقش boss) نیازی به تأیید ندارد — حضورش همیشه تأیید است
            (سرور هم هنگام ثبت رویداد پاسخش را خودکار «تأیید» می‌کند) */}
        {myParticipation && !ended && lifeStatus === "scheduled" && (
          <section
            className="glass-card border-cprimary/40 px-4 py-4"
            style={{ background: "color-mix(in srgb, var(--primary) 8%, var(--card))" }}
          >
            {myParticipation.status === "pending" && me?.userRole === "boss" ? (
              <div className="flex items-center gap-2">
                <span className="flex min-h-[36px] items-center gap-1.5 rounded-full bg-csuccess/10 px-3 py-1.5 text-[13px] font-extrabold text-csuccess">
                  <ShieldCheck size={14} />
                  حضور شما همیشه تأیید است — نیازی به ثبت پاسخ نیست
                </span>
              </div>
            ) : myParticipation.status === "pending" ? (
              <>
                <h3 className="flex items-center gap-2 text-[15px] font-extrabold text-cprimary">
                  <CheckCircle2 size={17} />
                  تایید حضور
                </h3>
                <p className="mt-1.5 text-[13.5px] font-bold text-csoft">
                  آیا در این رویداد شرکت می‌کنید؟
                </p>
                <div className="mt-3 flex gap-2">
                  <button
                    onClick={() => {
                      respondToMeeting(meeting.id, "accepted");
                      toast.success("حضور شما ثبت شد");
                    }}
                    className="flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-csuccess text-[14px] font-extrabold text-white transition-transform active:scale-95"
                  >
                    <CheckCircle2 size={15} />
                    تایید حضور
                  </button>
                  <button
                    onClick={() => {
                      respondToMeeting(meeting.id, "declined");
                      toast.info("عدم حضور شما ثبت شد", { description: "به مسئول رویداد اطلاع داده شد." });
                    }}
                    className="flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-cdanger text-[14px] font-extrabold text-cdanger transition-transform active:scale-95"
                  >
                    <XCircle size={15} />
                    اعلام عدم حضور
                  </button>
                </div>
              </>
            ) : (
              <div className="flex items-center gap-2">
                <span
                  className={
                    "flex min-h-[36px] items-center gap-1.5 rounded-full px-3 py-1.5 text-[13px] font-extrabold " +
                    (myParticipation.status === "accepted"
                      ? "bg-csuccess/10 text-csuccess"
                      : "bg-cdanger/10 text-cdanger")
                  }
                >
                  {myParticipation.status === "accepted" ? <CheckCircle2 size={14} /> : <XCircle size={14} />}
                  {myParticipation.status === "accepted" ? "حضور شما تایید است" : "عدم حضور شما ثبت شده"}
                </span>
              </div>
            )}
          </section>
        )}

        {/* نتیجهٔ رویداد — فقط دفتر/سازنده و فقط پس از فرا رسیدن وقت شروع؛
            سرور هم همان مجوز manage را کنترل می‌کند */}
        {canManage && lifeStatus === "scheduled" && started && (
          <section className="glass-card px-4 py-4">
            <h3 className="flex items-center gap-2 text-[15px] font-extrabold">
              <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-csuccess/15 text-csuccess">
                <CheckCircle2 size={13} />
              </span>
              ثبت نتیجهٔ رویداد
            </h3>
            <p className="mt-1.5 text-[13px] font-bold leading-5 text-cmuted">
              آیا این رویداد برگزار شد؟ نتیجه را ثبت کنید تا مشخص شود چه رویدادهایی با وجود تنظیم وقت، انجام نشده‌اند.
            </p>
            <div className="mt-3 flex gap-2">
              <button
                onClick={() => {
                  markMeetingDone(meeting.id);
                  toast.success("«انجام شد» ثبت شد", { description: "رویداد برگزار و تمام شده است" });
                }}
                className="flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-csuccess text-[14px] font-extrabold text-white transition-transform active:scale-95"
              >
                <CheckCircle2 size={15} />
                انجام شد
              </button>
              <button
                onClick={() => setConfirmCancel(true)}
                className="flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-cdanger text-[14px] font-extrabold text-cdanger transition-transform active:scale-95"
              >
                <XCircle size={15} />
                انجام نشد
              </button>
            </div>
          </section>
        )}

        {/* شرکت‌کنندگان */}
        <section className="glass-card px-4 py-4">
          <h3 className="mb-3 flex items-center gap-2 text-[15px] font-extrabold">
            <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-cprimary-soft text-cprimary">
              <CheckCircle2 size={13} />
            </span>
            شرکت‌کنندگان
          </h3>
          <div className="space-y-2.5">
            {(["accepted", "pending", "declined"] as ParticipantStatus[]).map((st) => {
              if (groups[st].length === 0) return null;
              const meta = STATUS_META[st];
              const Icon = meta.icon;
              return (
                <div key={st} className="rounded-2xl border px-3 py-2.5" style={{ borderColor: "var(--card-border)", background: meta.bg }}>
                  <div className="mb-2 flex items-center justify-between">
                    <span className="flex items-center gap-1.5 text-[14px] font-extrabold" style={{ color: meta.color }}>
                      <Icon size={14} />
                      {meta.label}
                    </span>
                    <span className="num rounded-full px-2 py-0.5 text-[12px] font-bold" style={{ color: meta.color, background: "color-mix(in srgb, currentColor 12%, transparent)" }}>
                      {toFa(groups[st].length)} نفر
                    </span>
                  </div>
                  <div className="space-y-2">
                    {groups[st].map((p) => {
                      const person = personById(p.personId);
                      return (
                        <div key={p.personId} className="flex items-center gap-2.5">
                          <Avatar name={person.name} color={person.color} src={person.photo} size={34} />
                          <div className="flex-1">
                            <div className="flex flex-wrap items-center gap-1.5 text-[14px] font-bold">
                              {person.name}
                              {p.role && p.role !== "member" && (
                                <span className="rounded-full bg-cprimary-soft px-2 py-0.5 text-[10.5px] font-extrabold text-cprimary">
                                  {PARTICIPANT_ROLE_LABEL[p.role]}
                                </span>
                              )}
                            </div>
                            <div className="text-[12px] text-cmuted">{person.role}</div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* مهمانان بیرونی */}
        {(meeting.guests?.length ?? 0) > 0 && (
          <section className="glass-card px-4 py-4">
            <h3 className="mb-3 flex items-center gap-2 text-[15px] font-extrabold">
              <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-cprimary-soft text-cprimary">
                <Users size={13} />
              </span>
              مهمانان بیرونی
              <span className="num mr-auto rounded-full bg-ccard2 px-2 py-0.5 text-[12px] font-bold text-cmuted">
                {toFa(meeting.guests?.length ?? 0)} نفر
              </span>
            </h3>
            <div className="space-y-2">
              {(meeting.guests ?? []).map((g) => (
                <div key={g.id} className="rounded-xl border border-cborder bg-ccard2 px-3 py-2.5">
                  <div className="flex flex-wrap items-center gap-1.5 text-[14px] font-bold">
                    {g.name}
                    {g.role !== "member" && (
                      <span className="rounded-full bg-cprimary-soft px-2 py-0.5 text-[10.5px] font-extrabold text-cprimary">
                        {PARTICIPANT_ROLE_LABEL[g.role]}
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[11.5px] font-semibold text-cmuted">
                    {g.position && <span>{g.position}</span>}
                    {g.org && <span>{g.org}</span>}
                    {g.mobile && <span dir="ltr" className="num">{g.mobile}</span>}
                  </p>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* یادداشت محرمانه — فقط دفتر (معاون/مسئول دفتر)؛ سرور هم برای بقیه خالی برمی‌گرداند */}
        {isOffice && (
          <section className="glass-card border-cwarn/30 px-4 py-4" style={{ borderColor: "color-mix(in srgb, var(--warn) 35%, transparent)" }}>
            <h3 className="flex items-start gap-2 text-[14.5px] font-extrabold leading-5" style={{ color: "var(--warn)" }}>
              <Lock size={16} className="mt-0.5 shrink-0" />
              یادداشت اختصاصی و محرمانه مسئول دفتر
              <span className="rounded-full bg-cwarn/15 px-2 py-0.5 text-[11px] font-bold">فقط شما و رئیس</span>
            </h3>
            <textarea
              ref={noteRef}
              value={meeting.note}
              onChange={(e) => setNote(meeting.id, e.target.value)}
              rows={3}
              placeholder="نکاتی که فقط شما و رئیس می‌بینید (سایر مدیران دسترسی ندارند)..."
              className="mt-2.5 w-full resize-none rounded-xl border border-cborder bg-ccard2 px-3.5 py-3 text-[14px] leading-6 outline-none transition-colors placeholder:text-cmuted/70 focus:border-cwarn/50"
            />
            <div className="mt-2 flex items-center gap-1.5 text-[12px] text-cmuted">
              <ShieldCheck size={13} className="text-csuccess" />
              این یادداشت تنها برای رئیس و مسئول دفتر قابل نمایش است و سایر مدیران به آن دسترسی ندارند.
            </div>
          </section>
        )}

      </div>

      {/* اقدامات واقعی — دعوت/یادآوری پیامکی واقعی با ثبت وضعیت هر گیرنده */}
      {canManage && (
        <div className="absolute inset-x-0 bottom-0 grid grid-cols-3 gap-2 border-t border-cborder bg-cbg/95 px-4 pb-5 pt-3 backdrop-blur-xl" style={{ paddingBottom: "calc(env(safe-area-inset-bottom) + 16px)" }}>
          {lifeStatus === "scheduled" ? (
            <>
              <button
                onClick={() => setInviteOpen(true)}
                className="flex flex-col items-center gap-1.5 rounded-2xl bg-cprimary py-3 text-white transition-transform active:scale-95"
              >
                <Send size={18} />
                <span className="text-[12.5px] font-bold">دعوت پیامکی</span>
              </button>
              <button
                onClick={() => setRemindersOpen(true)}
                className="flex flex-col items-center gap-1.5 rounded-2xl bg-csuccess py-3 text-white transition-transform active:scale-95"
              >
                <AlarmClock size={18} />
                <span className="text-[12.5px] font-bold">یادآوری پیامکی</span>
              </button>
              <button
                onClick={() => {
                  noteRef.current?.focus();
                  toast.info("یادداشت فوری", { description: "در کادر یادداشت محرمانه بنویسید." });
                }}
                className="flex flex-col items-center gap-1.5 rounded-2xl py-3 text-white transition-transform active:scale-95"
                style={{ background: "var(--indigo)" }}
              >
                <StickyNote size={18} />
                <span className="text-[12.5px] font-bold">یادداشت فوری</span>
              </button>
            </>
          ) : (
            <>
              {isOffice && (
                <button
                  onClick={() => setConfirmPurge(true)}
                  className="flex flex-col items-center gap-1.5 rounded-2xl bg-cdanger py-3 text-white transition-transform active:scale-95"
                >
                  <Trash2 size={18} />
                  <span className="text-[12.5px] font-bold">حذف دائمی</span>
                </button>
              )}
            </>
          )}
        </div>
      )}

      {/* لغو با علت اختیاری + گزینهٔ اطلاع‌رسانی پیامکی لغو */}
      {confirmCancel && (
        <div className="absolute inset-0 z-50 flex items-end justify-center p-4 sm:items-center">
          <div className="absolute inset-0 bg-black/65 backdrop-blur-sm" onClick={() => setConfirmCancel(false)} />
          <div className="glass-card relative z-10 w-full max-w-[400px] p-5" style={{ animation: "screen-in .2s ease-out" }}>
            <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-cdanger/15 text-cdanger">
              <XCircle size={22} />
            </span>
            <h3 className="mt-3 text-center text-[16px] font-extrabold">لغو این رویداد؟</h3>
            <p className="mt-1 text-center text-[13px] leading-5 text-cmuted">
              «{meeting.title}» لغو می‌شود و رکورد آن با وضعیت لغوشده حفظ می‌شود (حذف فیزیکی جداگانه است).
            </p>
            <textarea
              value={cancelReason}
              onChange={(e) => setCancelReason(e.target.value)}
              rows={2}
              placeholder="علت لغو (اختیاری)"
              className="mt-3 w-full resize-none rounded-xl border border-cborder bg-ccard2 px-3 py-2.5 text-[14px] font-semibold outline-none focus:border-cdanger/50"
            />
            <label className="mt-2.5 flex items-center justify-between gap-2 rounded-xl border border-cborder bg-ccard2 px-3 py-2.5 text-[13.5px] font-bold">
              <span className="flex items-center gap-1.5">
                <MessageSquareText size={14} className="text-cprimary" aria-hidden />
                اطلاع‌رسانی پیامکی لغو به مدعوین
              </span>
              <input
                type="checkbox"
                checked={cancelNotify}
                onChange={(e) => setCancelNotify(e.target.checked)}
                className="h-4 w-4 accent-[var(--primary)]"
              />
            </label>
            {cancelNotify && (
              <div className="mt-2 rounded-lg border border-cborder bg-ccard px-3 py-2">
                <p className="mb-1 text-[10.5px] font-bold text-cmuted">پیش‌نمایش پیامک:</p>
                <p className="whitespace-pre-line text-[12px] leading-5 text-csoft">{cancelSmsPreview}</p>
              </div>
            )}
            <div className="mt-4 flex gap-2">
              <button
                onClick={() => setConfirmCancel(false)}
                className="flex-1 rounded-xl border border-cborder bg-ccard2 py-2.5 text-[14.5px] font-bold text-csoft"
              >
                انصراف
              </button>
              <button
                onClick={() => void submitCancel()}
                className="flex-1 rounded-xl bg-cdanger py-2.5 text-[14.5px] font-bold text-white"
              >
                تأیید لغو
              </button>
            </div>
          </div>
        </div>
      )}

      {/* حذف دائمی — با تأیید دوم (تایپ عنوان) */}
      {confirmPurge && (
        <div className="absolute inset-0 z-50 flex items-end justify-center p-4 sm:items-center">
          <div className="absolute inset-0 bg-black/65 backdrop-blur-sm" onClick={() => setConfirmPurge(false)} />
          <div className="glass-card relative z-10 w-full max-w-[400px] p-5" style={{ animation: "screen-in .2s ease-out" }}>
            <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-cdanger/15 text-cdanger">
              <Trash2 size={22} />
            </span>
            <h3 className="mt-3 text-center text-[16px] font-extrabold">حذف دائمی رویداد؟</h3>
            <p className="mt-1 text-center text-[13px] leading-5 text-cmuted">
              این عملیات غیرقابل‌بازگشت است — رویداد از پایگاه داده حذف و یادآوری‌های در صف متوقف می‌شوند. سوابق پیامک ارسال‌شده حفظ می‌شود.
            </p>
            <input
              value={purgeText}
              onChange={(e) => setPurgeText(e.target.value)}
              placeholder={`برای تأیید بنویسید: ${meeting.title}`}
              className="mt-3 w-full rounded-xl border border-cborder bg-ccard2 px-3 py-2.5 text-[14px] font-bold outline-none focus:border-cdanger/50"
            />
            <div className="mt-4 flex gap-2">
              <button
                onClick={() => setConfirmPurge(false)}
                className="flex-1 rounded-xl border border-cborder bg-ccard2 py-2.5 text-[14.5px] font-bold text-csoft"
              >
                انصراف
              </button>
              <button
                disabled={purgeText.trim() !== meeting.title.trim()}
                onClick={() => {
                  deleteMeeting(meeting.id, meeting.title.trim());
                  setConfirmPurge(false);
                  onDone();
                }}
                className={
                  "flex-1 rounded-xl py-2.5 text-[14.5px] font-bold text-white " +
                  (purgeText.trim() === meeting.title.trim() ? "bg-cdanger" : "bg-cmuted/40")
                }
              >
                حذف دائمی
              </button>
            </div>
          </div>
        </div>
      )}

      <InviteSmsSheet open={inviteOpen} meeting={meeting} onClose={() => setInviteOpen(false)} />
      <RemindersSheet open={remindersOpen} meeting={meeting} onClose={() => setRemindersOpen(false)} />
    </div>
  );
}

function Row({ icon, text }: { icon: React.ReactNode; text: React.ReactNode }) {
  return (
    <div className="flex items-center gap-2">
      {icon}
      <span className="font-semibold">{text}</span>
    </div>
  );
}
