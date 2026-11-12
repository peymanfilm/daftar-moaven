"use client";

// صفحه ۴: شناسنامه و اتاق وضعیت رویداد (Meeting Detail & Action)

import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlarmClock,
  Bookmark,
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
  Copy,
} from "lucide-react";
import { toast } from "sonner";
import { errorMessage } from "@/lib/api";
import { createMeetingTemplate } from "@/lib/endpoints";
import { useApp, isAdminRole } from "@/lib/store";
import { useMe } from "@/hooks/use-people";
import { usePersonLookup } from "@/hooks/use-people";
import type { ParticipantStatus, ParticipantRole } from "@/lib/types";
import { MEETING_STATUS_META, meetingBadgeLabel } from "@/lib/types";
import { MEAL_TYPE_LABEL, PARTICIPANT_ROLE_LABEL, buildCancelMessage } from "@/lib/sms-templates";
import { sendCancelSms } from "@/lib/endpoints";
import { dateToKey, fmtJFull, meetingStartMs } from "@/lib/jalali";
import { fmtTime, fmtDuration, fmtCountdownLong, toFa } from "@/lib/format";
import { meetingToTemplateInput } from "./create-meeting/sheets/TemplateSheet";
import { Sheet } from "./Pickers";
import { Avatar } from "./Avatar";
import { useNow } from "@/hooks/use-now";
import { InviteSmsSheet } from "./meeting-sms/InviteSmsSheet";
import { RemindersSheet } from "./meeting-sms/RemindersSheet";

const STATUS_META: Record<ParticipantStatus, { label: string; color: string; icon: React.ElementType; bg: string }> = {
  accepted: { label: "حاضر", color: "var(--success)", icon: CheckCircle2, bg: "color-mix(in srgb, var(--success) 10%, transparent)" },
  pending: { label: "منتظر پاسخ", color: "var(--warn)", icon: Clock3, bg: "color-mix(in srgb, var(--warn) 10%, transparent)" },
  declined: { label: "عذرخواهی کرده", color: "var(--danger)", icon: XCircle, bg: "color-mix(in srgb, var(--danger) 10%, transparent)" },
};

