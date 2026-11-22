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
//
// بخش‌های خودکفای فرم به کامپوننت‌های هم‌مجلود جدا شده‌اند (فقط انتقال کد؛ نام props با
// شناسه‌های محلی اصلی یکسان است): NewAssignmentChrome، NewAssignmentDocSections،
// NewAssignmentMemoSection، NewAssignmentCouncilSection، NewAssignmentCorrSection،
// NewAssignmentExecutorsSection، NewAssignmentDeadlineSection، NewAssignmentPickers،
// NewAssignmentSummary و انواع مشترک در new-assignment-meta.ts.
// وضعیت فرم و هندلرهای ثبت (submit/sendNow/confirmSend) همین‌جا می‌مانند.

import { useState, useEffect, useMemo, useRef } from "react";
import { FileText } from "lucide-react";
import { toast } from "sonner";
import { errorMessage } from "@/lib/api";
import { useApp } from "@/lib/store";
import { useMe, usePeople } from "@/hooks/use-people";
import {
  DOC_TYPE_LABEL,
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
import { DOC_FIELD } from "@/lib/constants";
import { fetchAssignmentDetail } from "@/lib/endpoints";
import { addDaysKey, dateToKey, fmtJDate } from "@/lib/jalali";

import { DOC_TYPES, QUICK_DEADLINE_LABELS, quickDeadlineKey } from "./new/doc-types";
import { ErrorSummary, NewAssignmentHeader, SubmitBar } from "./NewAssignmentChrome";
import { DocSpecsSection, DocTypeSelectorSection, SubjectSection } from "./NewAssignmentDocSections";
import { MemoSection } from "./NewAssignmentMemoSection";
import { CouncilDetailsSection } from "./NewAssignmentCouncilSection";
import { CorrSection } from "./NewAssignmentCorrSection";
import { ExecutorsSection } from "./NewAssignmentExecutorsSection";
import { DeadlineSection, ExpectedActionSection, ImportanceSection } from "./NewAssignmentDeadlineSection";
import { NewAssignmentPickers } from "./NewAssignmentPickers";
import { SummarySheet } from "./NewAssignmentSummary";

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
      <NewAssignmentHeader onDone={onDone} editing={editing} />

      <div className="slim-scroll min-h-0 flex-1 space-y-3 overflow-y-auto px-4 pb-44 pt-3">
        {/* خلاصهٔ خطای فوکوس‌پذیر — مکمل خطاهای درون‌خطی (اسکیل UX: Focusable Error Summary) */}
        {Object.keys(errors).length > 0 && (
          <ErrorSummary errors={errors} errorSummaryRef={errorSummaryRef} />
        )}

        {/* نوع دستور */}
        <DocTypeSelectorSection
          docType={docType} setDocType={setDocType} setLetterNo={setLetterNo}
          setDocContext={setDocContext} clearError={clearError}
        />

        {/* موضوع — در مصوبه «عنوان جلسه» نقش موضوع را دارد */}
        <SubjectSection
          isCouncil={isCouncil} councilTitles={councilTitles} docContext={docContext} title={title}
          setDocContext={setDocContext} setTitle={setTitle} errors={errors} clearError={clearError}
          field={field} TypeIcon={TypeIcon}
        />

        {/* مشخصات اختصاصی هر نوع سند — شماره/تاریخ/ساعت */}
        <DocSpecsSection
          docType={docType} field={field} TypeIcon={TypeIcon} letterNo={letterNo} setLetterNo={setLetterNo}
          regDateKey={regDateKey} setPickRegDate={setPickRegDate} orderMin={orderMin}
          setPickOrderTime={setPickOrderTime} isCouncil={isCouncil} docContext={docContext}
          setDocContext={setDocContext}
        />

        {/* تنظیم ابلاغیه — فقط برای docType=memo */}
        {docType === "memo" && (
          <MemoSection
            needsAction={needsAction} setNeedsAction={setNeedsAction} memoPlan={memoPlan}
            setMemoPlan={setMemoPlan} editing={editing} memoPlanTitle={memoPlanTitle}
            setMemoPlanTitle={setMemoPlanTitle} memoSteps={memoSteps} setMemoSteps={setMemoSteps}
            memoStepDraft={memoStepDraft} setMemoStepDraft={setMemoStepDraft}
          />
        )}

        {/* جزئیات مصوبه — اختیاری و جمع‌شده تا فرم اصلی کوتاه بماند */}
        {docType === "council" && (
          <CouncilDetailsSection
            councilSubject={councilSubject} setCouncilSubject={setCouncilSubject} councilText={councilText}
            setCouncilText={setCouncilText} councilMeetingId={councilMeetingId}
            setCouncilMeetingId={setCouncilMeetingId} meetings={meetings} councilPlanTitle={councilPlanTitle}
            setCouncilPlanTitle={setCouncilPlanTitle} assignments={assignments} councilSteps={councilSteps}
            setCouncilSteps={setCouncilSteps} stepDraft={stepDraft} setStepDraft={setStepDraft}
          />
        )}

        {/* مشخصات مکاتبه — فقط برای docType=note */}
        {docType === "note" && (
          <CorrSection
            corrSender={corrSender} setCorrSender={setCorrSender} corrReceiver={corrReceiver}
            setCorrReceiver={setCorrReceiver} corrKind={corrKind} setCorrKind={setCorrKind}
            needsReply={needsReply} setNeedsReply={setNeedsReply} pickReplyDate={pickReplyDate}
            setPickReplyDate={setPickReplyDate} replyDateKey={replyDateKey} setReplyDateKey={setReplyDateKey}
            replyNote={replyNote} setReplyNote={setReplyNote} todayKey={todayKey}
          />
        )}

        {/* مجری و رونوشت — چیپ سه‌حالته: هر لمس نقش را عوض می‌کند */}
        <ExecutorsSection
          candidates={candidates} mainDgIds={mainDgIds} ccDgIds={ccDgIds}
          setMainDgIds={setMainDgIds} setCcDgIds={setCcDgIds} clearError={clearError} errors={errors}
        />

        {/* درجه اهمیت */}
        <ImportanceSection importance={importance} setImportance={setImportance} />

        {/* مهلت اقدام — یک باکس فشرده: گزینه‌های سریع + تاریخ/ساعت در یک ردیف */}
        <DeadlineSection
          deadlineQuick={deadlineQuick} quickDeadline={quickDeadline} setQuickDeadline={setQuickDeadline}
          regDateKey={regDateKey} setDeadlineDateKey={setDeadlineDateKey} setFollowUpDateKey={setFollowUpDateKey}
          deadlineDateKey={deadlineDateKey} setPickDeadlineDate={setPickDeadlineDate} deadlineMin={deadlineMin}
          setPickDeadlineTime={setPickDeadlineTime} errors={errors} clearError={clearError}
        />

        {/* شرح اقدام مورد انتظار */}
        <ExpectedActionSection
          expectedAction={expectedAction} setExpectedAction={setExpectedAction}
          clearError={clearError} errors={errors}
        />
      </div>

      {/* دکمه ابلاغ ثابت */}
      <SubmitBar submit={submit} canSubmit={canSubmit} sending={sending} />

      {/* برگه‌های انتخاب */}
      <NewAssignmentPickers
        pickRegDate={pickRegDate} setPickRegDate={setPickRegDate} regDateKey={regDateKey}
        setRegDateKey={setRegDateKey} quickDeadline={quickDeadline} setQuickDeadline={setQuickDeadline}
        setDeadlineDateKey={setDeadlineDateKey} setFollowUpDateKey={setFollowUpDateKey}
        pickDeadlineDate={pickDeadlineDate} setPickDeadlineDate={setPickDeadlineDate} deadlineDateKey={deadlineDateKey}
        pickDeadlineTime={pickDeadlineTime} setPickDeadlineTime={setPickDeadlineTime} deadlineMin={deadlineMin}
        setDeadlineMin={setDeadlineMin} pickOrderTime={pickOrderTime} setPickOrderTime={setPickOrderTime}
        orderMin={orderMin} setOrderMin={setOrderMin} clearError={clearError}
      />

      {/* برگه پیش‌نمایش پیش از ارسال */}
      <SummarySheet
        summaryOpen={summaryOpen} setSummaryOpen={setSummaryOpen} sending={sending} confirmSend={confirmSend}
        docType={docType} finalTitle={finalTitle} importance={importance} field={field} letterNo={letterNo}
        regDateKey={regDateKey} orderMin={orderMin} deadlineDateKey={deadlineDateKey} deadlineMin={deadlineMin}
        docContext={docContext} isCouncil={isCouncil} followUpDateKey={followUpDateKey} councilText={councilText}
        councilPlanTitle={councilPlanTitle} councilSteps={councilSteps} mainDgIds={mainDgIds} ccDgIds={ccDgIds}
        people={people} expectedAction={expectedAction} boss={boss}
      />
    </div>
  );
}
