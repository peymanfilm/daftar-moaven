"use client";

// فرم «ثبت و ارجاع دستور جدید» — اورلی تمام‌صفحه (صفحه ۱۰ طرح، فاز ۱)
// نوع دستور → موضوع → شماره/تاریخ ثبت → مجری اصلی → رونوشت → اهمیت → مهلت → شرح اقدام → ابلاغ

import { useState, useMemo, useRef } from "react";
import {
  CalendarClock,
  CalendarDays,
  Check,
  ChevronDown,
  ChevronRight,
  Clock,
  FileText,
  Gavel,
  ListChecks,
  Mic,
  Send,
  StickyNote,
  UserPlus,
  UserCheck,
  MessageCircle,
  ShieldCheck,
} from "lucide-react";
import { toast } from "sonner";
import { errorMessage } from "@/lib/api";
import { useApp } from "@/lib/store";
import { useMe, usePeople } from "@/hooks/use-people";
import {
  DOC_TYPE_LABEL,
  IMPORTANCE_LABEL,
  type DocType,
  type Importance,
  type NewAssignmentInput,
  type VerbalInfo,
  type CircularInfo,
  type CorrInfo,
  type CorrKind,
  type CouncilInfo,
  type CouncilStep,
} from "@/lib/types";
import { DOC_FIELD, IMPORTANCE_STYLE } from "@/lib/constants";
import { addDaysKey, addMonthsKey, dateToKey, fmtJDate, fmtJFull } from "@/lib/jalali";
import { fmtTime, toFa } from "@/lib/format";
import { JalaliDatePicker, Sheet, TimePickerSheet } from "@/components/app/Pickers";
import { Avatar } from "@/components/app/Avatar";

const DOC_TYPES: { key: DocType; label: string; icon: React.ElementType }[] = [
  { key: "note", label: "نامه", icon: StickyNote },
  { key: "verbal", label: "دستور شفاهی", icon: Mic },
  { key: "council", label: "مصوبه", icon: Gavel },
  { key: "memo", label: "ابلاغیه", icon: MessageCircle },
];

