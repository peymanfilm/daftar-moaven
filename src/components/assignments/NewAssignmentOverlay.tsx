"use client";

// فرم «ثبت و ارجاع دستور جدید» — اورلی تمام‌صفحه؛ ری‌دیزاین از صفر با اسکیل UI UX Pro Max
// (نصب‌شده در .agents/skills) هم‌تراز با نسخهٔ وب:
//  - مصوبه ساده شد: «عنوان جلسه» نقش موضوع را دارد؛ مرجع تصویب = عنوان جلسه؛
//    تاریخ تصویب = تاریخ جلسه؛ متن مصوبه/رویداد مرتبط/مراحل اجرا داخل «جزئیات مصوبه» جمع‌شده
//  - مجری/رونوشت با چیپ سه‌حالته: هر لمس نقش را عوض می‌کند (مجری ← رونوشت ← بدون نقش) —
//    وضعیت در متن چیپ است نه فقط رنگ؛ هدف لمس ≥۴۲px
//  - مهلت اقدام یک باکس فشرده: گزینه‌های سریع + تاریخ/ساعت در یک ردیف
//  - خطاها: درون‌خطی زیر فیلد + خلاصهٔ خطای فوکوس‌پذیر بالای فرم (role=alert)
//  - پاریتی داده با وب: council/corr/verbal/circular ساختاریافته

