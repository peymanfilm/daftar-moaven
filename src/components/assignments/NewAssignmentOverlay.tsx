"use client";

// فرم «ثبت و ارجاع دستور جدید» — اورلی تمام‌صفحه (صفحه ۱۰ طرح، فاز ۱)
// نوع دستور → موضوع → شماره/تاریخ ثبت → مجری اصلی → رونوشت → اهمیت → مهلت → شرح اقدام → ابلاغ

import { useState } from "react";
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
import { useApp } from "@/lib/store";
<<<<<<< HEAD
import { usePeople } from "@/hooks/use-people";
import {
  DOC_TYPE_LABEL,
  IMPORTANCE_LABEL,
  type DocType,
  type Importance,
  type NewAssignmentInput,
} from "@/lib/types";
import { DOC_FIELD, IMPORTANCE_STYLE } from "@/lib/constants";
=======
import { PEOPLE } from "@/lib/data";
import { CORR_KIND_LABEL, DOC_TYPE_LABEL, IMPORTANCE_LABEL, type CorrInfo, type CorrKind, type CouncilInfo, type CircularInfo, type CircularAckStatus, type DocType, type Importance, type VerbalInfo } from "@/lib/types";
import { IMPORTANCE_STYLE } from "@/lib/constants";
>>>>>>> 01eeb77 (مرحله ۱۰: کنترل یکپارچه و رفع اشکالات — اصلاح برند از «کارساز» به «دفتر معاونت»، حذف ورود بیومتریک، به‌روزرسانی PROJECT_STATUS)
import { addDaysKey, dateToKey, fmtJDate } from "@/lib/jalali";
import { fmtTime, toFa } from "@/lib/format";
import { JalaliDatePicker, Sheet, TimePickerSheet } from "@/components/app/Pickers";
import { Avatar } from "@/components/app/Avatar";
import type { Person } from "@/lib/types";