function ImportanceBadge({ importance }: { importance: Importance }) {
  const st = IMPORTANCE_STYLE[importance];
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[12px] font-bold border-cborder/40`} style={{ color: st.color, background: st.soft }}>
      {IMPORTANCE_LABEL[importance]}
    </span>
  );
}

export function NewAssignmentOverlay({
  onDone,
  editId,
  initialDocType,
}: {
  onDone: () => void;
  editId?: string;
  /** نوع سند پیش‌فرض هنگام ثبت جدید (از صفحهٔ اختصاصی همان نوع) */
  initialDocType?: DocType;
}) {
  const addAssignment = useApp((s) => s.addAssignment);
  const editAssignment = useApp((s) => s.editAssignment);
  const assignments = useApp((s) => s.assignments);
  const meetings = useApp((s) => s.meetings);
  const pushNotif = useApp((s) => s.pushNotif);
  const people = usePeople();
  const directors = people.filter((p) => p.kind === "director");
  const boss = people.find((p) => p.kind === "boss");
  // کاربر جاری واقعی (ثبت‌کنندهٔ دستور) — به‌جای حدس از روی نقش «مسئول دفتر»
  const me = useMe();

  const todayKey = dateToKey(new Date());

  // منبع ویرایش — وقتی editId داده شده، فرم از همان تکلیف مقداردهی اولیه می‌شود
  const editing = useMemo(
    () => (editId ? assignments.find((a) => a.id === editId) : undefined),
    [assignments, editId],
  );

  const [docType, setDocType] = useState<DocType>(editing?.docType ?? initialDocType ?? "note");
  const [title, setTitle] = useState(editing?.title ?? "");
  const [letterNo, setLetterNo] = useState(editing && editing.letterNo !== "—" ? editing.letterNo : "");
  const [regDateKey, setRegDateKey] = useState(editing?.regDateKey ?? todayKey);
  const [mainDgId, setMainDgId] = useState(editing?.mainDgId ?? "");
  const [ccDgIds, setCcDgIds] = useState<string[]>(editing?.ccDgIds ?? []);
  const [importance, setImportance] = useState<Importance>(editing?.importance ?? "normal");
  const [deadlineDateKey, setDeadlineDateKey] = useState(editing?.deadlineDateKey ?? addDaysKey(todayKey, 7));
  const [deadlineMin, setDeadlineMin] = useState(editing?.deadlineMin ?? 12 * 60);
  // موعد پیگیری بدون انتخاب کاربر ثبت نمی‌شود — گزینه‌های سریع بر مبنای «امروز» در رابط نشان داده می‌شوند
  const [followUpDateKey, setFollowUpDateKey] = useState(editing?.followUpDateKey ?? "");
  const [expectedAction, setExpectedAction] = useState(editing?.expectedAction ?? "");
  const [docContext, setDocContext] = useState(editing?.docContext ?? ""); // زمینهٔ اختصاصی نوع سند انتخاب‌شده
  const [orderMin, setOrderMin] = useState(editing?.orderMin ?? 10 * 60); // ساعت دستور شفاهی (فقط verbal)

  // مشخصات مکاتبه (فقط docType=note) — اختیاری تا دادهٔ قدیمی بدون حدس بماند
  const [corrSender, setCorrSender] = useState(editing?.corr?.sender ?? "");
  const [corrReceiver, setCorrReceiver] = useState(editing?.corr?.receiver ?? "");
  const [corrKind, setCorrKind] = useState<CorrKind>(editing?.corr?.corrKind ?? "incoming");
  const [needsReply, setNeedsReply] = useState(editing?.corr?.needsReply ?? false);
  const [replyNote, setReplyNote] = useState(editing?.corr?.replyNote ?? "");
  const [replyDateKey, setReplyDateKey] = useState(editing?.corr?.replyDateKey ?? "");
  const [pickReplyDate, setPickReplyDate] = useState(false);

  // مشخصات مصوبه (فقط docType=council)
  const [councilText, setCouncilText] = useState(editing?.council?.text ?? "");
  const [councilAuthority, setCouncilAuthority] = useState(editing?.council?.authority ?? "");
  const [councilAdoptedKey, setCouncilAdoptedKey] = useState(editing?.council?.adoptedDateKey ?? todayKey);
  const [councilMeetingId, setCouncilMeetingId] = useState(editing?.council?.meetingId ?? "");
  const [councilSteps, setCouncilSteps] = useState<CouncilStep[]>(editing?.council?.steps ?? []);
  const [stepDraft, setStepDraft] = useState("");
  const [pickAdopted, setPickAdopted] = useState(false);
  // ابلاغیهٔ اقدام‌دار (فقط docType=memo) — اطلاع‌رسانی هرگز تأخیردار نیست
  const [needsAction, setNeedsAction] = useState(editing?.circular?.needsAction ?? true);

  const [pickRegDate, setPickRegDate] = useState(false);
  const [pickDeadlineDate, setPickDeadlineDate] = useState(false);
  const [pickDeadlineTime, setPickDeadlineTime] = useState(false);
  const [pickFollowUpDate, setPickFollowUpDate] = useState(false);
  const [pickOrderTime, setPickOrderTime] = useState(false);
  const [pickMainDg, setPickMainDg] = useState(false);
  const [summaryOpen, setSummaryOpen] = useState(false);

  // خطاهای درون‌خطی هر فیلد (نمایش زیر همان فیلد به‌جای toast) + محافظ ثبت دوگانه
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [sending, setSending] = useState(false);
  const sendingRef = useRef(false);

  /** پاک‌کردن خطای یک فیلد به محض ویرایش همان فیلد */
  const clearError = (key: string) =>
    setErrors((prev) => {
      if (!(key in prev)) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });

  const mainDg = directors.find((p) => p.id === mainDgId);
  const ccCandidates = directors.filter((p) => p.id !== mainDgId);
  // گزینهٔ «دفتر» به موجودیت واقعی متصل است: کاربر مسئول دفتر معاونت (رونوشت به کارتابل دفتر می‌رود)
  const office = people.find((p) => p.kind === "secretary");
  // گزینه‌های سریع موعد پیگیری — مبنای محاسبه «امروز» است و در رابط نشان داده می‌شود
  const followUpQuick = [
    { label: "۱ روز دیگر", key: addDaysKey(todayKey, 1) },
    { label: "۳ روز دیگر", key: addDaysKey(todayKey, 3) },
    { label: "۱ هفته دیگر", key: addDaysKey(todayKey, 7) },
    // یک ماهِ تقویمی شمسی — نه ۳۰ روز ثابت؛ روزِ مازاد بر طول ماه مقصد به پایان ماه گیر می‌افتد
    { label: "۱ ماه دیگر", key: addMonthsKey(todayKey, 1) },
  ];
  const activeFollowUpQuick = followUpQuick.find((o) => o.key === followUpDateKey);
  const field = DOC_FIELD[docType];
  const TypeIcon = DOC_TYPES.find((d) => d.key === docType)?.icon ?? FileText;

  const toggleCc = (id: string) =>
    setCcDgIds((ids) => (ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]));

  const submit = () => {
    // اعتبارسنجی درون‌خطی — پیام خطا زیر همان فیلد نمایش داده می‌شود
    const next: Record<string, string> = {};
    if (!title.trim()) next.title = "موضوع را وارد کنید";
    if (!mainDgId) next.mainDgId = "مدیرکل مجری را انتخاب کنید";
    if (!expectedAction.trim()) next.expectedAction = "شرح اقدام مورد انتظار را وارد کنید";
    if (!deadlineDateKey) next.deadlineDateKey = "مهلت اقدام را انتخاب کنید";
    setErrors(next);
    if (Object.keys(next).length > 0) return;
    setSummaryOpen(true);
  };

  const canSubmit = Boolean(title.trim() && mainDgId && expectedAction.trim());

  const sendNow = async () => {
    const input: NewAssignmentInput = {
      docType,
      letterNo: DOC_FIELD[docType].hasNum ? letterNo.trim() || "—" : "—",
      regDateKey,
      title: title.trim(),
      mainDgId,
      ccDgIds,
      importance,
      deadlineDateKey,
      deadlineMin,
      expectedAction: expectedAction.trim(),
      ...(docContext.trim() ? { docContext: docContext.trim() } : {}),
      ...(docType === "verbal" ? { orderMin } : {}),
      ...(docType === "verbal"
        ? {
            verbal: {
              issuerLabel: boss?.name ?? "رئیس سازمان",
              issuerPersonId: boss?.id,
              receiverLabel: mainDg?.name ?? "—",
              receiverPersonId: mainDg?.id,
              registrantPersonId: me?.id,
              issueDateKey: regDateKey,
              issueTime: orderMin,
              ...(docContext.trim() ? { executionResult: undefined } : {}),
            } satisfies VerbalInfo,
          }
        : {}),
      ...(docType === "council"
        ? {
            council: {
              text: councilText.trim(),
              adoptedDateKey: councilAdoptedKey,
              authority: councilAuthority.trim(),
              ...(councilMeetingId ? { meetingId: councilMeetingId } : {}),
              steps: councilSteps,
            } satisfies CouncilInfo,
          }
        : {}),
      ...(docType === "note"
        ? {
            corr: {
              sender: corrSender.trim(),
              receiver: corrReceiver.trim(),
              corrKind,
              needsReply,
              ...(replyNote.trim() ? { replyNote: replyNote.trim() } : {}),
              ...(replyDateKey ? { replyDateKey } : {}),
            } satisfies CorrInfo,
          }
        : {}),
      ...(docType === "memo"
        ? {
            circular: {
              description: title.trim(),
              publishDateKey: regDateKey,
              source: docContext.trim() || "دبیرخانه معاونت",
              needsAction,
              recipients: ccDgIds.map((id) => ({ personId: id, ackStatus: "not_acknowledged" as const })),
            } satisfies CircularInfo,
          }
        : {}),
      ...(followUpDateKey ? { followUpDateKey, followUpLabel: `پاسخ تا ${fmtJDate(followUpDateKey)}` } : {}),
    };

    // اکشن‌های استور خطا را درونی می‌گیرند (reportError) و پرتاب نمی‌کنند؛
    // موفقیت را با به‌روزشدن lastSyncAt تشخیص می‌دهیم تا در صورت خطا، فرم و
    // پیش‌نمایش باز بماند و داده‌های واردشده از دست نرود.
    const before = useApp.getState();
    const syncBefore = before.lastSyncAt;
    const errBefore = before.syncError;
    if (editing) {
      await editAssignment(editing.id, input);
    } else {
      await addAssignment(input);
    }

    const after = useApp.getState();
    const failed =
      after.lastSyncAt === syncBefore || (Boolean(after.syncError) && after.syncError !== errBefore);
    if (failed) {
      // پیام خطا با toast خود استور نمایش داده شده است — فرم دست‌نخورده می‌ماند
      return;
    }

    if (editing) {
      toast.success("تغییرات دستور ذخیره شد", { description: title.trim() });
    } else {
      toast.success("دستور به کارتابل مدیرکل ابلاغ شد", { description: title.trim() });
      if (mainDg) {
        pushNotif({
          kind: "info",
          title: "دستور جدید ابلاغ شد",
          body: `${DOC_TYPE_LABEL[docType]}: "${title.trim()}" — پاسخ تا ${fmtJDate(deadlineDateKey)}${followUpDateKey ? ` (پیگیری تا ${fmtJDate(followUpDateKey)})` : ""}`,
        });
      }
    }

    setSummaryOpen(false);
    onDone();
  };

  /** محافظ ثبت دوگانه — حین ارسال، کلیک‌های تکراری نادیده گرفته می‌شوند */
  const confirmSend = async () => {
    if (sendingRef.current) return;
    sendingRef.current = true;
    setSending(true);
    try {
      await sendNow();
    } catch (error) {
      // مسیر دفاعی: اگر استور در نسخه‌ای خطا را پرتاب کند — فرم باز می‌ماند
      toast.error(errorMessage(error));
    } finally {
      sendingRef.current = false;
      setSending(false);
    }
  };

  return (
    <div className="slide-in flex h-full flex-col bg-cbg">
      {/* هدر — بازگشت + عنوان */}
      <header className="flex items-center gap-2.5 border-b border-cborder px-4 py-3">
        <button
          onClick={onDone}
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-cborder bg-ccard2 text-csoft transition-colors hover:text-cprimary"
          aria-label="بازگشت"
        >
          <ChevronRight size={18} />
        </button>
        <div className="min-w-0">
          <h1 className="truncate text-[17px] font-extrabold">{editing ? "ویرایش دستور" : "ثبت و ارجاع دستور جدید"}</h1>
          <p className="truncate text-[12px] text-cmuted">{editing ? "ویرایش تکلیف ثبت‌شده" : "فرم ثبت و صدور دستور / نامه"}</p>
        </div>
      </header>

      <div className="slim-scroll min-h-0 flex-1 space-y-3 overflow-y-auto px-4 pb-44 pt-3">
        {/* نوع دستور */}
        <section className="glass-card px-4 py-3.5">
          <div className="flex flex-wrap gap-2">
            {DOC_TYPES.map((t) => {
              const sel = docType === t.key;
              const Icon = t.icon;
              return (
                <button
                  key={t.key}
                  onClick={() => {
                    if (t.key === docType) return;
                    setDocType(t.key);
                    setLetterNo("");
                    setDocContext("");
                  }}
                  className={
                    "flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-[13.5px] font-bold transition-all active:scale-95 " +
                    (sel
                      ? "border-cprimary bg-cprimary-soft text-cprimary"
                      : "border-cborder bg-ccard2 text-csoft")
                  }
                >
                  <Icon size={14} />
                  {DOC_TYPE_LABEL[t.key]}
                </button>
              );
            })}
          </div>
        </section>

        {/* موضوع تکلیف */}
        <section className="glass-card px-4 py-3.5">
          <label className="mb-2 flex items-center gap-2 text-[14.5px] font-bold">
            <FileText size={15} className="text-cprimary" />
            موضوع تکلیف
            <span className="text-cdanger" aria-hidden>*</span>
            <span className="text-[11.5px] font-bold text-cdanger">ضروری</span>
          </label>
          <input
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              clearError("title");
            }}
            className={
              "w-full rounded-xl border bg-ccard2 px-3.5 py-3 text-[15.5px] font-semibold outline-none transition-colors placeholder:text-cmuted " +
              (errors.title ? "border-cdanger/60" : "border-cborder focus:border-cprimary/60")
            }
            placeholder="مثال: بررسی فرآیند ارتقای رتبه کارکنان"
          />
          {errors.title && <p className="mt-1.5 text-[11.5px] text-cdanger">{errors.title}</p>}
        </section>

        {/* مشخصات اختصاصی هر نوع سند — شماره/تاریخ/ساعت/زمینه */}
        <section className="glass-card px-4 py-3.5">
          <label className="mb-2 flex items-center gap-2 text-[14.5px] font-bold">
            <TypeIcon size={15} className="text-cprimary" />
            مشخصات {DOC_TYPE_LABEL[docType]}
          </label>
          {field.hasNum ? (
            <div className="flex items-stretch overflow-hidden rounded-xl border border-cborder bg-ccard2">
              <input
                value={letterNo}
                onChange={(e) => setLetterNo(e.target.value)}
                aria-label={field.numLabel}
                className="num min-w-0 flex-[1] bg-transparent px-3 py-3 text-[15px] font-semibold outline-none placeholder:text-cmuted"
                placeholder={field.numPlaceholder}
              />
              <span className="h-7 w-px shrink-0 bg-cborder" aria-hidden />
              <button
                onClick={() => setPickRegDate(true)}
                className="flex min-w-0 flex-[2] items-center justify-center gap-1.5 px-2 py-3 text-[13px] font-bold text-csoft transition-colors hover:text-cprimary"
                aria-label={field.dateLabel}
              >
                <CalendarDays size={14} className="shrink-0 text-cprimary" />
                <span className="num whitespace-nowrap">{fmtJFull(regDateKey)}</span>
              </button>
            </div>
          ) : (
            <div className="flex flex-wrap gap-2">
              <button
                onClick={() => setPickRegDate(true)}
                className="num flex items-center gap-1.5 rounded-full border border-cborder bg-ccard2 px-3.5 py-2.5 text-[13px] font-bold text-csoft transition-colors hover:border-cprimary/50 hover:text-cprimary"
                aria-label={field.dateLabel}
              >
                <CalendarDays size={14} className="text-cprimary" />
                {fmtJFull(regDateKey)}
              </button>
              <button
                onClick={() => setPickOrderTime(true)}
                className="num flex items-center gap-1.5 rounded-full border border-cborder bg-ccard2 px-3.5 py-2.5 text-[14px] font-bold text-csoft transition-colors hover:border-cprimary/50 hover:text-cprimary"
              >
                <Clock size={14} className="text-cprimary" />
                ساعت {fmtTime(orderMin)}
              </button>
            </div>
          )}
          <p className="mt-1.5 text-[11.5px] text-cmuted">{field.hint}</p>

          {field.ctxLabel && (
            <>
              <label className="mb-1.5 mt-3 block text-[13.5px] font-bold text-csoft">{field.ctxLabel}</label>
              {field.ctxOptions ? (
                <div className="flex flex-wrap gap-2">
                  {field.ctxOptions.map((opt) => {
                    const sel = docContext === opt;
                    return (
                      <button
                        key={opt}
                        onClick={() => setDocContext(sel ? "" : opt)}
                        className={
                          "rounded-full border px-3.5 py-2 text-[13.5px] font-bold transition-all active:scale-95 " +
                          (sel ? "border-cprimary bg-cprimary-soft text-cprimary" : "border-cborder bg-ccard2 text-csoft")
                        }
                      >
                        {opt}
                      </button>
                    );
                  })}
                </div>
              ) : (
                <input
                  value={docContext}
                  onChange={(e) => setDocContext(e.target.value)}
                  className="w-full rounded-xl border border-cborder bg-ccard2 px-3.5 py-3 text-[15px] font-semibold outline-none transition-colors placeholder:text-cmuted focus:border-cprimary/60"
                  placeholder={field.ctxPlaceholder}
                />
              )}
            </>
          )}
        </section>

        {/* تنظیم ابلاغیه — فقط برای docType=memo */}
        {docType === "memo" && (
          <section className="glass-card px-4 py-3.5">
            <div className="mb-2 flex items-center gap-2 text-[14.5px] font-bold">
              <FileText size={15} className="text-cprimary" />
              مشخصات ابلاغیه
            </div>
            <button
              onClick={() => setNeedsAction((v) => !v)}
              aria-pressed={needsAction}
              className={
                "flex w-full items-start justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-right text-[14px] font-bold transition-colors " +
                (needsAction ? "border-cprimary bg-cprimary-soft text-cprimary" : "border-cborder bg-ccard2 text-csoft")
              }
            >
              <span>نیازمند اقدام</span>
              <span className="text-[12.5px] font-medium leading-5">
                {needsAction
                  ? "بله — تأخیر بر اساس مهلت اقدام سنجیده می‌شود"
                  : "خیر — ابلاغیهٔ اطلاع‌رسانی؛ هرگز تأخیردار محسوب نمی‌شود"}
              </span>
            </button>
            <p className="mt-1.5 text-[11.5px] leading-4 text-cmuted">
              مخاطبان این ابلاغیه همان «ادارات کل همکار (رونوشت)» هستند. رؤیت و اقدام هر مخاطب جداگانه و فقط برای
              کاربران دارای هویت در سامانه ثبت می‌شود.
            </p>
          </section>
        )}
        {/* مشخصات مصوبه — فقط برای docType=council */}
        {docType === "council" && (
          <section className="glass-card px-4 py-3.5">
            <div className="mb-2 flex items-center gap-2 text-[14.5px] font-bold">
              <FileText size={15} className="text-cprimary" />
              مشخصات مصوبه
            </div>

            <label htmlFor="council-text" className="mb-1.5 block text-[13.5px] font-bold text-csoft">
              متن مصوبه
            </label>
            <textarea
              id="council-text"
              value={councilText}
              onChange={(e) => setCouncilText(e.target.value)}
              className="min-h-24 w-full resize-none rounded-xl border border-cborder bg-ccard2 px-3.5 py-3 text-[14.5px] leading-6 outline-none focus:border-cprimary/60"
            />

            <div className="mt-3 grid grid-cols-2 gap-2">
              <div>
                <label htmlFor="council-auth" className="mb-1.5 block text-[13.5px] font-bold text-csoft">
                  مرجع تصویب
                </label>
                <input
                  id="council-auth"
                  value={councilAuthority}
                  onChange={(e) => setCouncilAuthority(e.target.value)}
                  placeholder="شورای فناوری"
                  className="w-full rounded-xl border border-cborder bg-ccard2 px-3 py-2.5 text-[14.5px] outline-none focus:border-cprimary/60"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-[13.5px] font-bold text-csoft">تاریخ تصویب</label>
                <button
                  onClick={() => setPickAdopted(true)}
                  className="flex w-full items-center justify-between rounded-xl border border-cborder bg-ccard2 px-3 py-2.5 text-[14.5px]"
                >
                  <span className="text-cmuted">تاریخ</span>
                  <span className="num font-bold">{fmtJDate(councilAdoptedKey)}</span>
                </button>
              </div>
            </div>

            <label htmlFor="council-meeting" className="mb-1.5 mt-3 block text-[13.5px] font-bold text-csoft">
              رویدادٔ مرتبط (اختیاری)
            </label>
            <select
              id="council-meeting"
              value={councilMeetingId}
              onChange={(e) => setCouncilMeetingId(e.target.value)}
              className="w-full rounded-xl border border-cborder bg-ccard2 px-3 py-2.5 text-[14.5px] outline-none focus:border-cprimary/60"
            >
              <option value="">بدون رویداد</option>
              {[...meetings]
                .sort((x, y) => (y.dateKey + y.start).localeCompare(x.dateKey + x.start))
                .slice(0, 40)
                .map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.title} — {fmtJDate(m.dateKey)}
                  </option>
                ))}
            </select>

            <label className="mb-1.5 mt-3 block text-[13.5px] font-bold text-csoft">مراحل اجرا</label>
            {councilSteps.length > 0 && (
              <ul className="mb-2 space-y-1.5">
                {councilSteps.map((s) => (
                  <li key={s.id} className="flex items-center gap-2 rounded-xl border border-cborder bg-ccard2 px-3 py-2">
                    <button
                      onClick={() =>
                        setCouncilSteps((list) =>
                          list.map((x) => (x.id === s.id ? { ...x, done: !x.done } : x)),
                        )
                      }
                      aria-pressed={s.done}
                      aria-label={`${s.done ? "لغو انجام" : "انجام شد"}: ${s.title}`}
                      className={
                        "flex h-6 w-6 shrink-0 items-center justify-center rounded-md border text-[13px] font-bold " +
                        (s.done ? "border-csuccess bg-csuccess/15 text-csuccess" : "border-cborder text-cmuted")
                      }
                    >
                      {s.done ? "✓" : ""}
                    </button>
                    <span className={"min-w-0 flex-1 truncate text-[13.5px] " + (s.done ? "text-cmuted line-through" : "text-ctext")}>
                      {s.title}
                    </span>
                    <button
                      onClick={() => setCouncilSteps((list) => list.filter((x) => x.id !== s.id))}
                      aria-label={`حذف مرحله ${s.title}`}
                      className="shrink-0 text-[13px] text-cdanger"
                    >
                      حذف
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <div className="flex gap-2">
              <input
                value={stepDraft}
                onChange={(e) => setStepDraft(e.target.value)}
                placeholder="عنوان مرحلهٔ جدید"
                aria-label="عنوان مرحلهٔ جدید"
                className="min-w-0 flex-1 rounded-xl border border-cborder bg-ccard2 px-3 py-2.5 text-[14px] outline-none focus:border-cprimary/60"
              />
              <button
                onClick={() => {
                  const title = stepDraft.trim();
                  if (!title) return;
                  setCouncilSteps((list) => [...list, { id: `st-${Date.now()}`, title, done: false }]);
                  setStepDraft("");
                }}
                className="shrink-0 rounded-xl border border-cborder bg-ccard2 px-3 py-2 text-[13.5px] font-bold text-csoft"
              >
                افزودن
              </button>
            </div>
            <p className="mt-1.5 text-[11.5px] text-cmuted">
              با تعریف مرحله، درصد پیشرفت به‌طور خودکار از نسبت مراحل انجام‌شده محاسبه می‌شود.
            </p>

            <JalaliDatePicker
              open={pickAdopted}
              onClose={() => setPickAdopted(false)}
              value={councilAdoptedKey}
              onChange={(k) => {
                setCouncilAdoptedKey(k);
                setPickAdopted(false);
              }}
            />
          </section>
        )}
        {/* مشخصات مکاتبه — فقط برای docType=note */}
        {docType === "note" && (
          <section className="glass-card px-4 py-3.5">
            <div className="mb-2 flex items-center gap-2 text-[14.5px] font-bold">
              <FileText size={15} className="text-cprimary" />
              مشخصات مکاتبه
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label htmlFor="corr-sender" className="mb-1.5 block text-[13.5px] font-bold text-csoft">
                  فرستنده
                </label>
                <input
                  id="corr-sender"
                  value={corrSender}
                  onChange={(e) => setCorrSender(e.target.value)}
                  className="w-full rounded-xl border border-cborder bg-ccard2 px-3 py-2.5 text-[14.5px] outline-none focus:border-cprimary/60"
                />
              </div>
              <div>
                <label htmlFor="corr-receiver" className="mb-1.5 block text-[13.5px] font-bold text-csoft">
                  گیرنده
                </label>
                <input
                  id="corr-receiver"
                  value={corrReceiver}
                  onChange={(e) => setCorrReceiver(e.target.value)}
                  className="w-full rounded-xl border border-cborder bg-ccard2 px-3 py-2.5 text-[14.5px] outline-none focus:border-cprimary/60"
                />
              </div>
            </div>

            <label className="mb-1.5 mt-3 block text-[13.5px] font-bold text-csoft">نوع مکاتبه</label>
            <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="نوع مکاتبه">
              {(["incoming", "outgoing", "internal"] as CorrKind[]).map((k) => {
                const sel = corrKind === k;
                return (
                  <button
                    key={k}
                    role="radio"
                    aria-checked={sel}
                    onClick={() => setCorrKind(k)}
                    className={
                      "rounded-full border px-3.5 py-2 text-[13.5px] font-bold transition-all active:scale-95 " +
                      (sel ? "border-cprimary bg-cprimary-soft text-cprimary" : "border-cborder bg-ccard2 text-csoft")
                    }
                  >
                    {k === "incoming" ? "وارده" : k === "outgoing" ? "صادره" : "داخلی"}
                  </button>
                );
              })}
            </div>

            <button
              onClick={() => setNeedsReply((v) => !v)}
              aria-pressed={needsReply}
              className={
                "mt-3 flex w-full items-center justify-between rounded-xl border px-3.5 py-2.5 text-[14px] font-bold transition-colors " +
                (needsReply ? "border-cprimary bg-cprimary-soft text-cprimary" : "border-cborder bg-ccard2 text-csoft")
              }
            >
              نیازمند پاسخ
              <span className="text-[12.5px] font-medium">
                {needsReply ? "بله — تأخیر بر اساس مهلت پاسخ سنجیده می‌شود" : "خیر — هرگز تأخیردار محسوب نمی‌شود"}
              </span>
            </button>

            {needsReply && (
              <>
                <label className="mb-1.5 mt-3 block text-[13.5px] font-bold text-csoft">تاریخ پاسخ (اختیاری)</label>
                <button
                  onClick={() => setPickReplyDate(true)}
                  className="flex w-full items-center justify-between rounded-xl border border-cborder bg-ccard2 px-3.5 py-2.5 text-[14.5px]"
                >
                  <span className="text-cmuted">تاریخ</span>
                  <span className="num font-bold">{replyDateKey ? fmtJDate(replyDateKey) : "ثبت نشده"}</span>
                </button>

                <label htmlFor="corr-reply" className="mb-1.5 mt-3 block text-[13.5px] font-bold text-csoft">
                  شرح پاسخ (اختیاری)
                </label>
                <textarea
                  id="corr-reply"
                  value={replyNote}
                  onChange={(e) => setReplyNote(e.target.value)}
                  className="min-h-20 w-full resize-none rounded-xl border border-cborder bg-ccard2 px-3.5 py-3 text-[14.5px] leading-6 outline-none focus:border-cprimary/60"
                />
              </>
            )}

            <JalaliDatePicker
              open={pickReplyDate}
              onClose={() => setPickReplyDate(false)}
              value={replyDateKey || todayKey}
              onChange={(k) => {
                setReplyDateKey(k);
                setPickReplyDate(false);
              }}
            />
          </section>
        )}
        {/* مدیرکل مجری اصلی */}
        <section className="glass-card px-4 py-3.5">
          <label className="mb-2 flex items-center gap-2 text-[14.5px] font-bold">
            <UserCheck size={15} className="text-cprimary" />
            مدیرکل مجری اصلی (پاسخگو)
            <span className="text-cdanger" aria-hidden>*</span>
            <span className="text-[11.5px] font-bold text-cdanger">ضروری</span>
          </label>
          <button
            onClick={() => setPickMainDg(true)}
            className={
              "flex w-full items-center justify-between rounded-xl border px-3.5 py-2.5 transition-colors " +
              (mainDg
                ? "border-cprimary/50 bg-cprimary-soft"
                : errors.mainDgId
                  ? "border-cdanger/60 bg-ccard2 hover:border-cdanger/50"
                  : "border-cborder bg-ccard2 hover:border-cprimary/50")
            }
          >
            {mainDg ? (
              <span className="flex min-w-0 items-center gap-2.5">
                <Avatar name={mainDg.name} color={mainDg.color} src={mainDg.photo} size={32} />
                <span className="min-w-0 text-right">
                  {/* در انتخابگر و مقدار انتخاب‌شده فقط «عنوان سمت» نمایش داده می‌شود؛ نام شخص در جزئیات تکلیف دیده می‌شود */}
                  <span className="block truncate text-[14.5px] font-bold">{mainDg.role}</span>
                </span>
              </span>
            ) : (
              <span className="text-[14.5px] text-cmuted">انتخاب مدیرکل مجری...</span>
            )}
            <ChevronDown size={16} className="text-cmuted" />
          </button>
          {errors.mainDgId && <p className="mt-1.5 text-[11.5px] text-cdanger">{errors.mainDgId}</p>}
        </section>

        {/* ادارات کل همکار / رونوشت */}
        <section className="glass-card px-4 py-3.5">
          <label className="mb-2.5 flex items-center gap-2 text-[14.5px] font-bold">
            <UserPlus size={15} className="text-cprimary" />
            ادارات کل همکار / رونوشت
            {ccDgIds.length > 0 && (
              <span className="num rounded-full bg-cprimary-soft px-1.5 py-0.5 text-[11.5px] font-bold text-cprimary">
                {toFa(ccDgIds.length)} همکار
              </span>
            )}
          </label>
          <div className="flex flex-wrap gap-2">
            {ccCandidates.map((p) => {
              const sel = ccDgIds.includes(p.id);
              return (
                <button
                  key={p.id}
                  onClick={() => toggleCc(p.id)}
                  aria-pressed={sel}
                  className={
                    "flex items-center gap-1.5 rounded-full border py-1 pl-3 pr-1.5 text-[13px] font-bold transition-all active:scale-95 " +
                    (sel ? "border-cprimary bg-cprimary-soft text-cprimary" : "border-cborder bg-ccard2 text-csoft")
                  }
                >
                  <Avatar name={p.name} color={p.color} src={p.photo} size={22} />
                  {/* در گزینه‌ها عنوان سمت نمایش داده می‌شود؛ نام شخص لازم نیست */}
                  {p.role}
                </button>
              );
            })}
            {office && (
              <button
                onClick={() => toggleCc(office.id)}
                aria-pressed={ccDgIds.includes(office.id)}
                className={
                  "flex items-center gap-1.5 rounded-full border py-1 pl-3 pr-1.5 text-[13px] font-bold transition-all active:scale-95 " +
                  (ccDgIds.includes(office.id)
                    ? "border-cprimary bg-cprimary-soft text-cprimary"
                    : "border-cborder bg-ccard2 text-csoft")
                }
              >
                <Avatar name={office.name} color={office.color} src={office.photo} size={22} />
                دفتر
              </button>
            )}
          </div>
        </section>

        {/* درجه اهمیت */}
        <section className="glass-card px-4 py-3.5">
          <label className="mb-2.5 text-[14.5px] font-bold">درجه اهمیت:</label>
          <div className="flex flex-wrap gap-2">
            {(Object.keys(IMPORTANCE_STYLE) as Importance[]).map((k) => {
              const st = IMPORTANCE_STYLE[k];
              const sel = importance === k;
              return (
                <button
                  key={k}
                  onClick={() => setImportance(k)}
                  className={
                    "rounded-full px-3.5 py-2 text-[13.5px] font-bold transition-all active:scale-95 " +
                    (sel ? "text-white" : "")
                  }
                  style={sel ? { background: st.color } : { background: st.soft, color: st.color }}
                >
                  {st.label}
                </button>
              );
            })}
          </div>
        </section>

        {/* مهلت اقدام */}
        <section className="glass-card px-4 py-3.5">
          <label className="mb-2.5 flex items-center gap-2 text-[14.5px] font-bold">
            <CalendarClock size={15} className="text-cprimary" />
            مهلت اقدام:
            <span className="text-cdanger" aria-hidden>*</span>
          </label>
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => setPickDeadlineDate(true)}
              className={
                "num flex items-center gap-1.5 rounded-full border bg-ccard2 px-3.5 py-2.5 text-[14px] font-bold text-csoft transition-colors hover:text-cprimary " +
                (errors.deadlineDateKey
                  ? "border-cdanger/60 hover:border-cdanger/50"
                  : "border-cborder hover:border-cprimary/50")
              }
            >
              <CalendarClock size={14} className="text-cprimary" />
              {fmtJFull(deadlineDateKey)}
            </button>
            <button
              onClick={() => setPickDeadlineTime(true)}
              className="num flex items-center gap-1.5 rounded-full border border-cborder bg-ccard2 px-3.5 py-2.5 text-[14px] font-bold text-csoft transition-colors hover:border-cprimary/50 hover:text-cprimary"
            >
              <Clock size={14} className="text-cprimary" />
              ساعت {fmtTime(deadlineMin)}
            </button>
          </div>
          {errors.deadlineDateKey && <p className="mt-1.5 text-[11.5px] text-cdanger">{errors.deadlineDateKey}</p>}
        </section>

        {/* موعد پیگیری — گزینه‌های سریع بر مبنای امروز + تاریخ دلخواه */}
        <section className="glass-card px-4 py-3.5">
          <label className="mb-2.5 flex items-center gap-2 text-[14.5px] font-bold">
            <CalendarDays size={15} className="text-cprimary" />
            موعد پیگیری:
            <span className="mr-auto text-[11.5px] font-bold text-cmuted">اختیاری</span>
          </label>
          <div className="flex flex-wrap gap-2">
            {followUpQuick.map((o) => {
              const sel = followUpDateKey === o.key;
              return (
                <button
                  key={o.label}
                  onClick={() => setFollowUpDateKey(sel ? "" : o.key)}
                  aria-pressed={sel}
                  className={
                    "rounded-full border px-3.5 py-2 text-[13.5px] font-bold transition-all active:scale-95 " +
                    (sel ? "border-cprimary bg-cprimary-soft text-cprimary" : "border-cborder bg-ccard2 text-csoft")
                  }
                >
                  {o.label}
                </button>
              );
            })}
            <button
              onClick={() => setPickFollowUpDate(true)}
              aria-pressed={Boolean(followUpDateKey) && !activeFollowUpQuick}
              className={
                "num flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-[13.5px] font-bold transition-colors " +
                (followUpDateKey && !activeFollowUpQuick
                  ? "border-cprimary bg-cprimary-soft text-cprimary"
                  : "border-cborder bg-ccard2 text-csoft hover:border-cprimary/50 hover:text-cprimary")
              }
            >
              <CalendarDays size={14} className="shrink-0 text-cprimary" />
              {followUpDateKey && !activeFollowUpQuick ? `دلخواه: ${fmtJFull(followUpDateKey)}` : "تاریخ دلخواه"}
            </button>
            {followUpDateKey && (
              <button
                onClick={() => setFollowUpDateKey("")}
                className="rounded-full border border-cborder px-3 py-2 text-[13px] font-bold text-cmuted transition-colors hover:text-cdanger"
              >
                حذف
              </button>
            )}
          </div>
          <p className="mt-1.5 text-[11.5px] text-cmuted">
            گزینه‌های آماده بر مبنای «امروز» ({fmtJFull(todayKey)}) محاسبه می‌شوند؛ انتخاب تاریخ دلخواه هم باقی است.
          </p>
        </section>

        {/* شرح اقدام مورد انتظار */}
        <section className="glass-card px-4 py-3.5">
          <label className="mb-2 flex items-center gap-2 text-[14.5px] font-bold">
            <ListChecks size={15} className="text-cprimary" />
            شرح اقدام مورد انتظار معاونت
            <span className="text-cdanger" aria-hidden>*</span>
            <span className="text-[11.5px] font-bold text-cdanger">ضروری</span>
          </label>
          <textarea
            value={expectedAction}
            onChange={(e) => {
              setExpectedAction(e.target.value);
              clearError("expectedAction");
            }}
            className={
              "min-h-28 w-full resize-none rounded-2xl border bg-ccard2 px-3.5 py-3 text-[15px] leading-6 outline-none transition-colors placeholder:text-cmuted " +
              (errors.expectedAction ? "border-cdanger/60" : "border-cborder focus:border-cprimary/60")
            }
            placeholder="اقدام مشخص، خروجی مورد انتظار و محدوده پاسخگویی اداره کل مجری را شرح دهید..."
          />
          {errors.expectedAction && <p className="mt-1.5 text-[11.5px] text-cdanger">{errors.expectedAction}</p>}
        </section>
      </div>

      {/* دکمه ابلاغ ثابت */}
      <div
        className="absolute inset-x-0 bottom-0 border-t border-cborder bg-cbg/95 px-4 pt-3 backdrop-blur-xl"
        style={{ paddingBottom: "calc(env(safe-area-inset-bottom) + 14px)" }}
      >
        <button
          onClick={submit}
          disabled={!canSubmit || sending}
          className={
            "flex w-full items-center justify-center gap-2.5 rounded-2xl py-3.5 text-[16px] font-extrabold text-white transition-transform active:scale-[0.98] " +
            (canSubmit && !sending ? "bg-cprimary" : "cursor-not-allowed bg-cmuted/40")
          }
        >
          <Send size={17} className="-scale-x-100" />
          ثبت و ابلاغ دستور به کارتابل مدیران
        </button>
      </div>

      {/* برگه‌های انتخاب */}
      <JalaliDatePicker
        open={pickRegDate}
        onClose={() => setPickRegDate(false)}
        value={regDateKey}
        onChange={setRegDateKey}
      />
      <JalaliDatePicker
        open={pickDeadlineDate}
        onClose={() => setPickDeadlineDate(false)}
        value={deadlineDateKey}
        onChange={(k) => {
          setDeadlineDateKey(k);
          clearError("deadlineDateKey");
        }}
      />
      <TimePickerSheet
        open={pickDeadlineTime}
        onClose={() => setPickDeadlineTime(false)}
        value={deadlineMin}
        onChange={setDeadlineMin}
      />
      <JalaliDatePicker
        open={pickFollowUpDate}
        onClose={() => setPickFollowUpDate(false)}
        value={followUpDateKey}
        onChange={setFollowUpDateKey}
      />
      <TimePickerSheet
        open={pickOrderTime}
        onClose={() => setPickOrderTime(false)}
        value={orderMin}
        onChange={setOrderMin}
      />

      {/* انتخاب مدیرکل مجری اصلی */}
      <Sheet open={pickMainDg} onClose={() => setPickMainDg(false)} title="مدیرکل مجری اصلی (پاسخگو)">
        <div className="slim-scroll max-h-[52dvh] space-y-2 overflow-y-auto pb-2">
          {directors.map((p) => {
            const sel = p.id === mainDgId;
            return (
              <button
                key={p.id}
                onClick={() => {
                  setMainDgId(p.id);
                  setCcDgIds((ids) => ids.filter((x) => x !== p.id));
                  clearError("mainDgId");
                  setPickMainDg(false);
                }}
                className={
                  "flex w-full items-center justify-between rounded-xl border px-3.5 py-2.5 transition-colors " +
                  (sel ? "border-cprimary bg-cprimary-soft" : "border-cborder bg-ccard2 hover:border-cprimary/40")
                }
              >
                <span className="flex min-w-0 items-center gap-3">
                  <Avatar name={p.name} color={p.color} src={p.photo} size={36} />
                  <span className="min-w-0 text-right">
                    {/* در فهرست انتخاب فقط «عنوان سمت» نمایش داده می‌شود */}
                    <span className="block truncate text-[14.5px] font-bold">{p.role}</span>
                  </span>
                </span>
                <span
                  className={
                    "flex h-6 w-6 items-center justify-center rounded-full border-2 transition-colors " +
                    (sel ? "border-cprimary bg-cprimary text-white" : "border-cmuted/50 text-transparent")
                  }
                >
                  <Check size={13} />
                </span>
              </button>
            );
          })}
        </div>
      </Sheet>

      {/* برگه پیش‌نمایش پیش از ارسال */}
      <Sheet
        open={summaryOpen}
        onClose={() => {
          if (!sending) setSummaryOpen(false);
        }}
        title="پیش‌نمایش ارسال دستور"
      >
        <div className="space-y-3 pb-2">
          {/* کارت خلاصه دستور */}
          <div className="rounded-2xl border border-cborder bg-ccard2 p-4">
            <div className="mb-3 flex items-start justify-between gap-2">
              <div>
                <div className="text-[12px] font-bold text-cmuted">{DOC_TYPE_LABEL[docType]}</div>
                <div className="mt-1 text-[16px] font-extrabold leading-6">{title.trim() || "بدون موضوع"}</div>
              </div>
              <ImportanceBadge importance={importance} />
            </div>
            <div className="grid grid-cols-2 gap-2 text-[13px]">
              {field.hasNum && (
                <div className="rounded-xl bg-cbg px-3 py-2">
                  <div className="text-cmuted">{field.numLabel}</div>
                  <div className="num font-bold">{letterNo.trim() || "—"}</div>
                </div>
              )}
              <div className="rounded-xl bg-cbg px-3 py-2">
                <div className="text-cmuted">{field.dateLabel}</div>
                <div className="num font-bold leading-5">{fmtJFull(regDateKey)}</div>
              </div>
              {docType === "verbal" && (
                <div className="rounded-xl bg-cbg px-3 py-2">
                  <div className="text-cmuted">ساعت دستور</div>
                  <div className="num font-bold">{fmtTime(orderMin)}</div>
                </div>
              )}
              <div className="rounded-xl bg-cbg px-3 py-2">
                <div className="text-cmuted">مهلت پاسخ</div>
                <div className="num font-bold leading-5">{fmtJFull(deadlineDateKey)} — ساعت {fmtTime(deadlineMin)}</div>
              </div>
              {docContext.trim() && (
                <div className="rounded-xl bg-cbg px-3 py-2">
                  <div className="text-cmuted">{field.ctxLabel}</div>
                  <div className="font-bold">{docContext.trim()}</div>
                </div>
              )}
              {followUpDateKey && (
                <div className="rounded-xl bg-cbg px-3 py-2">
                  <div className="text-cmuted">پیگیری</div>
                  <div className="num font-bold leading-5">{fmtJFull(followUpDateKey)}</div>
                </div>
              )}
            </div>
          </div>

          {/* گیرنده اصلی و رونوشت */}
          <div className="rounded-2xl border border-cborder bg-ccard2 p-4">
            <div className="mb-2 flex items-center gap-2 text-[13.5px] font-extrabold">
              <UserCheck size={14} className="text-cprimary" />
              گیرنده اصلی
            </div>
            {mainDg ? (
              <div className="flex items-center gap-3">
                <Avatar name={mainDg.name} color={mainDg.color} src={mainDg.photo} size={36} />
                <div className="min-w-0">
                  {/* پیش‌نمایش هم با «عنوان سمت» — نام شخص در جزئیات تکلیف دیده می‌شود */}
                  <div className="truncate text-[14.5px] font-bold">{mainDg.role}</div>
                </div>
              </div>
            ) : (
              <div className="text-[13.5px] text-cmuted">انتخاب نشده</div>
            )}
            {ccDgIds.length > 0 && (
              <div className="mt-2 border-t border-cborder pt-2 text-[12.5px] text-cmuted">
                رونوشت:{" "}
                {ccDgIds
                  .map((id) => people.find((p) => p.id === id)?.role)
                  .filter(Boolean)
                  .join("، ")}
              </div>
            )}
          </div>

          {/* اقدام مورد انتظار */}
          <div className="rounded-2xl border border-cborder bg-ccard2 p-4">
            <div className="mb-2 flex items-center gap-2 text-[13.5px] font-extrabold">
              <ListChecks size={14} className="text-cprimary" />
              اقدام مورد انتظار
            </div>
            <p className="whitespace-pre-line text-[14px] leading-6 text-csoft">{expectedAction.trim()}</p>
          </div>

          {/* پیش‌نمایش پیام اعلان */}
          <div className="rounded-2xl border border-cprimary/30 bg-cprimary-soft p-4">
            <div className="mb-1.5 flex items-center gap-2 text-[13.5px] font-extrabold text-cprimary">
              <ShieldCheck size={14} />
              پیش‌نمایش پیام اعلان
            </div>
            <p className="text-[13.5px] leading-6 text-csoft">
              {DOC_TYPE_LABEL[docType]}: &quot;{title.trim()}&quot; — پاسخ تا {fmtJDate(deadlineDateKey)}
              {followUpDateKey ? ` (پیگیری تا ${fmtJDate(followUpDateKey)})` : ""}
              {boss ? ` — ارجاع از ${boss.name}` : ""}
            </p>
          </div>

          <button
            onClick={confirmSend}
            disabled={sending}
            className={
              "flex w-full items-center justify-center gap-2 rounded-2xl bg-cprimary py-3.5 text-[15.5px] font-extrabold text-white transition-transform active:scale-[0.98] " +
              (sending ? "cursor-not-allowed opacity-70" : "")
            }
          >
            <Send size={16} className="-scale-x-100" />
            {sending ? "در حال ثبت…" : "تایید و ابلاغ نهایی"}
          </button>
        </div>
      </Sheet>
    </div>
  );
}