import { useState, useEffect, useMemo, useRef } from "react";
import {
  CalendarClock,
  CalendarDays,
  ChevronRight,
  Clock,
  FileText,
  Gavel,
  ListChecks,
  Mic,
  Send,
  StickyNote,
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
  type Assignment,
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
import { fetchAssignmentDetail } from "@/lib/endpoints";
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

/** نقش فعلی یک نامزد در چیپ سه‌حالته */
type RoleState = "none" | "exec" | "cc";

/** برچسب‌های گزینهٔ سریع مهلت — مقصد هر گزینه نسبت به «تاریخ سند» حساب می‌شود، نه امروز */
const QUICK_DEADLINE_LABELS = ["۱ روز", "۳ روز", "۱ هفته", "۱ ماه"] as const;

/** تاریخ مقصد یک گزینهٔ سریع نسبت به تاریخ پایه (تاریخ سند/مصوبه) */
function quickDeadlineKey(label: string, base: string): string {
  switch (label) {
    case "۱ روز":
      return addDaysKey(base, 1);
    case "۳ روز":
      return addDaysKey(base, 3);
    case "۱ هفته":
      return addDaysKey(base, 7);
    default:
      // یک ماهِ تقویمی شمسی — نه ۳۰ روز ثابت؛ روزِ مازاد بر طول ماه مقصد به پایان ماه گیر می‌افتد
      return addMonthsKey(base, 1);
  }
}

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
  // عناوین جلسات پرتکرار از تنظیمات دفتر — انتخاب سریع در ثبت مصوبه (هم‌تراز با وب)
  const councilTitles = useApp((s) => s.settings.councilTitles ?? []);
  const people = usePeople();
  const directors = people.filter((p) => p.kind === "director");
  const boss = people.find((p) => p.kind === "boss");
  // کاربر جاری واقعی (ثبت‌کنندهٔ دستور) — به‌جای حدس از روی نقش «مسئول دفتر»
  const me = useMe();

  const todayKey = dateToKey(new Date());

  // منبع ویرایش — ردیف فهرست سریع‌رند است اما متن‌های سنگین سند (متن مصوبه،
  // زمینهٔ نامه، شرح ابلاغیه، ساعت دستور) را ندارد؛ جزئیات کامل واکشی و
  // یک‌بار فرم با آن بازمقداردهی می‌شود
  const storeEditing = useMemo(
    () => (editId ? assignments.find((a) => a.id === editId) : undefined),
    [assignments, editId],
  );
  const [editingFull, setEditingFull] = useState<Assignment | null>(null);
  const editing = editingFull ?? storeEditing;

  // واکشی جزئیات کامل در حالت ویرایش
  useEffect(() => {
    if (!editId) return;
    let alive = true;
    void (async () => {
      try {
        const d = await fetchAssignmentDetail(editId);
        if (alive) setEditingFull(d.assignment);
      } catch {
        // واکشی ناموفق — فرم از ردیف فهرست مقداردهی می‌شود (بدون متن‌های سنگین)
      }
    })();
    return () => {
      alive = false;
    };
  }, [editId]);

  // بازمقداردهی فرم پس از رسیدن جزئیات — یک‌بار؛ فیلدهای غایب در ردیف فهرست را هم پوشش می‌دهد
  const hydratedRef = useRef(false);
  useEffect(() => {
    const e = editingFull;
    if (!e || hydratedRef.current) return;
    hydratedRef.current = true;
    setDocType(e.docType);
    setTitle(e.title);
    setLetterNo(e.letterNo !== "—" ? e.letterNo : "");
    setRegDateKey(e.docType === "council" ? (e.council?.adoptedDateKey ?? e.regDateKey) : e.regDateKey);
    setMainDgIds(e.mainDgIds?.length ? e.mainDgIds : [e.mainDgId]);
    setCcDgIds(e.ccDgIds ?? []);
    setImportance(e.importance);
    setDeadlineDateKey(e.deadlineDateKey);
    setQuickDeadline(null);
    setDeadlineMin(e.deadlineMin);
    setFollowUpDateKey(e.followUpDateKey ?? e.deadlineDateKey);
    setExpectedAction(e.expectedAction);
    setDocContext(e.docContext ?? "");
    setOrderMin(e.orderMin ?? 10 * 60);
    setCorrSender(e.corr?.sender ?? "");
    setCorrReceiver(e.corr?.receiver ?? "");
    setCorrKind((e.corr?.corrKind ?? "incoming") as CorrKind);
    setNeedsReply(e.corr?.needsReply ?? false);
    setReplyNote(e.corr?.replyNote ?? "");
    setReplyDateKey(e.corr?.replyDateKey ?? "");
    setCouncilText(e.council?.text ?? "");
    setCouncilMeetingId(e.council?.meetingId ?? "");
    setCouncilPlanTitle(e.council?.planTitle ?? "");
    setCouncilSteps(e.council?.steps ?? []);
    setNeedsAction(e.circular?.needsAction ?? true);
  }, [editingFull]);

  const [docType, setDocType] = useState<DocType>(editing?.docType ?? initialDocType ?? "note");
  const [title, setTitle] = useState(editing?.title ?? "");
  const [letterNo, setLetterNo] = useState(editing && editing.letterNo !== "—" ? editing.letterNo : "");
  // تاریخ ثبت — در مصوبه «تاریخ جلسه» است؛ ویرایش دادهٔ قدیمی از تاریخ تصویب شروع می‌شود
  const [regDateKey, setRegDateKey] = useState(
    editing
      ? editing.docType === "council"
        ? (editing.council?.adoptedDateKey ?? editing.regDateKey)
        : editing.regDateKey
      : todayKey,
  );
  // مجریان چندگانه (مدیرکل‌ها + دفتر) — دادهٔ قدیمی تک‌مجری به‌صورت فهرست یک‌عضوی بارگذاری می‌شود
  const [mainDgIds, setMainDgIds] = useState<string[]>(
    editing?.mainDgIds?.length ? editing.mainDgIds : editing ? [editing.mainDgId] : [],
  );
  const [ccDgIds, setCcDgIds] = useState<string[]>(editing?.ccDgIds ?? []);
  const [importance, setImportance] = useState<Importance>(editing?.importance ?? "normal");
  // مهلت پیش‌فرض = یک هفته بعد از تاریخ سند؛ گزینهٔ سریعِ فعال «چسبنده» است و
  // با تغییر تاریخ سند، مهلت هم خودکار جابه‌جا می‌شود. در ویرایش، offset اولیه نداریم.
  const [deadlineDateKey, setDeadlineDateKey] = useState(editing?.deadlineDateKey ?? addDaysKey(todayKey, 7));
  const [quickDeadline, setQuickDeadline] = useState<string | null>(editing ? null : "۱ هفته");
  const [deadlineMin, setDeadlineMin] = useState(editing?.deadlineMin ?? 12 * 60);
  // موعد پیگیری همان تاریخ مهلت است (یک باکس کاری) — دادهٔ قدیمی با موعد متفاوت تا تغییر بعدی حفظ می‌شود
  const [followUpDateKey, setFollowUpDateKey] = useState(editing?.followUpDateKey ?? addDaysKey(todayKey, 7));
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

  // مشخصات اختیاری مصوبه (فقط docType=council) — داخل «جزئیات مصوبه» جمع‌شده
  // مرجع تصویب = عنوان جلسه (docContext) و تاریخ تصویب = تاریخ جلسه (regDateKey)؛ فیلد جداگانه ندارند
  const [councilText, setCouncilText] = useState(editing?.council?.text ?? "");
  // موضوع مصوبه — گزینهٔ جدید؛ اگر پر شود عنوان تکلیف در کارتابل همین موضوع می‌شود
  const [councilSubject, setCouncilSubject] = useState(editing?.council?.subject ?? "");
  const [councilMeetingId, setCouncilMeetingId] = useState(editing?.council?.meetingId ?? "");
  // طرح مرتبط با مصوبه — آزاد؛ طرح‌های ثبت‌نشده در هیچ پروژه‌ای هم همین‌جا ثبت و در تب «طرح‌ها» دیده می‌شوند
  const [councilPlanTitle, setCouncilPlanTitle] = useState(editing?.council?.planTitle ?? "");
  const [councilSteps, setCouncilSteps] = useState<CouncilStep[]>(editing?.council?.steps ?? []);
  const [stepDraft, setStepDraft] = useState("");
  // ابلاغیهٔ اقدام‌دار (فقط docType=memo) — اطلاع‌رسانی هرگز تأخیردار نیست
  const [needsAction, setNeedsAction] = useState(editing?.circular?.needsAction ?? true);
  // طرح ابلاغیه — برخی ابلاغیه‌ها نیازمند تدوین/اجرای طرح با فازبندی‌اند؛
  // پس از ثبت، مراحل از صفحهٔ جزئیات توسط هر مدیرکل مجری قابل نگارش است
  const [memoPlan, setMemoPlan] = useState((editing?.circular?.steps?.length ?? 0) > 0);
  const [memoPlanTitle, setMemoPlanTitle] = useState(editing?.circular?.planTitle ?? "");
  const [memoSteps, setMemoSteps] = useState<CouncilStep[]>(editing?.circular?.steps ?? []);
  const [memoStepDraft, setMemoStepDraft] = useState("");

  const [pickRegDate, setPickRegDate] = useState(false);
  const [pickDeadlineDate, setPickDeadlineDate] = useState(false);
  const [pickDeadlineTime, setPickDeadlineTime] = useState(false);
  const [pickOrderTime, setPickOrderTime] = useState(false);
  const [summaryOpen, setSummaryOpen] = useState(false);

  // خطاهای درون‌خطی هر فیلد (نمایش زیر همان فیلد به‌جای toast) + خلاصهٔ فوکوس‌پذیر + محافظ ثبت دوگانه
  const [errors, setErrors] = useState<Record<string, string>>({});
  const errorSummaryRef = useRef<HTMLDivElement>(null);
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

  const isCouncil = docType === "council";
  // عنوان نهایی تکلیف — در مصوبه: موضوع مصوبه اگر پر باشد، وگرنه عنوان جلسه (رفتار پیشین)
  const finalTitle = isCouncil ? councilSubject.trim() || docContext.trim() : title.trim();

  // مجری نخست (سازگاری: برچسب‌های قدیمی و دستور شفاهی)
  const leadExecutor = people.find((p) => p.id === mainDgIds[0]);
  // گزینهٔ «دفتر» به موجودیت واقعی متصل است: کاربر مسئول دفتر معاونت — مجری یا رونوشت
  const office = people.find((p) => p.kind === "secretary");
  // نامندهای بخش مشترک «مجری و رونوشت» — مدیرکل‌های فعال + دفتر
  const candidates = [
    ...directors.map((p) => ({ id: p.id, label: p.role, avatarName: p.name, photo: p.photo, color: p.color })),
    ...(office ? [{ id: office.id, label: "دفتر", avatarName: office.name, photo: office.photo, color: office.color }] : []),
  ];
  const candidateById = new Map(candidates.map((c) => [c.id, c]));
  const execLabels = mainDgIds.map((id) => candidateById.get(id)?.label ?? "—");
  // گزینه‌های سریع مهلت — مبنای محاسبه «تاریخ سند» است نه امروز (مثلاً ۳ روز بعد از روز مصوبه)
  const deadlineQuick = QUICK_DEADLINE_LABELS.map((label) => ({
    label,
    key: quickDeadlineKey(label, regDateKey),
  }));
  const field = DOC_FIELD[docType];
  const TypeIcon = DOC_TYPES.find((d) => d.key === docType)?.icon ?? FileText;

  /** چرخش نقش چیپ سه‌حالته: بدون نقش ← مجری ← رونوشت ← بدون نقش */
  const cycleRole = (id: string) => {
    const isExec = mainDgIds.includes(id);
    const isCc = ccDgIds.includes(id);
    if (!isExec && !isCc) {
      setMainDgIds((ids) => [...ids, id]);
      clearError("mainDgIds");
    } else if (isExec) {
      setMainDgIds((ids) => ids.filter((x) => x !== id));
      setCcDgIds((ids) => (ids.includes(id) ? ids : [...ids, id]));
    } else {
      setCcDgIds((ids) => ids.filter((x) => x !== id));
    }
  };
  const roleStateOf = (id: string): RoleState =>
    mainDgIds.includes(id) ? "exec" : ccDgIds.includes(id) ? "cc" : "none";

  /** گزینهٔ سریع مهلت — نسبت به تاریخ سند محاسبه می‌شود؛ انتخاب گزینه «چسبنده» است و
   * با تغییر تاریخ سند، مهلت و موعد پیگیری خودکار جابه‌جا می‌شوند.
   * لمس دوبارهٔ همان گزینه انتخاب را برمی‌دارد. */
  const applyQuickDeadline = (label: string) => {
    if (quickDeadline === label) {
      setQuickDeadline(null);
      return;
    }
    const key = quickDeadlineKey(label, regDateKey);
    setQuickDeadline(label);
    setDeadlineDateKey(key);
    setFollowUpDateKey(key);
    clearError("deadlineDateKey");
  };

  const submit = () => {
    // اعتبارسنجی درون‌خطی — پیام خطا زیر همان فیلد + خلاصهٔ فوکوس‌پذیر بالای فرم
    const next: Record<string, string> = {};
    if (isCouncil ? !docContext.trim() : !title.trim()) {
      next[isCouncil ? "docContext" : "title"] = isCouncil ? "عنوان جلسه را وارد کنید" : "موضوع را وارد کنید";
    }
    if (mainDgIds.length === 0) next.mainDgIds = "حداقل یک مجری انتخاب کنید";
    if (!expectedAction.trim()) next.expectedAction = "شرح اقدام مورد انتظار را وارد کنید";
    if (!deadlineDateKey) next.deadlineDateKey = "مهلت اقدام را انتخاب کنید";
    setErrors(next);
    if (Object.keys(next).length > 0) {
      requestAnimationFrame(() => errorSummaryRef.current?.focus());
      return;
    }
    setSummaryOpen(true);
  };

  const canSubmit = Boolean(
    finalTitle && mainDgIds.length > 0 && expectedAction.trim(),
  );

  const sendNow = async () => {
    const input: NewAssignmentInput = {
      docType,
      letterNo: DOC_FIELD[docType].hasNum ? letterNo.trim() || "—" : "—",
      regDateKey,
      // مصوبه: موضوع مصوبه اگر پر باشد عنوان تکلیف است؛ وگرنه عنوان جلسه (رفتار پیشین)
      title: finalTitle || DOC_TYPE_LABEL.council,
      mainDgIds,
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
              receiverLabel: execLabels.join("، ") || (leadExecutor?.name ?? "—"),
              receiverPersonId: mainDgIds[0],
              registrantPersonId: me?.id,
              issueDateKey: regDateKey,
              issueTime: orderMin,
              ...(docContext.trim() ? { executionResult: undefined } : {}),
            } satisfies VerbalInfo,
          }
        : {}),
      ...(isCouncil
        ? {
            council: {
              // موضوع مصوبه — اختیاری؛ اگر پر شود عنوان کارتابل همین است
              ...(councilSubject.trim() ? { subject: councilSubject.trim() } : {}),
              text: councilText.trim(),
              // تاریخ تصویب همان تاریخ جلسه؛ مرجع تصویب همان عنوان جلسه — یک مفهوم، یک فیلد
              adoptedDateKey: regDateKey,
              authority: docContext.trim(),
              ...(councilMeetingId ? { meetingId: councilMeetingId } : {}),
              ...(councilPlanTitle.trim() ? { planTitle: councilPlanTitle.trim() } : {}),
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
      // در ویرایش ابلاغیه، شیء circular ارسال نمی‌شود — سرور با دریافت آن گیرندگان را
      // بازنشانی می‌کند و وضعیت رسیدِ هر نفر (ack) از بین می‌رود؛ needsAction قدیمی می‌ماند
      ...(!editing && docType === "memo"
        ? {
            circular: {
              description: title.trim(),
              publishDateKey: regDateKey,
              source: docContext.trim() || "دبیرخانه معاونت",
              needsAction,
              ...(memoPlan && memoPlanTitle.trim() ? { planTitle: memoPlanTitle.trim() } : {}),
              ...(memoPlan ? { steps: memoSteps } : {}),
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
      toast.success("تغییرات دستور ذخیره شد", { description: finalTitle });
    } else {
      toast.success("دستور به کارتابل مدیرکل ابلاغ شد", {
        description: finalTitle,
      });
      if (mainDgIds.length > 0) {
        pushNotif({
          kind: "info",
          title: "دستور جدید ابلاغ شد",
          body: `${DOC_TYPE_LABEL[docType]}: "${finalTitle}" — پاسخ تا ${fmtJDate(deadlineDateKey)}${followUpDateKey ? ` (پیگیری تا ${fmtJDate(followUpDateKey)})` : ""}`,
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
        {/* خلاصهٔ خطای فوکوس‌پذیر — مکمل خطاهای درون‌خطی (اسکیل UX: Focusable Error Summary) */}
        {Object.keys(errors).length > 0 && (
          <div
            ref={errorSummaryRef}
            tabIndex={-1}
            role="alert"
            className="rounded-2xl border border-cdanger/50 bg-cdanger/5 px-4 py-3 outline-none"
          >
            <p className="text-[13.5px] font-extrabold text-cdanger">ثبت دستور ناقص است:</p>
            <ul className="mt-1 space-y-0.5">
              {Object.entries(errors).map(([k, msg]) => (
                <li key={k} className="text-[12.5px] font-bold text-cdanger">
                  {msg}
                </li>
              ))}
            </ul>
          </div>
        )}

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
                    clearError("docContext");
                    clearError("title");
                  }}
                  className={
                    "flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-[13.5px] font-bold transition-all active:scale-95 " +
                    (sel
                      ? "border-cprimary bg-cprimary-soft text-cprimary"
                      : "border-cborder bg-ccard2 text-csoft")
                  }
                >
                  <Icon size={14} aria-hidden />
                  {DOC_TYPE_LABEL[t.key]}
                </button>
              );
            })}
          </div>
        </section>

        {/* موضوع — در مصوبه «عنوان جلسه» نقش موضوع را دارد */}
        <section className="glass-card px-4 py-3.5">
          <label
            htmlFor={isCouncil ? "f-context" : "f-title"}
            className="mb-2 flex items-center gap-2 text-[14.5px] font-bold"
          >
            <TypeIcon size={15} className="text-cprimary" aria-hidden />
            {isCouncil ? "عنوان جلسه" : "موضوع"}
            <span className="text-cdanger" aria-hidden>*</span>
            <span className="text-[11.5px] font-bold text-cdanger">ضروری</span>
          </label>
          {isCouncil && councilTitles.length > 0 && (
            <div className="mb-2 flex flex-wrap gap-2" role="group" aria-label="عناوین جلسات پرتکرار">
              {councilTitles.map((t) => (
                <button
                  key={t}
                  onClick={() => {
                    setDocContext(docContext === t ? "" : t);
                    clearError("docContext");
                  }}
                  aria-pressed={docContext === t}
                  className={
                    "min-h-[38px] max-w-full truncate rounded-full border px-3.5 py-2 text-[13.5px] font-bold transition-all active:scale-95 " +
                    (docContext === t
                      ? "border-cprimary bg-cprimary-soft text-cprimary"
                      : "border-cborder bg-ccard2 text-csoft")
                  }
                >
                  {docContext === t ? "✓ " : ""}
                  {t}
                </button>
              ))}
            </div>
          )}
          <input
            id={isCouncil ? "f-context" : "f-title"}
            value={isCouncil ? docContext : title}
            onChange={(e) => {
              if (isCouncil) {
                setDocContext(e.target.value);
                clearError("docContext");
              } else {
                setTitle(e.target.value);
                clearError("title");
              }
            }}
            aria-invalid={Boolean(isCouncil ? errors.docContext : errors.title)}
            aria-describedby={isCouncil ? (errors.docContext ? "err-context" : undefined) : errors.title ? "err-title" : undefined}
            className={
              "w-full rounded-xl border bg-ccard2 px-3.5 py-3 text-[15.5px] font-semibold outline-none transition-colors placeholder:text-cmuted " +
              ((isCouncil ? errors.docContext : errors.title) ? "border-cdanger/60" : "border-cborder focus:border-cprimary/60")
            }
            placeholder={isCouncil ? field.ctxPlaceholder : "مثال: بررسی فرآیند ارتقای رتبه کارکنان"}
          />
          {(isCouncil ? errors.docContext : errors.title) && (
            <p
              id={isCouncil ? "err-context" : "err-title"}
              role="alert"
              className="mt-1.5 text-[11.5px] font-bold text-cdanger"
            >
              {isCouncil ? errors.docContext : errors.title}
            </p>
          )}
          {isCouncil && (
            <p className="mt-1.5 text-[11.5px] text-cmuted">
              عناوین پرتکرار در «تنظیمات دفتر ← عناوین جلسات» مدیریت می‌شود.
            </p>
          )}
        </section>

        {/* مشخصات اختصاصی هر نوع سند — شماره/تاریخ/ساعت */}
        <section className="glass-card px-4 py-3.5">
          <label className="mb-2 flex items-center gap-2 text-[14.5px] font-bold">
            <TypeIcon size={15} className="text-cprimary" aria-hidden />
            مشخصات {DOC_TYPE_LABEL[docType]}
          </label>
          {field.hasNum ? (
            <div className="flex items-stretch overflow-hidden rounded-xl border border-cborder bg-ccard2">
              <input
                value={letterNo}
                onChange={(e) => setLetterNo(e.target.value)}
                aria-label={`${field.numLabel} (اختیاری)`}
                className="num min-w-0 flex-[1] bg-transparent px-3 py-3 text-[15px] font-semibold outline-none placeholder:text-cmuted"
                placeholder={field.numPlaceholder}
              />
              <span className="h-7 w-px shrink-0 bg-cborder" aria-hidden />
              <button
                onClick={() => setPickRegDate(true)}
                className="flex min-w-0 flex-[2] items-center justify-center gap-1.5 px-2 py-3 text-[13px] font-bold text-csoft transition-colors hover:text-cprimary"
                aria-label={field.dateLabel}
              >
                <CalendarDays size={14} className="shrink-0 text-cprimary" aria-hidden />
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
                <CalendarDays size={14} className="text-cprimary" aria-hidden />
                {fmtJFull(regDateKey)}
              </button>
              <button
                onClick={() => setPickOrderTime(true)}
                className="num flex items-center gap-1.5 rounded-full border border-cborder bg-ccard2 px-3.5 py-2.5 text-[14px] font-bold text-csoft transition-colors hover:border-cprimary/50 hover:text-cprimary"
              >
                <Clock size={14} className="text-cprimary" aria-hidden />
                ساعت {fmtTime(orderMin)}
              </button>
            </div>
          )}
          <p className="mt-1.5 text-[11.5px] text-cmuted">{field.hint}</p>

          {/* زمینهٔ اختصاصی — برای مصوبه عنوان جلسه بالاتر آمده و اینجا تکرار نمی‌شود */}
          {field.ctxLabel && !isCouncil && (
            <>
              <label htmlFor="f-ctx" className="mb-1.5 mt-3 block text-[13.5px] font-bold text-csoft">
                {field.ctxLabel} <span className="text-[11px] font-bold text-cmuted">(اختیاری)</span>
              </label>
              {field.ctxOptions ? (
                <div className="flex flex-wrap gap-2">
                  {field.ctxOptions.map((opt) => {
                    const sel = docContext === opt;
                    return (
                      <button
                        key={opt}
                        onClick={() => setDocContext(sel ? "" : opt)}
                        aria-pressed={sel}
                        className={
                          "min-h-[38px] rounded-full border px-3.5 py-2 text-[13.5px] font-bold transition-all active:scale-95 " +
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
                  id="f-ctx"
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
              <FileText size={15} className="text-cprimary" aria-hidden />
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

            {/* طرح ابلاغیه — برخی ابلاغیه‌ها نیازمند تدوین/اجرای طرح با مراحل (فازبندی) است */}
            <div className="mt-3 border-t border-cborder/60 pt-3">
              <button
                onClick={() => setMemoPlan((v) => !v)}
                aria-pressed={memoPlan}
                className={
                  "flex w-full items-start justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-right text-[14px] font-bold transition-colors " +
                  (memoPlan ? "border-cprimary bg-cprimary-soft text-cprimary" : "border-cborder bg-ccard2 text-csoft")
                }
              >
                <span>نیازمند تدوین/اجرای طرح</span>
                <span className="text-[12.5px] font-medium leading-5">
                  {memoPlan
                    ? "بله — فازبندی طرح تعریف می‌شود و پیشرفت از مراحل محاسبه می‌شود"
                    : "خیر — ابلاغیه بدون طرح پیگیری می‌شود"}
                </span>
              </button>

              {memoPlan && (
                <div className="mt-2.5 space-y-2.5">
                  {!editing && (
                    <>
                      <input
                        value={memoPlanTitle}
                        onChange={(e) => setMemoPlanTitle(e.target.value)}
                        placeholder="عنوان طرح (اختیاری — مثال: سامانه‌سازی ثبت درخواست‌ها)"
                        aria-label="عنوان طرح ابلاغیه"
                        className="w-full rounded-xl border border-cborder bg-ccard2 px-3.5 py-2.5 text-[14px] outline-none focus:border-cprimary/60"
                      />
                      {memoSteps.length > 0 && (
                        <ul className="space-y-1.5">
                          {memoSteps.map((s) => (
                            <li key={s.id} className="flex items-center gap-2 rounded-xl border border-cborder bg-ccard2 px-3 py-2">
                              <span
                                aria-hidden
                                className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-cborder text-[12px] font-bold text-cmuted num"
                              >
                                {toFa(memoSteps.indexOf(s) + 1)}
                              </span>
                              <span className="min-w-0 flex-1 truncate text-[13.5px] text-ctext">{s.title}</span>
                              <button
                                onClick={() => setMemoSteps((list) => list.filter((x) => x.id !== s.id))}
                                aria-label={`حذف مرحله ${s.title}`}
                                className="shrink-0 text-[13px] font-bold text-cdanger"
                              >
                                حذف
                              </button>
                            </li>
                          ))}
                        </ul>
                      )}
                      <div className="flex gap-2">
                        <input
                          value={memoStepDraft}
                          onChange={(e) => setMemoStepDraft(e.target.value)}
                          placeholder="عنوان مرحلهٔ جدید"
                          aria-label="عنوان مرحلهٔ جدید طرح"
                          className="min-w-0 flex-1 rounded-xl border border-cborder bg-ccard2 px-3 py-2.5 text-[14px] outline-none focus:border-cprimary/60"
                        />
                        <button
                          onClick={() => {
                            const t = memoStepDraft.trim();
                            if (!t) return;
                            setMemoSteps((list) => [...list, { id: `st-${Date.now()}`, title: t, done: false }]);
                            setMemoStepDraft("");
                          }}
                          className="min-h-[42px] shrink-0 rounded-xl border border-cborder bg-ccard2 px-3 py-2 text-[13.5px] font-bold text-csoft"
                          aria-label="افزودن مرحلهٔ طرح"
                        >
                          افزودن
                        </button>
                      </div>
                      <p className="text-[11.5px] leading-4 text-cmuted">
                        مراحل طرح را تعریف کنید؛ هر مدیرکلِ مجری می‌تواند پس از ابلاغ، مراحل را در صفحهٔ جزئیات بنویسد و
                        وضعیت انجام هر مرحله را ثبت کند. پیشرفت تکلیف از نسبت مراحل انجام‌شده محاسبه می‌شود.
                      </p>
                    </>
                  )}
                  {editing && (
                    <>
                      {memoSteps.length > 0 && (
                        <ul className="space-y-1.5">
                          {memoSteps.map((s) => (
                            <li key={s.id} className="flex items-center gap-2 rounded-xl border border-cborder bg-ccard2 px-3 py-2">
                              <span
                                aria-hidden
                                className={
                                  "flex h-6 w-6 shrink-0 items-center justify-center rounded-md border text-[13px] font-bold " +
                                  (s.done ? "border-csuccess bg-csuccess/15 text-csuccess" : "border-cborder text-cmuted")
                                }
                              >
                                {s.done ? "✓" : ""}
                              </span>
                              <span className={"min-w-0 flex-1 truncate text-[13.5px] " + (s.done ? "text-cmuted line-through" : "text-ctext")}>
                                {s.title}
                              </span>
                            </li>
                          ))}
                        </ul>
                      )}
                      <p className="text-[11.5px] leading-4 text-cmuted">
                        در ویرایش، مراحل طرح از صفحهٔ جزئیات تکلیف ویرایش می‌شود تا رسیدِ گیرندگان ابلاغیه بازنشانه نشود.
                      </p>
                    </>
                  )}
                </div>
              )}
            </div>
          </section>
        )}

        {/* جزئیات مصوبه — اختیاری و جمع‌شده تا فرم اصلی کوتاه بماند */}
        {docType === "council" && (
          <details className="group glass-card px-4 py-3.5">
            <summary className="flex cursor-pointer list-none items-center justify-between text-[14px] font-extrabold [&::-webkit-details-marker]:hidden">
              <span className="flex items-center gap-2">
                <FileText size={15} className="text-cprimary" aria-hidden />
                جزئیات مصوبه (اختیاری)
              </span>
              <span className="text-cmuted transition-transform group-open:rotate-180" aria-hidden>
                ▾
              </span>
            </summary>

            <div className="mt-3 space-y-3 border-t border-cborder/60 pt-3">
              <div>
                <label htmlFor="council-subject" className="mb-1.5 block text-[13.5px] font-bold text-csoft">
                  موضوع مصوبه
                </label>
                <input
                  id="council-subject"
                  value={councilSubject}
                  onChange={(e) => setCouncilSubject(e.target.value)}
                  className="w-full rounded-xl border border-cborder bg-ccard2 px-3.5 py-3 text-[14.5px] outline-none focus:border-cprimary/60"
                  placeholder="مثال: سامانه‌سازی فرآیند درخواست‌های پژوهشی"
                />
                <p className="mt-1 text-[11.5px] leading-4 text-cmuted">
                  اختیاری — اگر پر شود، عنوان تکلیف در کارتابل و فهرست‌ها همین موضوع می‌شود و عنوان جلسه در «زمینهٔ سند» می‌ماند.
                </p>
              </div>

              <div>
                <label htmlFor="council-text" className="mb-1.5 block text-[13.5px] font-bold text-csoft">
                  متن مصوبه
                </label>
                <textarea
                  id="council-text"
                  value={councilText}
                  onChange={(e) => setCouncilText(e.target.value)}
                  className="min-h-24 w-full resize-none rounded-xl border border-cborder bg-ccard2 px-3.5 py-3 text-[14.5px] leading-6 outline-none focus:border-cprimary/60"
                  placeholder="متن کامل مصوبه — بعداً هم از جزئیات تکلیف قابل ثبت است"
                />
              </div>

              <div>
                <label htmlFor="council-meeting" className="mb-1.5 block text-[13.5px] font-bold text-csoft">
                  رویداد مرتبط (اختیاری)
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
              </div>

              <div>
                <label className="mb-1.5 block text-[13.5px] font-bold text-csoft">طرح مرتبط</label>
                <input
                  value={councilPlanTitle}
                  onChange={(e) => setCouncilPlanTitle(e.target.value)}
                  placeholder="مثال: طرح توسعه فضای سبز شهری"
                  aria-label="نام طرح مرتبط با مصوبه"
                  list="plan-title-options"
                  className="w-full rounded-xl border border-cborder bg-ccard2 px-3 py-2.5 text-[14px] outline-none focus:border-cprimary/60"
                />
                {/* پیشنهاد طرح‌ها — طرح‌هایی که قبلاً در تکالیف آمده‌اند، حتی اگر پروژهٔ رسمی نداشته باشند */}
                <datalist id="plan-title-options">
                  {[...new Set(assignments.map((a) => a.council?.planTitle).filter((x): x is string => Boolean(x)))].map((t) => (
                    <option key={t} value={t} />
                  ))}
                </datalist>
                <p className="mt-1 text-[11.5px] leading-4 text-cmuted">
                  اگر طرح در سامانه ثبت نشده باشد، همین‌جا با تایپ آزاد ثبت می‌شود و در تب «طرح‌ها» پنجرهٔ مصوبات دیده می‌شود.
                </p>
              </div>

              <div>
                <label className="mb-1.5 block text-[13.5px] font-bold text-csoft">فازبندی طرح — مراحل اجرا</label>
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
                          className="shrink-0 text-[13px] font-bold text-cdanger"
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
                      const t = stepDraft.trim();
                      if (!t) return;
                      setCouncilSteps((list) => [...list, { id: `st-${Date.now()}`, title: t, done: false }]);
                      setStepDraft("");
                    }}
                    className="min-h-[42px] shrink-0 rounded-xl border border-cborder bg-ccard2 px-3 py-2 text-[13.5px] font-bold text-csoft"
                    aria-label="افزودن مرحله"
                  >
                    افزودن
                  </button>
                </div>
                <p className="mt-1.5 text-[11.5px] text-cmuted">
                  فازهای اجرای طرح را همین‌جا تعریف کنید؛ درصد پیشرفت از نسبت فازهای انجام‌شده محاسبه می‌شود.
                </p>
              </div>
            </div>
          </details>
        )}

        {/* مشخصات مکاتبه — فقط برای docType=note */}
        {docType === "note" && (
          <section className="glass-card px-4 py-3.5">
            <div className="mb-2 flex items-center gap-2 text-[14.5px] font-bold">
              <FileText size={15} className="text-cprimary" aria-hidden />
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
                      "min-h-[38px] rounded-full border px-3.5 py-2 text-[13.5px] font-bold transition-all active:scale-95 " +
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

        {/* مجری و رونوشت — چیپ سه‌حالته: هر لمس نقش را عوض می‌کند */}
        <section className="glass-card px-4 py-3.5">
          <div className="mb-2.5 flex items-center justify-between">
            <label className="flex items-center gap-2 text-[14.5px] font-bold">
              <UserCheck size={15} className="text-cprimary" aria-hidden />
              مجری و رونوشت
              <span className="text-cdanger" aria-hidden>*</span>
              <span className="text-[11.5px] font-bold text-cdanger">ضروری</span>
            </label>
            <span className="num text-[11.5px] font-bold text-cmuted">
              مجری: {toFa(mainDgIds.length)} · رونوشت: {toFa(ccDgIds.length)}
            </span>
          </div>
          <p className="mb-2 text-[11.5px] leading-4 text-cmuted">
            هر اداره کل با یک لمس نقش می‌گیرد: مجری ← رونوشت ← بدون نقش. «دفتر» هم می‌تواند مجری باشد.
          </p>
          <div className="flex flex-wrap gap-2">
            {candidates.map((c) => {
              const state = roleStateOf(c.id);
              const cls =
                state === "exec"
                  ? "border-cprimary bg-cprimary text-white"
                  : state === "cc"
                    ? "border-cprimary/40 bg-cprimary-soft text-cprimary"
                    : "border-cborder bg-ccard2 text-csoft";
              const text = state === "exec" ? `مجری: ${c.label}` : state === "cc" ? `رونوشت: ${c.label}` : c.label;
              const stateLabel = state === "exec" ? "مجری" : state === "cc" ? "رونوشت" : "بدون نقش";
              return (
                <button
                  key={c.id}
                  onClick={() => cycleRole(c.id)}
                  aria-label={`${c.label} — نقش فعلی: ${stateLabel}؛ با لمس، نقش بعدی اعمال می‌شود`}
                  title={stateLabel}
                  className={
                    "flex min-h-[42px] max-w-full items-center gap-2 rounded-full border px-3 py-1.5 text-[12.5px] font-bold transition-all active:scale-95 " +
                    cls
                  }
                >
                  <Avatar name={c.avatarName} color={c.color} src={c.photo} size={22} />
                  <span className="truncate">{text}</span>
                </button>
              );
            })}
          </div>
          {errors.mainDgIds && (
            <p role="alert" className="mt-1.5 text-[11.5px] font-bold text-cdanger">
              {errors.mainDgIds}
            </p>
          )}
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
                  aria-pressed={sel}
                  className={
                    "min-h-[40px] rounded-full px-3.5 py-2 text-[13.5px] font-bold transition-all active:scale-95 " +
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

        {/* مهلت اقدام — یک باکس فشرده: گزینه‌های سریع + تاریخ/ساعت در یک ردیف */}
        <section className="glass-card px-4 py-3.5">
          <div className="mb-2.5 flex items-center gap-2 text-[14.5px] font-bold">
            <CalendarClock size={15} className="text-cprimary" aria-hidden />
            مهلت اقدام
            <span className="text-cdanger" aria-hidden>*</span>
          </div>
          <div className="flex flex-wrap gap-2" role="group" aria-label="گزینه‌های سریع مهلت">
            {deadlineQuick.map((o) => {
              const sel = quickDeadline === o.label;
              return (
                <button
                  key={o.label}
                  onClick={() => applyQuickDeadline(o.label)}
                  aria-pressed={sel}
                  className={
                    "min-h-[38px] rounded-full border px-3.5 py-2 text-[13.5px] font-bold transition-all active:scale-95 " +
                    (sel ? "border-cprimary bg-cprimary-soft text-cprimary" : "border-cborder bg-ccard2 text-csoft")
                  }
                >
                  {o.label}
                </button>
              );
            })}
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-2">
            <button
              onClick={() => setPickDeadlineDate(true)}
              className={
                "num flex items-center gap-1.5 rounded-full border bg-ccard2 px-3.5 py-2.5 text-[14px] font-bold text-csoft transition-colors hover:text-cprimary " +
                (errors.deadlineDateKey
                  ? "border-cdanger/60 hover:border-cdanger/50"
                  : "border-cborder hover:border-cprimary/50")
              }
              aria-invalid={Boolean(errors.deadlineDateKey)}
            >
              <CalendarClock size={14} className="text-cprimary" aria-hidden />
              {fmtJFull(deadlineDateKey)}
            </button>
            <button
              onClick={() => setPickDeadlineTime(true)}
              className="num flex items-center gap-1.5 rounded-full border border-cborder bg-ccard2 px-3.5 py-2.5 text-[14px] font-bold text-csoft transition-colors hover:border-cprimary/50 hover:text-cprimary"
            >
              <Clock size={14} className="text-cprimary" aria-hidden />
              ساعت {fmtTime(deadlineMin)}
            </button>
          </div>
          {errors.deadlineDateKey && (
            <p role="alert" className="mt-1.5 text-[11.5px] font-bold text-cdanger">
              {errors.deadlineDateKey}
            </p>
          )}
          <p className="mt-1.5 text-[11.5px] leading-4 text-cmuted">
            گزینه‌های سریع نسبت به تاریخ سند محاسبه می‌شوند؛ موعد پیگیری همان تاریخ مهلت است.
          </p>
        </section>

        {/* شرح اقدام مورد انتظار */}
        <section className="glass-card px-4 py-3.5">
          <label htmlFor="f-action" className="mb-2 flex items-center gap-2 text-[14.5px] font-bold">
            <ListChecks size={15} className="text-cprimary" aria-hidden />
            شرح اقدام مورد انتظار معاونت
            <span className="text-cdanger" aria-hidden>*</span>
            <span className="text-[11.5px] font-bold text-cdanger">ضروری</span>
          </label>
          <textarea
            id="f-action"
            value={expectedAction}
            onChange={(e) => {
              setExpectedAction(e.target.value);
              clearError("expectedAction");
            }}
            aria-invalid={Boolean(errors.expectedAction)}
            aria-describedby={errors.expectedAction ? "err-action" : undefined}
            className={
              "min-h-28 w-full resize-none rounded-2xl border bg-ccard2 px-3.5 py-3 text-[15px] leading-6 outline-none transition-colors placeholder:text-cmuted " +
              (errors.expectedAction ? "border-cdanger/60" : "border-cborder focus:border-cprimary/60")
            }
            placeholder="اقدام مشخص، خروجی مورد انتظار و محدوده پاسخگویی اداره کل مجری را شرح دهید..."
          />
          {errors.expectedAction && (
            <p id="err-action" role="alert" className="mt-1.5 text-[11.5px] font-bold text-cdanger">
              {errors.expectedAction}
            </p>
          )}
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
          <Send size={17} className="-scale-x-100" aria-hidden />
          ثبت و ابلاغ دستور به کارتابل مدیران
        </button>
      </div>

      {/* برگه‌های انتخاب */}
      <JalaliDatePicker
        open={pickRegDate}
        onClose={() => setPickRegDate(false)}
        value={regDateKey}
        onChange={(k) => {
          setRegDateKey(k);
          // با تغییر تاریخ سند، گزینهٔ سریع فعال دوباره اعمال می‌شود (۳ روز = ۳ روز بعد از تاریخ جدید)
          if (quickDeadline) {
            const key = quickDeadlineKey(quickDeadline, k);
            setDeadlineDateKey(key);
            setFollowUpDateKey(key);
          }
        }}
      />
      <JalaliDatePicker
        open={pickDeadlineDate}
        onClose={() => setPickDeadlineDate(false)}
        value={deadlineDateKey}
        onChange={(k) => {
          // تاریخ دلخواه مهلت — از حالت گزینهٔ سریع خارج می‌شود؛ موعد پیگیری همگام می‌ماند
          setDeadlineDateKey(k);
          setFollowUpDateKey(k);
          setQuickDeadline(null);
          clearError("deadlineDateKey");
        }}
      />
      <TimePickerSheet
        open={pickDeadlineTime}
        onClose={() => setPickDeadlineTime(false)}
        value={deadlineMin}
        onChange={setDeadlineMin}
      />
      <TimePickerSheet
        open={pickOrderTime}
        onClose={() => setPickOrderTime(false)}
        value={orderMin}
        onChange={setOrderMin}
      />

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
                <div className="mt-1 text-[16px] font-extrabold leading-6">
                  {(finalTitle) || "بدون موضوع"}
                </div>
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
                  <div className="text-cmuted">{isCouncil ? "عنوان جلسه" : field.ctxLabel}</div>
                  <div className="font-bold">{docContext.trim()}</div>
                </div>
              )}
              {followUpDateKey && (
                <div className="rounded-xl bg-cbg px-3 py-2">
                  <div className="text-cmuted">پیگیری</div>
                  <div className="num font-bold leading-5">{fmtJFull(followUpDateKey)}</div>
                </div>
              )}
              {isCouncil && councilText.trim() && (
                <div className="col-span-2 rounded-xl bg-cbg px-3 py-2">
                  <div className="text-cmuted">متن مصوبه</div>
                  <p className="mt-1 whitespace-pre-line text-[13px] leading-5">{councilText.trim()}</p>
                </div>
              )}
              {isCouncil && councilPlanTitle.trim() && (
                <div className="rounded-xl bg-cbg px-3 py-2">
                  <div className="text-cmuted">طرح مرتبط</div>
                  <p className="mt-1 text-[13px] font-bold">{councilPlanTitle.trim()}</p>
                </div>
              )}
              {isCouncil && councilSteps.length > 0 && (
                <div className="col-span-2 rounded-xl bg-cbg px-3 py-2 text-[13px]">
                  <span className="text-cmuted">فازبندی طرح — مراحل اجرا: </span>
                  <span className="font-bold">{toFa(councilSteps.length)} فاز</span>
                </div>
              )}
            </div>
          </div>

          {/* مجریان و رونوشت */}
          <div className="rounded-2xl border border-cborder bg-ccard2 p-4">
            <div className="mb-2 flex items-center gap-2 text-[13.5px] font-extrabold">
              <UserCheck size={14} className="text-cprimary" aria-hidden />
              مجریان
            </div>
            {mainDgIds.length > 0 ? (
              <div className="space-y-1.5">
                {mainDgIds.map((id) => {
                  const p = people.find((x) => x.id === id);
                  return (
                    <div key={id} className="flex items-center gap-3">
                      <Avatar name={p?.name ?? id} color={p?.color ?? "var(--cmuted)"} src={p?.photo} size={28} />
                      {/* پیش‌نمایش هم با «عنوان سمت» — نام شخص در جزئیات تکلیف دیده می‌شود */}
                      <div className="truncate text-[13.5px] font-bold">{p?.role ?? id}</div>
                    </div>
                  );
                })}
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
              <ListChecks size={14} className="text-cprimary" aria-hidden />
              اقدام مورد انتظار
            </div>
            <p className="whitespace-pre-line text-[14px] leading-6 text-csoft">{expectedAction.trim()}</p>
          </div>

          {/* پیش‌نمایش پیام اعلان */}
          <div className="rounded-2xl border border-cprimary/30 bg-cprimary-soft p-4">
            <div className="mb-1.5 flex items-center gap-2 text-[13.5px] font-extrabold text-cprimary">
              <ShieldCheck size={14} aria-hidden />
              پیش‌نمایش پیام اعلان
            </div>
            <p className="text-[13.5px] leading-6 text-csoft">
              {DOC_TYPE_LABEL[docType]}: &quot;{finalTitle}&quot; — پاسخ تا {fmtJDate(deadlineDateKey)}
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
            <Send size={16} className="-scale-x-100" aria-hidden />
            {sending ? "در حال ثبت…" : "تایید و ابلاغ نهایی"}
          </button>
        </div>
      </Sheet>
    </div>
  );
}
