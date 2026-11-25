"use client";

// بخش‌های خودکفای فرم «ثبت و ارجاع دستور جدید» — جدا شده از NewAssignmentOverlay.tsx
// (فقط انتقال کد؛ بدنه‌ها عیناً منتقل شده‌اند): واکشی جزئیات ویرایش، خطاهای درون‌خطی،
// قواعد اعتبارسنجی و سازندهٔ ورودی ثبت (پاریتی داده با وب).
// وضعیت فرم و هندلرهای ثبت (submit/sendNow/confirmSend) در NewAssignmentOverlay.tsx می‌مانند.

import { useEffect, useMemo, useRef, useState } from "react";
import { fetchAssignmentDetail, type ServerUser } from "@/lib/endpoints";
import { DOC_FIELD } from "@/lib/constants";
import { fmtJDate } from "@/lib/jalali";
import {
  DOC_TYPE_LABEL,
  type Assignment,
  type CircularInfo,
  type CorrInfo,
  type CorrKind,
  type CouncilInfo,
  type CouncilStep,
  type DirectiveClause,
  type DocType,
  type Importance,
  type NewAssignmentInput,
  type Person,
  type VerbalInfo,
} from "@/lib/types";

/** منبع ویرایش — ردیف فهرست سریع‌رند است اما متن‌های سنگین سند (متن مصوبه،
 * زمینهٔ نامه، شرح ابلاغیه، ساعت دستور) را ندارد؛ جزئیات کامل واکشی و
 * یک‌بار فرم با آن بازمقداردهی می‌شود */
export function useEditingAssignmentDetail(assignments: Assignment[], editId?: string) {
  const storeEditing = useMemo(
    () => (editId ? assignments.find((a) => a.id === editId) : undefined),
    [assignments, editId],
  );
  const [editingFull, setEditingFull] = useState<Assignment | null>(null);
  const [editingError, setEditingError] = useState(false);

  // واکشی جزئیات کامل در حالت ویرایش
  useEffect(() => {
    if (!editId) return;
    let alive = true;
    void (async () => {
      try {
        const d = await fetchAssignmentDetail(editId);
        if (alive) setEditingFull(d.assignment);
      } catch {
        if (alive) setEditingError(true);
      }
    })();
    return () => {
      alive = false;
    };
  }, [editId]);

  return { editingFull, storeEditing, editingError };
}

/** خطاهای درون‌خطی هر فیلد (نمایش زیر همان فیلد به‌جای toast) + خلاصهٔ فوکوس‌پذیر */
export function useInlineFieldErrors() {
  const [errors, setErrors] = useState<Record<string, string>>({});
  const errorSummaryRef = useRef<HTMLDivElement>(null);

  /** پاک‌کردن خطای یک فیلد به محض ویرایش همان فیلد */
  const clearError = (key: string) =>
    setErrors((prev) => {
      if (!(key in prev)) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });

  return { errors, setErrors, errorSummaryRef, clearError };
}

/** قواعد اعتبارسنجی درون‌خطی ثبت دستور — کد منتقل‌شده از submit */
export function collectAssignmentErrors(args: {
  isCouncil: boolean;
  title: string;
  docContext: string;
  mainDgIds: string[];
  expectedAction: string;
  deadlineDateKey: string;
}): Record<string, string> {
  const { isCouncil, title, docContext, mainDgIds, expectedAction, deadlineDateKey } = args;
  const next: Record<string, string> = {};
  if (isCouncil ? !docContext.trim() : !title.trim()) {
    next[isCouncil ? "docContext" : "title"] = isCouncil ? "عنوان جلسه را وارد کنید" : "موضوع را وارد کنید";
  }
  if (mainDgIds.length === 0) next.mainDgIds = "حداقل یک مجری انتخاب کنید";
  if (!expectedAction.trim()) next.expectedAction = "شرح اقدام مورد انتظار را وارد کنید";
  if (!deadlineDateKey) next.deadlineDateKey = "مهلت اقدام را انتخاب کنید";
  return next;
}

/** ساخت ورودی ثبت/ویرایش دستور — کد منتقل‌شده از sendNow (پاریتی داده با وب:
 * council/corr/verbal/circular ساختاریافته) */
export function buildAssignmentInput(args: {
  docType: DocType;
  letterNo: string;
  regDateKey: string;
  finalTitle: string;
  mainDgIds: string[];
  ccDgIds: string[];
  importance: Importance;
  deadlineDateKey: string;
  deadlineMin: number;
  expectedAction: string;
  docContext: string;
  orderMin: number;
  isCouncil: boolean;
  boss: Person | undefined;
  execLabels: string[];
  leadExecutor: Person | undefined;
  me: ServerUser | null;
  councilSubject: string;
  councilText: string;
  councilMeetingId: string;
  councilPlanTitle: string;
  councilSteps: CouncilStep[];
  corrSender: string;
  corrReceiver: string;
  corrKind: CorrKind;
  needsReply: boolean;
  replyNote: string;
  replyDateKey: string;
  editing: Assignment | null | undefined;
  title: string;
  needsAction: boolean;
  memoPlan: boolean;
  memoPlanTitle: string;
  memoSteps: CouncilStep[];
  /** بندهای ابلاغیه — فقط docType=memo؛ بند خالی نادیده گرفته می‌شود */
  memoClauses: DirectiveClause[];
  followUpDateKey: string;
}): NewAssignmentInput {
  const {
    docType, letterNo, regDateKey, finalTitle, mainDgIds, ccDgIds, importance,
    deadlineDateKey, deadlineMin, expectedAction, docContext, orderMin, isCouncil,
    boss, execLabels, leadExecutor, me,
    councilSubject, councilText, councilMeetingId, councilPlanTitle, councilSteps,
    corrSender, corrReceiver, corrKind, needsReply, replyNote, replyDateKey,
    editing, title, needsAction, memoPlan, memoPlanTitle, memoSteps, memoClauses, followUpDateKey,
  } = args;
  return {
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
            // بندهای ابلاغیه — بندهای خالی نادیده گرفته می‌شوند
            ...(memoClauses.some((c) => c.text.trim())
              ? {
                  clauses: memoClauses
                    .filter((c) => c.text.trim())
                    .map((c, i) => ({ id: c.id || `c${i + 1}`, text: c.text.trim() })),
                }
              : {}),
            recipients: ccDgIds.map((id) => ({ personId: id, ackStatus: "not_acknowledged" as const })),
          } satisfies CircularInfo,
        }
      : {}),
    ...(followUpDateKey ? { followUpDateKey, followUpLabel: `پاسخ تا ${fmtJDate(followUpDateKey)}` } : {}),
  };
}