/** نشان وضعیت چرخهٔ عمر رویداد — جمع‌وجور، همیشه آیکون + متن (بدون وابستگی صرف به رنگ) */
function LifecycleBadge({ status }: { status: "scheduled" | "done" | "cancelled" }) {
  const meta =
    status === "done"
      ? { label: MEETING_STATUS_META.done.short, color: "var(--success)", icon: CheckCircle2 }
      : status === "cancelled"
        ? { label: MEETING_STATUS_META.cancelled.short, color: "var(--danger)", icon: XCircle }
        : { label: MEETING_STATUS_META.scheduled.short, color: "var(--muted)", icon: Clock3 };
  const Icon = meta.icon;
  return (
    <span
      className="flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-extrabold"
      style={{ color: meta.color, background: `color-mix(in srgb, ${meta.color} 10%, transparent)` }}
      role="status"
    >
      <Icon size={12} aria-hidden />
      {meta.label}
    </span>
  );
}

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
  const settings = useApp((s) => s.settings);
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
  /** حداکثر ردیف‌های نمایان هر گروه اعضا پیش از «نمایش همه» */
  const PREVIEW_ROWS = 4;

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
        {/* شناسنامه رویداد — سلسله‌مراتب: عنوان + وضعیت → زمان → مکان → شرح */}
        <section className="glass-card px-4 py-4">
          <div className="flex items-start gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-cprimary-soft text-cprimary">
              <CalendarDays size={20} aria-hidden />
            </span>
            <div className="min-w-0 flex-1">
              <h2 className="text-[17px] font-extrabold leading-6 text-ctext">{meeting.title}</h2>
              <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                {/* وضعیت در نگاه اول — کنار عنوان، جمع‌وجور و همیشه با آیکون + متن */}
                <LifecycleBadge status={lifeStatus} />
                <span className="shrink-0 rounded-full bg-ccard2 px-2 py-0.5 text-[11px] font-extrabold text-csoft">
                  {meetingBadgeLabel(meeting.type)}
                </span>
              </div>
              {/* شبکهٔ زمان/مکان — فشرده و قابل اسکن */}
              <div className="mt-2.5 grid grid-cols-2 gap-2">
                <div className="rounded-xl border border-cborder bg-ccard2 px-2.5 py-2">
                  <p className="flex items-center gap-1 text-[10.5px] font-bold text-cmuted">
                    <CalendarDays size={11} aria-hidden />
                    تاریخ
                  </p>
                  <p className="mt-0.5 text-[12.5px] font-extrabold text-ctext">{fmtJFull(meeting.dateKey)}</p>
                </div>
                <div className="rounded-xl border border-cborder bg-ccard2 px-2.5 py-2">
                  <p className="flex items-center gap-1 text-[10.5px] font-bold text-cmuted">
                    <Clock size={11} aria-hidden />
                    ساعت
                  </p>
                  <p className="num mt-0.5 text-[12.5px] font-extrabold text-ctext">
                    {fmtTime(meeting.start)} تا {fmtTime(meeting.end)}
                  </p>
                  <p className="num text-[10.5px] font-bold text-cmuted">{fmtDuration(meeting.end - meeting.start)}</p>
                </div>
              </div>
              <div className="mt-2 rounded-xl border border-cborder bg-ccard2 px-2.5 py-2">
                <p className="flex items-center gap-1 text-[10.5px] font-bold text-cmuted">
                  <MapPin size={11} aria-hidden />
                  مکان
                </p>
                <p className="mt-0.5 text-[13px] font-extrabold text-ctext">{meeting.location}</p>
                {meeting.locationAddress && (
                  <p className="mt-0.5 text-[11.5px] font-semibold text-cmuted">آدرس: {meeting.locationAddress}</p>
                )}
                {meeting.locationNotes && (
                  <p className="mt-0.5 text-[11.5px] font-semibold text-cmuted">{meeting.locationNotes}</p>
                )}
              </div>
            </div>
          </div>

          {/* شرح / دستور جلسه — متن طولانی با گسترش، بدون به‌هم‌ریختگی */}
          {meeting.agenda && (
            <div className="mt-3 rounded-xl border border-cborder bg-ccard px-3 py-2.5">
              <p
                className={
                  "flex items-start gap-1.5 text-[13px] font-semibold leading-5 text-csoft " +
                  (meeting.agenda.length > 180 && !agendaOpen ? "line-clamp-3" : "")
                }
              >
                <ScrollText size={14} className="mt-0.5 shrink-0 text-cmuted" aria-hidden />
                <span>
                  <span className="font-extrabold text-ctext">دستور جلسه: </span>
                  {meeting.agenda}
                </span>
              </p>
              {meeting.agenda.length > 180 && (
                <button
                  onClick={() => setAgendaOpen((v) => !v)}
                  className="mt-1 cursor-pointer text-[12px] font-extrabold text-cprimary"
                  aria-expanded={agendaOpen}
                >
                  {agendaOpen ? "نمایش کمتر" : "ادامهٔ متن"}
                </button>
              )}
            </div>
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

        {/* نوار وضعیت چرخهٔ عمر — جمع‌وجور به‌جای بنر بزرگ؛ برای رویداد آینده فقط شمارشگر ظریف */}
        {isDone && (
          <section
            className="glass-card flex flex-wrap items-center gap-2 px-4 py-3"
            style={{ background: "color-mix(in srgb, var(--success) 8%, var(--card))", borderColor: "color-mix(in srgb, var(--success) 30%, transparent)" }}
            role="status"
          >
            <CheckCircle2 size={16} className="shrink-0 text-csuccess" aria-hidden />
            <p className="min-w-0 flex-1 text-[13px] font-extrabold text-csuccess">
              این رویداد برگزار و تمام شده است
            </p>
            {canManage && (
              <button
                onClick={() => {
                  restoreMeeting(meeting.id);
                  toast.success("به حالت «تنظیم‌شده» بازگشت");
                }}
                className="flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-xl border border-cborder bg-ccard px-3 text-[12.5px] font-extrabold text-csoft transition-colors active:scale-95"
                aria-label="بازگردانی به تنظیم‌شده"
              >
                <RotateCcw size={13} aria-hidden />
                بازگردانی
              </button>
            )}
          </section>
        )}
        {isCancelled && (
          <section
            className="glass-card flex flex-wrap items-center gap-2 px-4 py-3"
            style={{ background: "color-mix(in srgb, var(--danger) 7%, var(--card))", borderColor: "color-mix(in srgb, var(--danger) 30%, transparent)" }}
            role="status"
          >
            <XCircle size={16} className="shrink-0 text-cdanger" aria-hidden />
            <div className="min-w-0 flex-1">
              <p className="text-[13px] font-extrabold text-cdanger">این رویداد انجام نشد</p>
              {meeting.cancelReason && (
                <p className="mt-0.5 text-[12px] font-bold text-cmuted">دلیل: {meeting.cancelReason}</p>
              )}
            </div>
            {canManage && (
              <button
                onClick={() => {
                  restoreMeeting(meeting.id);
                  toast.success("رویداد احیا شد");
                }}
                className="flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-xl border border-cborder bg-ccard px-3 text-[12.5px] font-extrabold text-csoft transition-colors active:scale-95"
                aria-label="احیای رویداد"
              >
                <RotateCcw size={13} aria-hidden />
                احیا
              </button>
            )}
          </section>
        )}

        {/* شمارشگر فشرده — فقط برای رویداد تنظیم‌شده؛ رنگ فقط برای وضعیت معنایی */}
        {lifeStatus === "scheduled" && (
          <section className="glass-card flex items-center gap-3 px-4 py-3" aria-live="polite">
            <span
              className={"flex h-9 w-9 shrink-0 items-center justify-center rounded-full border " + (!started ? "ring-pulse" : "")}
              style={{
                borderColor: started && !ended ? "var(--success)" : "var(--card-border)",
                background: started && !ended ? "color-mix(in srgb, var(--success) 10%, transparent)" : "var(--card-2)",
              }}
              aria-hidden
            >
              <Clock size={16} className={started && !ended ? "text-csuccess" : "text-cmuted"} />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-[12.5px] font-bold text-cmuted">
                {ended
                  ? "زمان این رویداد گذشته است — نتیجه ثبت نشده"
                  : started
                    ? "رویداد در حال برگزاری است"
                    : isTodayMeeting
                      ? "شروع امروز — زمان باقی‌مانده"
                      : "شروع تا"}
              </p>
              <p
                className="num mt-0.5 text-[15px] font-extrabold leading-5"
                style={{ color: ended ? "var(--warn)" : started && !ended ? "var(--success)" : "var(--text)" }}
              >
                {ended ? "— — : — —" : started ? "در جریان" : fmtCountdownLong(remaining)}
              </p>
            </div>
          </section>
        )}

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

        {/* ثبت سریع — رویدادهای پرتکرار با تاریخ نامنظم (مثل شورا) */}
        {lifeStatus === "scheduled" && (
          <section className="glass-card px-4 py-3.5">
            <h3 className="mb-2 flex items-center gap-2 text-[14px] font-extrabold">
              <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-cprimary-soft text-cprimary">
                <Copy size={13} />
              </span>
              ثبت سریع دوباره
            </h3>
            <p className="mb-2.5 text-[11.5px] leading-5 text-cmuted">
              برای برگزاری مشابه بعدی، دادهٔ قابل استفادهٔ مجدد (اعضا، مکان، تنظیمات) با یک لمس
              به فرم ثبت منتقل می‌شود — فقط تاریخ و ساعت جدید را تعیین می‌کنید.
            </p>
            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() => onDuplicate(meeting.id)}
                className="flex min-h-[44px] cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-cborder bg-ccard2 text-[13px] font-extrabold text-csoft transition-all hover:border-cprimary/50 hover:text-cprimary active:scale-[0.98]"
                aria-label="ثبت دوباره از روی این رویداد"
              >
                <Copy size={14} aria-hidden />
                ثبت دوباره
              </button>
              <button
                onClick={() => {
                  setTemplateName(meeting.title);
                  setSaveTplOpen(true);
                }}
                className="flex min-h-[44px] cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-cborder bg-ccard2 text-[13px] font-extrabold text-csoft transition-all hover:border-cprimary/50 hover:text-cprimary active:scale-[0.98]"
                aria-label="ذخیره به‌عنوان الگو"
              >
                <Bookmark size={14} aria-hidden />
                ذخیره الگو
              </button>
            </div>
          </section>
        )}

        {/* شرکت‌کنندگان — گروه‌بندی‌شده با نمایش تدریجی برای فهرست‌های طولانی */}
        <section className="glass-card px-4 py-4">
          <h3 className="mb-3 flex items-center gap-2 text-[15px] font-extrabold">
            <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-cprimary-soft text-cprimary">
              <Users size={13} aria-hidden />
            </span>
            شرکت‌کنندگان
            <span className="num mr-auto rounded-full bg-ccard2 px-2 py-0.5 text-[12px] font-bold text-cmuted">
              {toFa(meeting.participants.length)} نفر
            </span>
          </h3>
          <div className="space-y-2.5">
            {(["accepted", "pending", "declined"] as ParticipantStatus[]).map((st) => {
              if (groups[st].length === 0) return null;
              const meta = STATUS_META[st];
              const Icon = meta.icon;
              const all = groups[st];
              const showAll = showAllByGroup[st] === true;
              const visible = showAll ? all : all.slice(0, PREVIEW_ROWS);
              const hidden = all.length - visible.length;
              return (
                <div key={st} className="rounded-2xl border px-3 py-2.5" style={{ borderColor: "var(--card-border)", background: meta.bg }}>
                  <div className="mb-2 flex items-center justify-between">
                    <span className="flex items-center gap-1.5 text-[14px] font-extrabold" style={{ color: meta.color }}>
                      <Icon size={14} aria-hidden />
                      {meta.label}
                    </span>
                    <span className="num rounded-full px-2 py-0.5 text-[12px] font-bold" style={{ color: meta.color, background: "color-mix(in srgb, currentColor 12%, transparent)" }}>
                      {toFa(all.length)} نفر
                    </span>
                  </div>
                  <div className="space-y-2">
                    {visible.map((p) => {
                      const person = personById(p.personId);
                      return (
                        <div key={p.personId} className="flex items-center gap-2.5">
                          <Avatar name={person.name} color={person.color} src={person.photo} size={34} />
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-1.5 text-[14px] font-bold">
                              <span className="truncate">{person.name}</span>
                              {p.role && p.role !== "member" && (
                                <span className="shrink-0 rounded-full bg-cprimary-soft px-2 py-0.5 text-[10.5px] font-extrabold text-cprimary">
                                  {PARTICIPANT_ROLE_LABEL[p.role]}
                                </span>
                              )}
                            </div>
                            <div className="truncate text-[12px] text-cmuted">{person.role}</div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                  {hidden > 0 && (
                    <button
                      onClick={() => setShowAllByGroup((prev) => ({ ...prev, [st]: true }))}
                      className="mt-2 flex min-h-[36px] w-full cursor-pointer items-center justify-center gap-1 rounded-xl border border-cborder bg-ccard text-[12.5px] font-extrabold text-csoft transition-colors active:scale-[0.98]"
                      aria-label={`نمایش همهٔ ${toFa(all.length)} نفر گروه ${meta.label}`}
                    >
                      نمایش {toFa(hidden)} نفر دیگر…
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        {/* مهمانان بیرونی — سقف نمایش + گسترش برای فهرست‌های طولانی */}
        {(meeting.guests?.length ?? 0) > 0 && (
          <section className="glass-card px-4 py-4">
            <h3 className="mb-3 flex items-center gap-2 text-[15px] font-extrabold">
              <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-cprimary-soft text-cprimary">
                <Users size={13} aria-hidden />
              </span>
              مهمانان بیرونی
              <span className="num mr-auto rounded-full bg-ccard2 px-2 py-0.5 text-[12px] font-bold text-cmuted">
                {toFa(meeting.guests?.length ?? 0)} نفر
              </span>
            </h3>
            <div className="space-y-2">
              {(guestsOpen ? meeting.guests ?? [] : (meeting.guests ?? []).slice(0, PREVIEW_ROWS)).map((g) => (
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
              {(meeting.guests?.length ?? 0) > PREVIEW_ROWS && !guestsOpen && (
                <button
                  onClick={() => setGuestsOpen(true)}
                  className="flex min-h-[36px] w-full cursor-pointer items-center justify-center gap-1 rounded-xl border border-cborder bg-ccard text-[12.5px] font-extrabold text-csoft transition-colors active:scale-[0.98]"
                  aria-label="نمایش همهٔ مهمانان"
                >
                  نمایش {toFa((meeting.guests?.length ?? 0) - PREVIEW_ROWS)} مهمان دیگر…
                </button>
              )}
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

      {/* اقدامات — تمایز اصلی/فرعی: دعوت پیامکی اقدام اصلی، بقیه فرعی */}
      {canManage && (
        <div
          className="absolute inset-x-0 bottom-0 border-t border-cborder bg-cbg px-4 pt-3"
          style={{ paddingBottom: "calc(env(safe-area-inset-bottom) + 12px)" }}
        >
          {lifeStatus === "scheduled" ? (
            <div className="flex items-center gap-2">
              <button
                onClick={() => setInviteOpen(true)}
                className="flex min-h-[46px] flex-[1.4] items-center justify-center gap-1.5 rounded-2xl bg-cprimary text-[13.5px] font-extrabold text-white transition-transform active:scale-95"
              >
                <Send size={16} aria-hidden />
                دعوت پیامکی
              </button>
              <button
                onClick={() => setRemindersOpen(true)}
                className="flex min-h-[46px] flex-1 items-center justify-center gap-1.5 rounded-2xl border border-cborder bg-ccard2 text-[13px] font-extrabold text-csoft transition-transform active:scale-95"
              >
                <AlarmClock size={15} aria-hidden />
                یادآوری
              </button>
              <button
                onClick={() => {
                  noteRef.current?.focus();
                  toast.info("یادداشت فوری", { description: "در کادر یادداشت محرمانه بنویسید." });
                }}
                className="flex min-h-[46px] flex-1 items-center justify-center gap-1.5 rounded-2xl border border-cborder bg-ccard2 text-[13px] font-extrabold text-csoft transition-transform active:scale-95"
              >
                <StickyNote size={15} aria-hidden />
                یادداشت
              </button>
            </div>
          ) : (
            <>
              {isOffice && (
                <button
                  onClick={() => setConfirmPurge(true)}
                  className="flex min-h-[46px] w-full items-center justify-center gap-1.5 rounded-2xl border border-cdanger/50 bg-cdanger/10 text-[13.5px] font-extrabold text-cdanger transition-transform active:scale-95"
                >
                  <Trash2 size={15} aria-hidden />
                  حذف دائمی رویداد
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

      {/* ذخیره به‌عنوان الگو — برای ثبت سریع رویدادهای پرتکرار */}
      <Sheet
        open={saveTplOpen}
        onClose={() => setSaveTplOpen(false)}
        title="ذخیره به‌عنوان الگو"
      >
        <div className="space-y-3 pb-4">
          <p className="text-[12.5px] leading-5 text-cmuted">
            عنوان، اعضا، مکان و تنظیمات این رویداد در کتابخانهٔ الگوها ذخیره می‌شود؛
            وضعیت برگزاری، وضعیت پاسخ حاضرین و یادداشت محرمانه در الگو ذخیره نمی‌شود.
          </p>
          <div>
            <label htmlFor="detail-tpl-name" className="mb-1 block text-[11.5px] font-bold text-cmuted">
              نام الگو
            </label>
            <input
              id="detail-tpl-name"
              value={templateName}
              onChange={(e) => setTemplateName(e.target.value)}
              placeholder="مثال: شورای مدیران"
              className="w-full rounded-xl border border-cborder bg-ccard2 px-3.5 py-3 text-right text-[15px] font-bold outline-none placeholder:font-medium placeholder:text-cmuted focus:border-cprimary/60"
            />
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setSaveTplOpen(false)}
              className="min-h-[48px] flex-1 rounded-xl border border-cborder bg-ccard2 text-[14.5px] font-extrabold text-csoft"
            >
              انصراف
            </button>
            <button
              type="button"
              disabled={savingTpl}
              onClick={async () => {
                if (!meeting) return;
                const name = templateName.trim() || meeting.title.trim();
                if (name.length < 2) {
                  toast.error("نام الگو را وارد کنید");
                  return;
                }
                setSavingTpl(true);
                try {
                  await createMeetingTemplate(meetingToTemplateInput(meeting, name));
                  toast.success(`الگوی «${name}» ذخیره شد`);
                  setSaveTplOpen(false);
                } catch (err) {
                  toast.error(errorMessage(err));
                } finally {
                  setSavingTpl(false);
                }
              }}
              className="flex min-h-[48px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-cprimary text-[14.5px] font-extrabold text-white disabled:opacity-60"
              aria-busy={savingTpl}
            >
              <Bookmark size={15} aria-hidden />
              {savingTpl ? "در حال ذخیره…" : "ذخیرهٔ الگو"}
            </button>
          </div>
        </div>
      </Sheet>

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