<<<<<<< HEAD
const DOC_TYPES: { key: DocType; label: string; icon: React.ElementType }[] = [
  { key: "note", label: "نامه", icon: StickyNote },
  { key: "verbal", label: "دستور شفاهی", icon: Mic },
  { key: "council", label: "مصوبه", icon: Gavel },
  { key: "memo", label: "ابلاغیه", icon: MessageCircle },
=======
const DOC_TYPES: { key: DocType; icon: React.ElementType }[] = [
  { key: "note", icon: StickyNote },
  { key: "verbal", icon: Mic },
  { key: "council", icon: Gavel },
  { key: "circular", icon: FileText },
>>>>>>> 01eeb77 (مرحله ۱۰: کنترل یکپارچه و رفع اشکالات — اصلاح برند از «کارساز» به «دفتر معاونت»، حذف ورود بیومتریک، به‌روزرسانی PROJECT_STATUS)
];

function ImportanceBadge({ importance }: { importance: Importance }) {
  const st = IMPORTANCE_STYLE[importance];
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[10px] font-bold border-cborder/40`} style={{ color: st.color, background: st.soft }}>
      {IMPORTANCE_LABEL[importance]}
    </span>
  );
}

export function NewAssignmentOverlay({ onDone }: { onDone: () => void }) {
  const addAssignment = useApp((s) => s.addAssignment);
<<<<<<< HEAD
  const pushNotif = useApp((s) => s.pushNotif);
  const people = usePeople();
  const directors = people.filter((p) => p.kind === "director");
  const boss = people.find((p) => p.kind === "boss");
=======
  const updateAssignment = useApp((s) => s.updateAssignment);
  const assignments = useApp((s) => s.assignments);
  const meetings = useApp((s) => s.meetings);
  const editing = useMemo(() => (editId ? assignments.find((a) => a.id === editId) : undefined), [assignments, editId]);
  const directors = PEOPLE.filter((p) => p.kind === "director");
>>>>>>> 01eeb77 (مرحله ۱۰: کنترل یکپارچه و رفع اشکالات — اصلاح برند از «کارساز» به «دفتر معاونت»، حذف ورود بیومتریک، به‌روزرسانی PROJECT_STATUS)

  const todayKey = dateToKey(new Date());
  const defaultFollowUp = addDaysKey(todayKey, 3);

<<<<<<< HEAD
  const [docType, setDocType] = useState<DocType>("note");
  const [title, setTitle] = useState("");
  const [letterNo, setLetterNo] = useState("");
  const [regDateKey, setRegDateKey] = useState(todayKey);
  const [mainDgId, setMainDgId] = useState("");
  const [ccDgIds, setCcDgIds] = useState<string[]>([]);
  const [importance, setImportance] = useState<Importance>("normal");
  const [deadlineDateKey, setDeadlineDateKey] = useState(addDaysKey(todayKey, 7));
  const [deadlineMin, setDeadlineMin] = useState(12 * 60);
  const [followUpDateKey, setFollowUpDateKey] = useState(defaultFollowUp);
  const [expectedAction, setExpectedAction] = useState("");
  const [docContext, setDocContext] = useState(""); // زمینهٔ اختصاصی نوع سند انتخاب‌شده
  const [orderMin, setOrderMin] = useState(10 * 60); // ساعت دستور شفاهی (فقط verbal)
=======
  // ---- فیلدهای اختصاصی مکاتبه (docType=note) ----
  const [sender, setSender] = useState(editing?.corr?.sender ?? "");
  const [receiver, setReceiver] = useState(editing?.corr?.receiver ?? "");
  const [corrKind, setCorrKind] = useState<CorrKind>(editing?.corr?.corrKind ?? "incoming");
  const [needsReply, setNeedsReply] = useState(editing?.corr?.needsReply ?? true);

  // ---- فیلدهای اختصاصی مصوبه (docType=council) ----
  const [councilText, setCouncilText] = useState("");
  const [councilAuthority, setCouncilAuthority] = useState("");
  const [adoptedDateKey, setAdoptedDateKey] = useState(todayKey);
  const [pickAdoptedDate, setPickAdoptedDate] = useState(false);
  const [councilSteps, setCouncilSteps] = useState<string[]>([]);
  const [councilMeetingId, setCouncilMeetingId] = useState<string | undefined>(undefined);

  // ---- فیلدهای اختصاصی ابلاغیه (docType=circular) ----
  const [circularDescription, setCircularDescription] = useState("");
  const [circularSource, setCircularSource] = useState("");
  const [publishDateKey, setPublishDateKey] = useState(todayKey);
  const [pickPublishDate, setPickPublishDate] = useState(false);
  const [circularRecipients, setCircularRecipients] = useState<{ personId: string; name?: string; role?: string; ackStatus: CircularAckStatus }[]>([]);
  const [pickRecipient, setPickRecipient] = useState(false);
  const [circularResult, setCircularResult] = useState("");

  // ---- فیلدهای اختصاصی دستور شفاهی (docType=verbal) ----
  const [verbalIssuerLabel, setVerbalIssuerLabel] = useState(editing?.verbal?.issuerLabel ?? "");
  const [verbalIssuerPersonId, setVerbalIssuerPersonId] = useState(editing?.verbal?.issuerPersonId ?? "");
  const [verbalReceiverLabel, setVerbalReceiverLabel] = useState(editing?.verbal?.receiverLabel ?? "");
  const [verbalReceiverPersonId, setVerbalReceiverPersonId] = useState(editing?.verbal?.receiverPersonId ?? "");
  const [verbalRegistrantPersonId, setVerbalRegistrantPersonId] = useState(editing?.verbal?.registrantPersonId ?? "");
  const [verbalIssueDateKey, setVerbalIssueDateKey] = useState(editing?.verbal?.issueDateKey ?? todayKey);
  const [pickVerbalIssueDate, setPickVerbalIssueDate] = useState(false);
  const [verbalIssueTime, setVerbalIssueTime] = useState(editing?.verbal?.issueTime ?? 9 * 60);
  const [pickVerbalIssueTime, setPickVerbalIssueTime] = useState(false);
  const [verbalExecutionResult, setVerbalExecutionResult] = useState(editing?.verbal?.executionResult ?? "");

  // پیش‌پرکردن مقادیر مصوبه از دادهٔ در حال ویراش
  if (editing?.docType === "council" && editing.council) {
    const c = editing.council;
    if (councilText === "" && c.text) setCouncilText(c.text);
    if (councilAuthority === "" && c.authority) setCouncilAuthority(c.authority);
    if (councilSteps.length === 0 && c.steps?.length) setCouncilSteps(c.steps.map((s) => s.title));
    if (councilMeetingId === undefined && c.meetingId) setCouncilMeetingId(c.meetingId);
  }
>>>>>>> 01eeb77 (مرحله ۱۰: کنترل یکپارچه و رفع اشکالات — اصلاح برند از «کارساز» به «دفتر معاونت»، حذف ورود بیومتریک، به‌روزرسانی PROJECT_STATUS)

  if (editing?.docType === "circular" && editing.circular) {
    const c = editing.circular;
    if (circularDescription === "" && c.description) setCircularDescription(c.description);
    if (circularSource === "" && c.source) setCircularSource(c.source);
    if (publishDateKey === todayKey && c.publishDateKey) setPublishDateKey(c.publishDateKey);
    if (circularRecipients.length === 0 && c.recipients?.length) setCircularRecipients(c.recipients.map((r) => ({...r})));
  }

  const [pickRegDate, setPickRegDate] = useState(false);
  const [pickDeadlineDate, setPickDeadlineDate] = useState(false);
  const [pickDeadlineTime, setPickDeadlineTime] = useState(false);
  const [pickFollowUpDate, setPickFollowUpDate] = useState(false);
  const [pickOrderTime, setPickOrderTime] = useState(false);
  const [pickMainDg, setPickMainDg] = useState(false);
<<<<<<< HEAD
  const [summaryOpen, setSummaryOpen] = useState(false);
=======

  /** ساخت اطلاعات مصوبه از فرم */
  const buildCouncil = (): CouncilInfo => {
    const old = editing?.docType === "council" ? editing.council : undefined;
    let steps = old?.steps;
    if (councilSteps.length > 0) {
      steps = councilSteps.map((t, i) => {
        const existed = old?.steps?.find((x) => x.title === t);
        return existed ?? { id: `st-${Date.now()}-${i}`, title: t, done: false };
      });
    }
    return {
      text: councilText.trim() || "—",
      adoptedDateKey,
      authority: councilAuthority.trim() || "—",
      meetingId: councilMeetingId,
      ...(steps?.length ? { steps } : {}),
      ...(old?.obstacles ? { obstacles: old.obstacles } : {}),
      ...(old?.finalResult ? { finalResult: old.finalResult } : {}),
    };
  };
>>>>>>> 01eeb77 (مرحله ۱۰: کنترل یکپارچه و رفع اشکالات — اصلاح برند از «کارساز» به «دفتر معاونت»، حذف ورود بیومتریک، به‌روزرسانی PROJECT_STATUS)

  /** ساخت اطلاعات ابلاغیه از فرم */
  const buildCircular = (): CircularInfo => {
    const old = editing?.docType === "circular" ? editing.circular : undefined;
    const recipients = circularRecipients.length > 0
      ? circularRecipients.map((r, i) => ({
          ...r,
          acknowledgedAt: r.ackStatus !== "not_acknowledged" ? (old?.recipients?.[i]?.acknowledgedAt ?? Date.now()) : undefined,
          ackNote: r.ackStatus !== "not_acknowledged" ? (old?.recipients?.[i]?.ackNote ?? "") : undefined,
        }))
      : old?.recipients ?? [];
    return {
      description: circularDescription.trim() || "—",
      publishDateKey,
      source: circularSource.trim() || "—",
      recipients,
      result: circularResult.trim() || undefined,
      completionDateKey: old?.completionDateKey,
    };
  };

  /** ساخت اطلاعات دستور شفاهی از فرم */
  const buildVerbal = (): VerbalInfo => {
    return {
      issuerLabel: verbalIssuerLabel.trim() || "—",
      issuerPersonId: verbalIssuerPersonId || undefined,
      receiverLabel: verbalReceiverLabel.trim() || "—",
      receiverPersonId: verbalReceiverPersonId || undefined,
      registrantPersonId: verbalRegistrantPersonId || "",
      issueDateKey: verbalIssueDateKey,
      issueTime: verbalIssueTime,
      executionResult: verbalExecutionResult.trim() || undefined,
      completionDateKey: editing?.verbal?.completionDateKey,
    };
  };

  const mainDg = directors.find((p) => p.id === mainDgId);
  const ccCandidates = directors.filter((p) => p.id !== mainDgId);
  const field = DOC_FIELD[docType];
  const TypeIcon = DOC_TYPES.find((d) => d.key === docType)?.icon ?? FileText;

  const toggleCc = (id: string) =>
    setCcDgIds((ids) => (ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]));

  const submit = () => {
    if (!title.trim()) {
      toast.error("موضوع تکلیف را وارد کنید");
      return;
    }
    if (!mainDgId) {
      toast.error("مدیرکل مجری اصلی (پاسخگو) را انتخاب کنید");
      return;
    }
    if (!expectedAction.trim()) {
      toast.error("شرح اقدام مورد انتظار را وارد کنید");
      return;
    }
<<<<<<< HEAD
    setSummaryOpen(true);
  };

  const canSubmit = Boolean(title.trim() && mainDgId && expectedAction.trim());

  const confirmSend = () => {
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
      ...(followUpDateKey ? { followUpDateKey, followUpLabel: `پاسخ تا ${fmtJDate(followUpDateKey)}` } : {}),
    };

    addAssignment(input);
    toast.success("دستور به کارتابل مدیرکل ابلاغ شد", { description: title.trim() });
    if (mainDg) {
      pushNotif({
        kind: "info",
        title: "دستور جدید ابلاغ شد",
        body: `${DOC_TYPE_LABEL[docType]}: "${title.trim()}" — پاسخ تا ${fmtJDate(deadlineDateKey)}${followUpDateKey ? ` (پیگیری تا ${fmtJDate(followUpDateKey)})` : ""}`,
      });
=======
    const council: CouncilInfo | undefined =
      docType === "council" ? buildCouncil() : undefined;
    const corr: CorrInfo | undefined =
      docType === "note"
        ? { sender: sender.trim() || "—", receiver: receiver.trim() || "—", corrKind, needsReply, ...(editing?.corr?.replyDateKey ? { replyDateKey: editing.corr.replyDateKey, replyNote: editing.corr.replyNote } : {}) }
        : undefined;
    const circular: CircularInfo | undefined =
      docType === "circular" ? buildCircular() : undefined;
    const verbal: VerbalInfo | undefined =
      docType === "verbal" ? buildVerbal() : undefined;
    if (editing) {
      updateAssignment(editing.id, {
        title: title.trim(),
        letterNo: letterNo.trim() || "—",
        regDateKey,
        mainDgId,
        ccDgIds,
        importance,
        deadlineDateKey,
        deadlineMin,
        expectedAction: expectedAction.trim(),
        ...(docType === "note" ? { corr } : {}),
        ...(docType === "council" ? { council } : {}),
        ...(docType === "circular" ? { circular } : {}),
        ...(docType === "verbal" ? { verbal } : {}),
      });
      toast.success("تغییرات تکلیف ذخیره شد", { description: title.trim() });
    } else {
      addAssignment({
        docType,
        circular,
        verbal,
        letterNo: letterNo.trim() || "—",
        regDateKey,
        title: title.trim(),
        mainDgId,
        ccDgIds,
        importance,
        deadlineDateKey,
        deadlineMin,
        expectedAction: expectedAction.trim(),
        ...(docType === "note" ? { corr } : {}),
        ...(docType === "council" ? { council } : {}),
        ...(docType === "verbal" ? { verbal } : {}),
      });
      toast.success("دستور به کارتابل مدیرکل ابلاغ شد", { description: title.trim() });
>>>>>>> 01eeb77 (مرحله ۱۰: کنترل یکپارچه و رفع اشکالات — اصلاح برند از «کارساز» به «دفتر معاونت»، حذف ورود بیومتریک، به‌روزرسانی PROJECT_STATUS)
    }

    onDone();
  };

  return (
    <div className="slide-in flex h-full flex-col bg-cbg">
      {/* هدر */}
      <header className="flex items-center gap-2.5 border-b border-cborder px-4 py-3">
        <button
          onClick={onDone}
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-cborder bg-ccard2 text-csoft transition-colors hover:text-cprimary"
          aria-label="بازگشت"
        >
          <ChevronRight size={18} />
        </button>
        <div className="min-w-0">
          <h1 className="truncate text-[15px] font-extrabold">ثبت و ارجاع دستور جدید</h1>
          <p className="truncate text-[10px] text-cmuted">فرم ثبت و صدور دستور / نامه</p>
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
                    "flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-[11.5px] font-bold transition-all active:scale-95 " +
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
          <label className="mb-2 flex items-center gap-2 text-[12.5px] font-bold">
            <FileText size={15} className="text-cprimary" />
            موضوع تکلیف
            <span className="text-[9.5px] font-bold text-cdanger">ضروری</span>
          </label>
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="w-full rounded-xl border border-cborder bg-ccard2 px-3.5 py-3 text-[13.5px] font-semibold outline-none transition-colors placeholder:text-cmuted focus:border-cprimary/60"
            placeholder="مثال: بررسی فرآیند ارتقای رتبه کارکنان"
          />
        </section>

        {/* مشخصات اختصاصی هر نوع سند — شماره/تاریخ/ساعت/زمینه */}
        <section className="glass-card px-4 py-3.5">
          <label className="mb-2 flex items-center gap-2 text-[12.5px] font-bold">
            <TypeIcon size={15} className="text-cprimary" />
            مشخصات {DOC_TYPE_LABEL[docType]}
          </label>
          {field.hasNum ? (
            <div className="flex items-center overflow-hidden rounded-xl border border-cborder bg-ccard2">
              <input
                value={letterNo}
                onChange={(e) => setLetterNo(e.target.value)}
                className="num min-w-0 flex-1 bg-transparent px-3.5 py-3 text-[13px] font-semibold outline-none placeholder:text-cmuted"
                placeholder={field.numPlaceholder}
              />
              <span className="h-7 w-px bg-cborder" aria-hidden />
              <button
                onClick={() => setPickRegDate(true)}
                className="flex shrink-0 items-center gap-1.5 px-3 py-3 text-[11.5px] font-bold text-csoft transition-colors hover:text-cprimary"
                aria-label="انتخاب تاریخ"
              >
                <CalendarDays size={14} className="text-cprimary" />
                <span className="num">{fmtJDate(regDateKey)}</span>
              </button>
            </div>
          ) : (
            <div className="flex flex-wrap gap-2">
              <button
                onClick={() => setPickRegDate(true)}
                className="num flex items-center gap-1.5 rounded-full border border-cborder bg-ccard2 px-3.5 py-2.5 text-[12px] font-bold text-csoft transition-colors hover:border-cprimary/50 hover:text-cprimary"
              >
                <CalendarDays size={14} className="text-cprimary" />
                {fmtJDate(regDateKey)}
              </button>
              <button
                onClick={() => setPickOrderTime(true)}
                className="num flex items-center gap-1.5 rounded-full border border-cborder bg-ccard2 px-3.5 py-2.5 text-[12px] font-bold text-csoft transition-colors hover:border-cprimary/50 hover:text-cprimary"
              >
                <Clock size={14} className="text-cprimary" />
                ساعت {fmtTime(orderMin)}
              </button>
            </div>
          )}
          <p className="mt-1.5 text-[9.5px] text-cmuted">{field.hint}</p>

          {field.ctxLabel && (
            <>
              <label className="mb-1.5 mt-3 block text-[11.5px] font-bold text-csoft">{field.ctxLabel}</label>
              {field.ctxOptions ? (
                <div className="flex flex-wrap gap-2">
                  {field.ctxOptions.map((opt) => {
                    const sel = docContext === opt;
                    return (
                      <button
                        key={opt}
                        onClick={() => setDocContext(sel ? "" : opt)}
                        className={
                          "rounded-full border px-3.5 py-2 text-[11.5px] font-bold transition-all active:scale-95 " +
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
                  className="w-full rounded-xl border border-cborder bg-ccard2 px-3.5 py-3 text-[13px] font-semibold outline-none transition-colors placeholder:text-cmuted focus:border-cprimary/60"
                  placeholder={field.ctxPlaceholder}
                />
              )}
            </>
          )}
        </section>

        {/* مدیرکل مجری اصلی */}
        <section className="glass-card px-4 py-3.5">
          <label className="mb-2 flex items-center gap-2 text-[12.5px] font-bold">
            <UserCheck size={15} className="text-cprimary" />
            مدیرکل مجری اصلی (پاسخگو)
            <span className="text-[9.5px] font-bold text-cdanger">ضروری</span>
          </label>
          <button
            onClick={() => setPickMainDg(true)}
            className={
              "flex w-full items-center justify-between rounded-xl border px-3.5 py-2.5 transition-colors " +
              (mainDg
                ? "border-cprimary/50 bg-cprimary-soft"
                : "border-cborder bg-ccard2 hover:border-cprimary/50")
            }
          >
            {mainDg ? (
              <span className="flex items-center gap-2.5">
                <Avatar name={mainDg.name} color={mainDg.color} src={mainDg.photo} size={32} />
                <span className="text-right">
                  <span className="block text-[12.5px] font-bold">{mainDg.name}</span>
                  <span className="block text-[10px] text-cmuted">{mainDg.role}</span>
                </span>
              </span>
            ) : (
              <span className="text-[12.5px] text-cmuted">انتخاب مدیرکل مجری...</span>
            )}
            <ChevronDown size={16} className="text-cmuted" />
          </button>
        </section>

        {/* ادارات کل همکار / رونوشت */}
        <section className="glass-card px-4 py-3.5">
          <label className="mb-2.5 flex items-center gap-2 text-[12.5px] font-bold">
            <UserPlus size={15} className="text-cprimary" />
            ادارات کل همکار / رونوشت
            {ccDgIds.length > 0 && (
              <span className="num rounded-full bg-cprimary-soft px-1.5 py-0.5 text-[9.5px] font-bold text-cprimary">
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
                  className={
                    "flex items-center gap-1.5 rounded-full border py-1 pl-3 pr-1.5 text-[11px] font-bold transition-all active:scale-95 " +
                    (sel ? "border-cprimary bg-cprimary-soft text-cprimary" : "border-cborder bg-ccard2 text-csoft")
                  }
                >
                  <Avatar name={p.name} color={p.color} src={p.photo} size={22} />
                  {p.name}
                </button>
              );
            })}
          </div>
        </section>

        {/* درجه اهمیت */}
        <section className="glass-card px-4 py-3.5">
          <label className="mb-2.5 text-[12.5px] font-bold">درجه اهمیت:</label>
          <div className="flex flex-wrap gap-2">
            {(Object.keys(IMPORTANCE_STYLE) as Importance[]).map((k) => {
              const st = IMPORTANCE_STYLE[k];
              const sel = importance === k;
              return (
                <button
                  key={k}
                  onClick={() => setImportance(k)}
                  className={
                    "rounded-full px-3.5 py-2 text-[11.5px] font-bold transition-all active:scale-95 " +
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
          <label className="mb-2.5 flex items-center gap-2 text-[12.5px] font-bold">
            <CalendarClock size={15} className="text-cprimary" />
            مهلت اقدام:
          </label>
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => setPickDeadlineDate(true)}
              className="num flex items-center gap-1.5 rounded-full border border-cborder bg-ccard2 px-3.5 py-2.5 text-[12px] font-bold text-csoft transition-colors hover:border-cprimary/50 hover:text-cprimary"
            >
              <CalendarClock size={14} className="text-cprimary" />
              {fmtJDate(deadlineDateKey)}
            </button>
            <button
              onClick={() => setPickDeadlineTime(true)}
              className="num flex items-center gap-1.5 rounded-full border border-cborder bg-ccard2 px-3.5 py-2.5 text-[12px] font-bold text-csoft transition-colors hover:border-cprimary/50 hover:text-cprimary"
            >
              <Clock size={14} className="text-cprimary" />
              ساعت {fmtTime(deadlineMin)}
            </button>
          </div>
        </section>

<<<<<<< HEAD
        {/* تاریخ پیگیری خاص */}
        <section className="glass-card px-4 py-3.5">
          <label className="mb-2.5 flex items-center gap-2 text-[12.5px] font-bold">
            <CalendarDays size={15} className="text-cprimary" />
            تاریخ پیگیری خاص:
            <span className="mr-auto text-[9.5px] font-bold text-cmuted">برای اقدام فوری</span>
          </label>
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => setPickFollowUpDate(true)}
              className="num flex items-center gap-1.5 rounded-full border border-cborder bg-ccard2 px-3.5 py-2.5 text-[12px] font-bold text-csoft transition-colors hover:border-cprimary/50 hover:text-cprimary"
            >
              <CalendarDays size={14} className="text-cprimary" />
              {fmtJDate(followUpDateKey)}
            </button>
            {followUpDateKey && (
              <button
                onClick={() => setFollowUpDateKey("")}
                className="rounded-full border border-cborder px-3 py-2 text-[11px] font-bold text-cmuted transition-colors hover:text-cdanger"
              >
                حذف
              </button>
            )}
          </div>
        </section>
=======
        {/* ---------- مشخصات مکاتبه (فقط docType=note) ---------- */}
        {docType === "note" && (
          <section className="glass-card px-4 py-3.5">
            <label className="mb-2.5 flex items-center gap-2 text-[12.5px] font-bold">
              <StickyNote size={15} className="text-cprimary" />
              مشخصات مکاتبه (فرستنده / گیرنده / نوع)
            </label>
            <div className="flex flex-wrap items-center gap-2">
              <input
                value={sender}
                onChange={(e) => setSender(e.target.value)}
                className="min-w-0 flex-1 rounded-xl border border-cborder bg-ccard2 px-3.5 py-3 text-[13px] font-semibold outline-none transition-colors placeholder:text-cmuted focus:border-cprimary/60"
                placeholder="فرستنده نامه..."
                aria-label="فرستنده نامه"
              />
              <input
                value={receiver}
                onChange={(e) => setReceiver(e.target.value)}
                className="min-w-0 flex-1 rounded-xl border border-cborder bg-ccard2 px-3.5 py-3 text-[13px] font-semibold outline-none transition-colors placeholder:text-cmuted focus:border-cprimary/60"
                placeholder="گیرنده نامه..."
                aria-label="گیرنده نامه"
              />
            </div>
            <div className="mt-2.5 flex flex-wrap items-center gap-2">
              {(Object.keys(CORR_KIND_LABEL) as CorrKind[]).map((k) => (
                <button
                  key={k}
                  onClick={() => setCorrKind(k)}
                  aria-pressed={corrKind === k}
                  className={
                    "rounded-full border px-3.5 py-2 text-[11.5px] font-bold transition-all active:scale-95 " +
                    (corrKind === k ? "border-cprimary bg-cprimary-soft text-cprimary" : "border-cborder bg-ccard2 text-csoft")
                  }
                >
                  {CORR_KIND_LABEL[k]}
                </button>
              ))}
              <button
                onClick={() => setNeedsReply((v) => !v)}
                aria-pressed={needsReply}
                className={
                  "rounded-full border px-3.5 py-2 text-[11.5px] font-bold transition-all active:scale-95 " +
                  (needsReply ? "border-cwarn bg-cwarn/10 text-cwarn" : "border-cborder bg-ccard2 text-cmuted")
                }
              >
                {needsReply ? "نیازمند پاسخ" : "بدون نیاز به پاسخ"}
              </button>
            </div>
            <p className="mt-1.5 text-[9.5px] text-cmuted">
              مهلت پاسخ همان «مهلت اقدام» تکلیف است؛ وضعیت تاخیر در پاسخ به‌طور خودکار از مهلت محاسبه می‌شود.
            </p>
          </section>
        )}

        {/* ---------- مشخصات مصوبه (فقط docType=council) ---------- */}
        {docType === "council" && (
          <section className="glass-card px-4 py-3.5">
            <label className="mb-2 flex items-center gap-2 text-[12.5px] font-bold">
              <Gavel size={15} className="text-cprimary" />
              مشخصات مصوبه
            </label>
            <textarea
              value={councilText}
              onChange={(e) => setCouncilText(e.target.value)}
              className="min-h-24 w-full resize-none rounded-xl border border-cborder bg-ccard2 px-3.5 py-3 text-[13px] leading-6 outline-none transition-colors placeholder:text-cmuted focus:border-cprimary/60"
              placeholder="متن مصوبه (تصمیم اتخاذشدهٔ مرجع تصویب)..."
              aria-label="متن مصوبه"
            />
            <div className="mt-2.5 flex flex-wrap items-center gap-2">
              <input
                value={councilAuthority}
                onChange={(e) => setCouncilAuthority(e.target.value)}
                className="min-w-0 flex-1 rounded-xl border border-cborder bg-ccard2 px-3.5 py-3 text-[13px] font-semibold outline-none transition-colors placeholder:text-cmuted focus:border-cprimary/60"
                placeholder="مرجع تصویب: مثلاً شورای فناوری..."
                aria-label="مرجع تصویب"
              />
              <button
                onClick={() => setPickAdoptedDate(true)}
                className="num flex shrink-0 items-center gap-1.5 rounded-xl border border-cborder bg-ccard2 px-3.5 py-3 text-[13px] font-semibold text-csoft transition-colors hover:text-cprimary"
                aria-label="انتخاب تاریخ تصویب"
              >
                <CalendarDays size={14} className="text-cprimary" />
                <span className="num">{fmtJDate(adoptedDateKey)}</span>
              </button>
            </div>

            {/* پیوند اختیاری با جلسه */}
            <select
              value={councilMeetingId ?? ""}
              onChange={(e) => setCouncilMeetingId(e.target.value || undefined)}
              className="mt-2.5 w-full rounded-xl border border-cborder bg-ccard2 px-3 py-3 text-[12.5px] font-semibold text-csoft outline-none"
              aria-label="پیوند با جلسه (اختیاری)"
            >
              <option value="">بدون پیوند با جلسه (اختیاری)</option>
              {meetings.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.title} — {fmtJDate(m.dateKey, { withYear: false })}
                </option>
              ))}
            </select>

            {/* مراحل اجرای مصوبه */}
            <div className="mt-3">
              <div className="mb-1.5 flex items-center justify-between">
                <span className="text-[11.5px] font-bold text-csoft">مراحل اجرا (اختیاری، برای محاسبهٔ پیشرفت)</span>
                <button
                  type="button"
                  onClick={() => setCouncilSteps((s) => [...s, ""])}
                  className="flex items-center gap-1 rounded-lg bg-cprimary-soft px-2.5 py-1.5 text-[10.5px] font-extrabold text-cprimary transition-transform active:scale-95"
                >
                  <Plus size={12} />
                  افزودن مرحله
                </button>
              </div>
              {councilSteps.map((t, i) => (
                <div key={i} className="mt-1.5 flex items-center gap-2">
                  <span className="num w-5 text-center text-[11px] font-bold text-cmuted">{toFa(i + 1)}</span>
                  <input
                    value={t}
                    onChange={(e) =>
                      setCouncilSteps((s) => s.map((x, j) => (j === i ? e.target.value : x)))
                    }
                    className="min-w-0 flex-1 rounded-lg border border-cborder bg-ccard2 px-3 py-2 text-[12px] outline-none placeholder:text-cmuted"
                    placeholder={`عنوان مرحلهٔ ${toFa(i + 1)}...`}
                    aria-label={`عنوان مرحلهٔ ${toFa(i + 1)}`}
                  />
                  <button
                    type="button"
                    onClick={() => setCouncilSteps((s) => s.filter((_, j) => j !== i))}
                    className="shrink-0 text-cmuted transition-colors hover:text-cdanger"
                    aria-label={`حذف مرحلهٔ ${toFa(i + 1)}`}
                  >
                    <X size={14} />
                  </button>
                </div>
              ))}
              <p className="mt-1.5 text-[9.5px] text-cmuted">
                با تعریف مراحل، درصد پیشرفت مصوبه از نسبت مراحل انجام‌شده محاسبه می‌شود (تا منبع واحد برای همهٔ صفحات).
              </p>
            </div>
          </section>
        )}
>>>>>>> 01eeb77 (مرحله ۱۰: کنترل یکپارچه و رفع اشکالات — اصلاح برند از «کارساز» به «دفتر معاونت»، حذف ورود بیومتریک، به‌روزرسانی PROJECT_STATUS)

        {/* ---------- مشخصات ابلاغیه (فقط docType=circular) ---------- */}
        {docType === "circular" && (
          <section className="glass-card px-4 py-3.5">
            <label className="mb-2 flex items-center gap-2 text-[12.5px] font-bold">
              <FileText size={15} className="text-cprimary" />
              مشخصات ابلاغیه
            </label>
            <textarea
              value={circularDescription}
              onChange={(e) => setCircularDescription(e.target.value)}
              className="min-h-28 w-full resize-none rounded-xl border border-cborder bg-ccard2 px-3.5 py-3 text-[13px] leading-6 outline-none transition-colors placeholder:text-cmuted focus:border-cprimary/60"
              placeholder="توضیحات ابلاغیه (پروتکل جدید، آیین‌نامه، هشدار، اطلاعیه و...)..."
              aria-label="توضیحات ابلاغیه"
            />
            <div className="mt-2.5 flex flex-wrap items-center gap-2">
              <input
                value={circularSource}
                onChange={(e) => setCircularSource(e.target.value)}
                className="min-w-0 flex-1 rounded-xl border border-cborder bg-ccard2 px-3.5 py-3 text-[13px] font-semibold outline-none transition-colors placeholder:text-cmuted focus:border-cprimary/60"
                placeholder="مرجع صادرکننده (مثلاً: ادارهٔ امنیت اطلاعات)..."
                aria-label="مرجع صادرکننده"
              />
              <button
                onClick={() => setPickPublishDate(true)}
                className="num flex shrink-0 items-center gap-1.5 rounded-xl border border-cborder bg-ccard2 px-3.5 py-3 text-[13px] font-semibold text-csoft transition-colors hover:text-cprimary"
                aria-label="انتخاب تاریخ ابلاغ"
              >
                <CalendarDays size={14} className="text-cprimary" />
                <span className="num">{fmtJDate(publishDateKey)}</span>
              </button>
            </div>

            {/* مخاطبان */}
            <div className="mt-3">
              <div className="mb-1.5 flex items-center justify-between">
                <span className="text-[11.5px] font-bold text-csoft">مخاطبان (هر مخاطب با وضعیت رؤیت مجزا)</span>
                <button
                  type="button"
                  onClick={() => setPickRecipient(true)}
                  className="flex items-center gap-1 rounded-lg bg-cprimary-soft px-2.5 py-1.5 text-[10.5px] font-extrabold text-cprimary transition-transform active:scale-95"
                >
                  <UserPlus size={12} />
                  افزودن مخاطب
                </button>
              </div>
              {circularRecipients.length === 0 ? (
                <p className="text-[10.5px] text-cmuted">هیچ مخاطبی مشخص نشده است. برای ابلاغیه‌های اطلاع‌رسانی بدون مخاطب مشخص، این بخش خالی است.</p>
              ) : (                <div className="space-y-1.5">
                  {circularRecipients.map((r, idx) => (
                    <div key={idx} className="flex items-center gap-2 rounded-xl border border-cborder bg-ccard2 px-3 py-2">
                      <Avatar name={r.name ?? personById(r.personId).name} color={personById(r.personId).color} src={personById(r.personId).photo} size={22} />
                      <span className="text-[11.5px] font-bold">{r.name ?? personById(r.personId).name}</span>
                      <span className="text-[10px] text-cmuted">{r.role ?? "||"}</span>
                      <span
                        className={
                          "rounded-full px-2 py-0.5 text-[9.5px] font-bold " +
                          (r.ackStatus === "acknowledged" ? "bg-emerald-600/10 text-emerald-500" : r.ackStatus === "declined" ? "bg-red-500/10 text-red-500" : "bg-cwarn/10 text-cwarn")
                        }
                      >
                        {r.ackStatus === "acknowledged" ? "رؤیت‌شده" : r.ackStatus === "declined" ? "رد‌شده" : "در انتظار"}
                      </span>
                      <button
                        type="button"
                        onClick={() => setCircularRecipients((prev) => prev.filter((_, i) => i !== idx))}
                        className="shrink-0 text-cmuted transition-colors hover:text-cdanger"
                        aria-label="حذف مخاطب"
                      >
                        <X size={14} />
                      </button>
                    </div>
                  ))}
                </div>
              )}
              <p className="mt-1.5 text-[9.5px] text-cmuted">
                برای ابلاغیه‌های اطلاع‌رسانی که مخاطب مشخصی ندارند (مثل اعلامیه عمومی)، این بخش خالی مانده و وضعیت رؤیت محاسبه نمی‌شود.
                برای مخاطب خارجی که در سامانه نیست، personId خالی بگذارید و نام مخاطب را وارد کنید.
              </p>
            </div>

            {/* نتیجه و مستندات اجرا */}
            <div className="mt-3">
              <label className="mb-1.5 flex items-center gap-2 text-[11.5px] font-bold text-csoft">
                <ListChecks size={13} />
                نتیجه و مستندات اجرا (اختیاری)
              </label>
              <textarea
                value={circularResult}
                onChange={(e) => setCircularResult(e.target.value)}
                className="min-h-24 w-full resize-none rounded-xl border border-cborder bg-ccard2 px-3.5 py-3 text-[12.5px] leading-6 outline-none transition-colors placeholder:text-cmuted focus:border-cprimary/60"
                placeholder="نتیجه، گزارش اجرا، مستندات و نکات تکمیلی..."
                aria-label="نتیجه و مستندات"
              />
            </div>
          </section>
        )}

        {/* ---------- مشخصات دستور شفاهی (فقط docType=verbal) ---------- */}
        {docType === "verbal" && (
          <section className="glass-card px-4 py-3.5">
            <label className="mb-2 flex items-center gap-2 text-[12.5px] font-bold">
              <FileText size={15} className="text-cprimary" />
              مشخصات دستور شفاهی
            </label>
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-start gap-2">
                <div className="min-w-0 flex-1">
                  <label className="mb-1 block text-[10.5px] font-bold text-cmuted">صادرکننده (برچسب)</label>
                  <input
                    value={verbalIssuerLabel}
                    onChange={(e) => setVerbalIssuerLabel(e.target.value)}
                    className="w-full rounded-xl border border-cborder bg-ccard2 px-3.5 py-3 text-[13px] font-semibold outline-none transition-colors placeholder:text-cmuted focus:border-cprimary/60"
                    placeholder="مثلاً: ریاست سازمان"
                    aria-label="صادرکننده دستور شفاهی"
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <label className="mb-1 block text-[10.5px] font-bold text-cmuted">دریافت‌کننده (برچسب)</label>
                  <input
                    value={verbalReceiverLabel}
                    onChange={(e) => setVerbalReceiverLabel(e.target.value)}
                    className="w-full rounded-xl border border-cborder bg-ccard2 px-3.5 py-3 text-[13px] font-semibold outline-none transition-colors placeholder:text-cmuted focus:border-cprimary/60"
                    placeholder="مثلاً: مدیرکل برنامه‌ریزی"
                    aria-label="دریافت‌کننده دستور شفاهی"
                  />
                </div>
              </div>
              <div className="flex flex-wrap items-start gap-2">
                <div className="min-w-0 flex-1">
                  <label className="mb-1 block text-[10.5px] font-bold text-cmuted">ثبت‌کننده</label>
                  <select
                    value={verbalRegistrantPersonId}
                    onChange={(e) => setVerbalRegistrantPersonId(e.target.value)}
                    className="min-w-0 flex-1 rounded-xl border border-cborder bg-ccard2 px-3.5 py-3 text-[13px] font-semibold outline-none transition-colors focus:border-cprimary/60"
                    aria-label="ثبت‌کننده دستور شفاهی"
                  >
                    <option value="">—</option>
                    {PEOPLE.filter((p) => p.kind === "director" || p.kind === "expert").map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} — {p.role}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="min-w-0 flex-1">
                  <label className="mb-1 block text-[10.5px] font-bold text-cmuted">تاریخ صدور</label>
                  <button
                    type="button"
                    onClick={() => setPickVerbalIssueDate(true)}
                    className="num flex w-full items-center gap-1.5 rounded-xl border border-cborder bg-ccard2 px-3.5 py-3 text-[13px] font-semibold text-csoft transition-colors hover:text-cprimary"
                    aria-label="انتخاب تاریخ صدور"
                  >
                    <CalendarDays size={14} className="text-cprimary" />
                    <span className="num">{fmtJDate(verbalIssueDateKey)}</span>
                  </button>
                </div>
                <div className="min-w-0 flex-1">
                  <label className="mb-1 block text-[10.5px] font-bold text-cmuted">ساعت صدور</label>
                  <button
                    type="button"
                    onClick={() => setPickVerbalIssueTime(true)}
                    className="num flex w-full items-center gap-1.5 rounded-xl border border-cborder bg-ccard2 px-3.5 py-3 text-[13px] font-semibold text-csoft transition-colors hover:text-cprimary"
                    aria-label="انتخاب ساعت صدور"
                  >
                    <Clock size={14} className="text-cprimary" />
                    <span className="num">{fmtTime(verbalIssueTime)}</span>
                  </button>
                </div>
              </div>
              <div className="rounded-xl border border-cborder bg-ccard2 px-3.5 py-3">
                <label className="mb-1.5 block text-[10.5px] font-bold text-cmuted">نتیجه و مستندات اجرا (اختیاری)</label>
                <textarea
                  value={verbalExecutionResult}
                  onChange={(e) => setVerbalExecutionResult(e.target.value)}
                  className="min-h-24 w-full resize-none rounded-xl border border-cborder bg-ccard2 px-3.5 py-3 text-[12.5px] leading-6 outline-none transition-colors placeholder:text-cmuted focus:border-cprimary/60"
                  placeholder="نتیجه، گزارش اجرا، مستندات و نکات تکمیلی..."
                  aria-label="نتیجه و مستندات اجرا"
                />
              </div>
            </div>
          </section>
        )}

        {/* ---------- شرح اقدام مورد انتظار ---------- */}
        <section className="glass-card px-4 py-3.5">
          <label className="mb-2 flex items-center gap-2 text-[12.5px] font-bold">
            <ListChecks size={15} className="text-cprimary" />
            شرح اقدام مورد انتظار معاونت
            <span className="text-[9.5px] font-bold text-cdanger">ضروری</span>
          </label>
          <textarea
            value={expectedAction}
            onChange={(e) => setExpectedAction(e.target.value)}
            className="min-h-28 w-full resize-none rounded-2xl border border-cborder bg-ccard2 px-3.5 py-3 text-[13px] leading-6 outline-none transition-colors placeholder:text-cmuted focus:border-cprimary/60"
            placeholder="اقدام مشخص، خروجی مورد انتظار و محدوده پاسخگویی اداره کل مجری را شرح دهید..."
            aria-label="شرح اقدام مورد انتظار"
          />
        </section>
      </div>

      {/* دکمه ابلاغ ثابت */}
      <div
        className="absolute inset-x-0 bottom-0 border-t border-cborder bg-cbg/95 px-4 pt-3 backdrop-blur-xl"
        style={{ paddingBottom: "calc(env(safe-area-inset-bottom) + 14px)" }}
      >
        <button
          onClick={submit}
          disabled={!canSubmit}
          className={
            "flex w-full items-center justify-center gap-2.5 rounded-2xl py-3.5 text-[14px] font-extrabold text-white transition-transform active:scale-[0.98] " +
            (canSubmit ? "bg-cprimary" : "cursor-not-allowed bg-cmuted/40")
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
        onChange={setDeadlineDateKey}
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
      <JalaliDatePicker
        open={pickPublishDate}
        onClose={() => setPickPublishDate(false)}
        value={publishDateKey}
        onChange={setPublishDateKey}
      />
      <JalaliDatePicker
        open={pickVerbalIssueDate}
        onClose={() => setPickVerbalIssueDate(false)}
        value={verbalIssueDateKey}
        onChange={setVerbalIssueDateKey}
      />
      <TimePickerSheet
        open={pickVerbalIssueTime}
        onClose={() => setPickVerbalIssueTime(false)}
        value={verbalIssueTime}
        onChange={setVerbalIssueTime}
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
                  setPickMainDg(false);
                }}
                className={
                  "flex w-full items-center justify-between rounded-xl border px-3.5 py-2.5 transition-colors " +
                  (sel ? "border-cprimary bg-cprimary-soft" : "border-cborder bg-ccard2 hover:border-cprimary/40")
                }
              >
                <span className="flex items-center gap-3">
                  <Avatar name={p.name} color={p.color} src={p.photo} size={36} />
                  <span className="text-right">
                    <span className="block text-[12.5px] font-bold">{p.name}</span>
                    <span className="block text-[10px] text-cmuted">{p.role}</span>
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
            );            })}
        </div>
      </Sheet>

      {/* انتخاب مخاطبان */}
      <Sheet open={pickRecipient} onClose={() => setPickRecipient(false)} title="مخاطبان ابلاغیه">
        <div className="space-y-3">
          <p className="text-[12px] text-cmuted">مخاطبان را انتخاب کنید. برای مخاطب خارجی که در سامانه نیست، personId را خالی بگذارید.</p>
          <div className="space-y-2">
            {PEOPLE.map((p) => {
              const sel = circularRecipients.some((r) => r.personId === p.id);
              return (
                <div
                  key={p.id}
                  className={`flex items-center gap-2 rounded-xl border p-2.5 transition-colors ${sel ? "border-cprimary bg-cprimary-soft" : "border-cborder bg-ccard2 hover:border-cprimary/40"}`}
                >
                  <Avatar name={p.name} color={p.color} src={p.photo} size={32} />
                  <div className="flex-1 text-right">
                    <span className="block text-[12px] font-bold">{p.name}</span>
                    <span className="block text-[10px] text-cmuted">{p.role}</span>
                  </div>
                  {!sel ? (
                    <button
                      onClick={() => {
                        setCircularRecipients((prev) => [
                          ...prev,
                          { personId: p.id, ackStatus: "not_acknowledged" as const },
                        ]);
                        setPickRecipient(false);
                      }}
                      className="rounded-full bg-cprimary-soft px-3 py-1.5 text-[10px] font-extrabold text-cprimary transition-transform active:scale-95"
                    >
                      انتخاب
                    </button>
                  ) : (
                    <button
                      onClick={() => {
                        setCircularRecipients((prev) => prev.filter((r) => r.personId !== p.id));
                      }}
                      className="rounded-full border border-cborder bg-ccard2 px-3 py-1.5 text-[10px] font-extrabold text-cdanger transition-transform active:scale-95"
                    >
                      حذف
                    </button>
                  )}
                </div>
              );            })}
          </div>

          <button
            onClick={() => {
              setCircularRecipients((prev) => [
                ...prev,
                { personId: "", name: "", ackStatus: "not_acknowledged" as const },
              ]);
              setPickRecipient(false);
            }}
            className="mt-2 w-full rounded-xl border border-cborder bg-ccard2 py-2.5 text-[11px] font-bold text-csoft transition-colors hover:text-cprimary"
          >
            مخاطب خارجی یا نامشخص (+)
          </button>
        </div>
      </Sheet>

      {/* برگه پیش‌نمایش پیش از ارسال */}
      <Sheet open={summaryOpen} onClose={() => setSummaryOpen(false)} title="پیش‌نمایش ارسال دستور">
        <div className="space-y-3 pb-2">
          {/* کارت خلاصه دستور */}
          <div className="rounded-2xl border border-cborder bg-ccard2 p-4">
            <div className="mb-3 flex items-start justify-between gap-2">
              <div>
                <div className="text-[10px] font-bold text-cmuted">{DOC_TYPE_LABEL[docType]}</div>
                <div className="mt-1 text-[14px] font-extrabold leading-6">{title.trim() || "بدون موضوع"}</div>
              </div>
              <ImportanceBadge importance={importance} />
            </div>
            <div className="grid grid-cols-2 gap-2 text-[11px]">
              {field.hasNum && (
                <div className="rounded-xl bg-cbg px-3 py-2">
                  <div className="text-cmuted">{field.numLabel}</div>
                  <div className="num font-bold">{letterNo.trim() || "—"}</div>
                </div>
              )}
              <div className="rounded-xl bg-cbg px-3 py-2">
                <div className="text-cmuted">{field.dateLabel}</div>
                <div className="num font-bold">{fmtJDate(regDateKey)}</div>
              </div>
              {docType === "verbal" && (
                <div className="rounded-xl bg-cbg px-3 py-2">
                  <div className="text-cmuted">ساعت دستور</div>
                  <div className="num font-bold">{fmtTime(orderMin)}</div>
                </div>
              )}
              <div className="rounded-xl bg-cbg px-3 py-2">
                <div className="text-cmuted">مهلت پاسخ</div>
                <div className="num font-bold">{fmtJDate(deadlineDateKey)} — ساعت {fmtTime(deadlineMin)}</div>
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
                  <div className="num font-bold">{fmtJDate(followUpDateKey)}</div>
                </div>
              )}
            </div>
          </div>

          {/* گیرنده اصلی و رونوشت */}
          <div className="rounded-2xl border border-cborder bg-ccard2 p-4">
            <div className="mb-2 flex items-center gap-2 text-[11.5px] font-extrabold">
              <UserCheck size={14} className="text-cprimary" />
              گیرنده اصلی
            </div>
            {mainDg ? (
              <div className="flex items-center gap-3">
                <Avatar name={mainDg.name} color={mainDg.color} src={mainDg.photo} size={36} />
                <div>
                  <div className="text-[12.5px] font-bold">{mainDg.name}</div>
                  <div className="text-[10px] text-cmuted">{mainDg.role}</div>
                </div>
              </div>
            ) : (
              <div className="text-[11.5px] text-cmuted">انتخاب نشده</div>
            )}
            {ccDgIds.length > 0 && (
              <div className="mt-2 border-t border-cborder pt-2 text-[10.5px] text-cmuted">
                رونوشت: {ccDgIds.map((id) => people.find((p) => p.id === id)?.name).filter(Boolean).join("، ")}
              </div>
            )}
          </div>

          {/* اقدام مورد انتظار */}
          <div className="rounded-2xl border border-cborder bg-ccard2 p-4">
            <div className="mb-2 flex items-center gap-2 text-[11.5px] font-extrabold">
              <ListChecks size={14} className="text-cprimary" />
              اقدام مورد انتظار
            </div>
            <p className="text-[12px] leading-6 text-csoft">{expectedAction.trim()}</p>
          </div>

          {/* پیش‌نمایش پیام اعلان */}
          <div className="rounded-2xl border border-cprimary/30 bg-cprimary-soft p-4">
            <div className="mb-1.5 flex items-center gap-2 text-[11.5px] font-extrabold text-cprimary">
              <ShieldCheck size={14} />
              پیش‌نمایش پیام اعلان
            </div>
            <p className="text-[11.5px] leading-6 text-csoft">
              {DOC_TYPE_LABEL[docType]}: &quot;{title.trim()}&quot; — پاسخ تا {fmtJDate(deadlineDateKey)}
              {followUpDateKey ? ` (پیگیری تا ${fmtJDate(followUpDateKey)})` : ""}
              {boss ? ` — ارجاع از ${boss.name}` : ""}
            </p>
          </div>

          <button
            onClick={confirmSend}
            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-cprimary py-3.5 text-[13.5px] font-extrabold text-white transition-transform active:scale-[0.98]"
          >
            <Send size={16} className="-scale-x-100" />
            تایید و ابلاغ نهایی
          </button>
        </div>
      </Sheet>
    </div>
  );
}

function personById(id: string): Person {
  return PEOPLE.find((p) => p.id === id) ?? PEOPLE[0];
}
