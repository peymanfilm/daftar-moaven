// ---------------- تکلیف ----------------

import type {
  Assignment,
  AssignmentCc,
  AssignmentEvent,
  CouncilDoc,
  ExtRequest,
  MemoDoc,
  MemoRecipient,
  NoteDoc,
  VerbalDoc,
} from "@prisma/client";
import { dateUTCToKey } from "../date";

type AssignmentWithRelations = Assignment & {
  cc: (AssignmentCc & { user?: { name: string; roleTitle: string } | null })[];
  /** مجریان چندگانه — با نام/سمت زمان ثبت برای حفظ سابقه حتی پس از حذف نرم کاربر */
  executors: { userId: string; order: number; user?: { id: string; name: string; roleTitle: string } | null }[];
  extRequest: ExtRequest | null;
  noteDoc: NoteDoc | null;
  verbalDoc: VerbalDoc | null;
  councilDoc: CouncilDoc | null;
  memoDoc: MemoDoc & { recipients: MemoRecipient[] } | null;
  mainDg?: { id: string; name: string; roleTitle: string } | null;
  createdBy?: { id: string; name: string; roleTitle: string } | null;
};

/**
 * serializeAssignment — حالت کامل برای جزئیات/نتیجهٔ نوشتن‌ها؛
 * حالت فهرست (`{ list: true }`) متن‌های سنگین سند را که فقط در نمای جزئیات
 * نمایش داده می‌شوند از همان منبع حذف می‌کند (docContext، متن مصوبه، شرح
 * ابلاغیه، ساعت دستور شفاهی) — فیلدهای نمایشیِ ردیف‌های فهرست (corr، circular
 * شامل مخاطبان، authority/steps مصوبه، expectedAction و ...) دست‌نخورده می‌مانند.
 */
export function serializeAssignment(a: AssignmentWithRelations, opts?: { list?: boolean }) {
  const list = opts?.list === true;
  return {
    id: a.id,
    docType: a.docType,
    letterNo: a.letterNo,
    regDateKey: dateUTCToKey(a.regDate),
    title: a.title,
    mainDgId: a.mainDgId,
    /* نام و سمت مجری نخست زمان ثبت/ارجاع — خوانده‌شده از مرجع پایدار «شخص»؛
       با جابه‌جایی مدیرکل عوض نمی‌شود و برای داده‌های قدیمی هم قابل جست‌وجوست */
    mainDgName: a.mainDg?.name ?? null,
    mainDgRole: a.mainDg?.roleTitle ?? null,
    /* مجریان چندگانه (مدیرکل‌ها + دفتر) — mainDgId/mainDgName همچنان «مجری نخست» برای سازگاری */
    mainDgIds: a.executors.length > 0 ? a.executors.map((e) => e.userId) : [a.mainDgId],
    /* نام مجریان زمان ثبت — هم‌تراز با mainDgIds؛ برای مجری حذف‌شده هم نام اصلی حفظ می‌شود */
    mainDgNames:
      a.executors.length > 0
        ? a.executors.map((e) => e.user?.name ?? null)
        : [a.mainDg?.name ?? null],
    ccDgIds: a.cc.map((c) => c.userId),
    /* نام رونوشت‌خوان زمان ثبت — برای مخاطب حذف‌شده هم نام اصلی حفظ می‌شود */
    ccDgNames: a.cc.map((c) => c.user?.name ?? null),
    importance: a.importance,
    deadlineDateKey: dateUTCToKey(a.deadlineDate),
    deadlineMin: a.deadlineMin,
    expectedAction: a.expectedAction,
    progress: a.progress,
    lastAction: a.lastAction,
    status: a.status,
    missionId: a.missionId,
    createdAt: a.createdAt.getTime(),
    updatedAt: a.updatedAt.getTime(),
    /* ثبت‌کننده و زمان ثبت — برای داده‌های قدیمی خالی است (بدون حدس) */
    createdById: a.createdById ?? null,
    createdByName: a.createdBy?.name ?? null,
    createdByRole: a.createdBy?.roleTitle ?? null,
    extRequest: a.extRequest
      ? {
          newDateKey: dateUTCToKey(a.extRequest.newDate),
          newMin: a.extRequest.newMin,
          reason: a.extRequest.reason,
          requestedAt: a.extRequest.requestedAt.getTime(),
        }
      : undefined,
    extRejectedReason: a.extRejectedReason ?? undefined,
    defectNote: a.defectNote ?? undefined,
    remindersSent: a.remindersSent,
    closedDateKey: dateUTCToKey(a.closedDate) ?? undefined,
    finalApprover: a.finalApprover ?? undefined,
    delayDays: a.delayDays ?? undefined,
    followUpDateKey: dateUTCToKey(a.followUpDate) ?? undefined,
    followUpLabel: a.followUpLabel ?? undefined,
    // متن کامل سند + ساعت دستور شفاهی — فقط نمای جزئیات؛ فهرست آنها را از مسیر
    // جزئیات می‌گیرد (کاهش حجم پاسخ فهرست)
    ...(list
      ? {}
      : {
          docContext:
            a.noteDoc?.context ??
            a.verbalDoc?.context ??
            a.councilDoc?.context ??
            a.memoDoc?.context ??
            undefined,
          orderMin: a.verbalDoc?.orderMin ?? undefined,
        }),
    /* اطلاعات اختصاصی مصوبه — منبع واحد برای پنجرهٔ «مصوبات»
       ردیف‌های قدیمی که هیچ دادهٔ مصوبه ندارند عمداً council نمی‌گیرند. */
    council:
      a.councilDoc &&
      (a.councilDoc.text ||
        a.councilDoc.authority ||
        a.councilDoc.adoptedDate ||
        a.councilDoc.subject ||
        a.councilDoc.planTitle ||
        (Array.isArray(a.councilDoc.steps) && a.councilDoc.steps.length > 0))
        ? {
            // موضوع مصوبه — حتی در فهرست می‌آید تا پنجرهٔ «مصوبات» ستون موضوع واقعی داشته باشد
            ...(a.councilDoc.subject ? { subject: a.councilDoc.subject } : {}),
            // متن کامل مصوبه فقط در نمای جزئیات — فهرست متادیتا را نشان می‌دهد
            ...(list ? {} : { text: a.councilDoc.text ?? "" }),
            adoptedDateKey: a.councilDoc.adoptedDate
              ? (dateUTCToKey(a.councilDoc.adoptedDate) ?? dateUTCToKey(a.regDate)!)
              : dateUTCToKey(a.regDate)!,
            authority: a.councilDoc.authority ?? "—",
            ...(a.councilDoc.meetingId ? { meetingId: a.councilDoc.meetingId } : {}),
            // نام طرح مرتبط — در فهرست هم می‌آید (چیپ طرح و نمای طرح‌ها بدون درخواست اضافه)
            ...(a.councilDoc.planTitle ? { planTitle: a.councilDoc.planTitle } : {}),
            steps: Array.isArray(a.councilDoc.steps)
              ? (a.councilDoc.steps as unknown as { id: string; title: string; done: boolean }[])
              : [],
            ...(list ? {} : a.councilDoc.obstacles ? { obstacles: a.councilDoc.obstacles } : {}),
            ...(list ? {} : a.councilDoc.finalResult ? { finalResult: a.councilDoc.finalResult } : {}),
          }
        : undefined,    /* اطلاعات اختصاصی مکاتبه — منبع واحد برای پنجرهٔ «مکاتبات»
       ردیف‌های قدیمی که نوع مکاتبه ندارند عمداً corr نمی‌گیرند تا حدس نزنیم. */
    corr:
      a.noteDoc && a.noteDoc.corrKind
        ? {
            sender: a.noteDoc.sender ?? "",
            receiver: a.noteDoc.receiver ?? "",
            corrKind: a.noteDoc.corrKind,
            needsReply: a.noteDoc.needsReply,
            ...(a.noteDoc.replyNote ? { replyNote: a.noteDoc.replyNote } : {}),
            ...(a.noteDoc.replyDate
              ? { replyDateKey: dateUTCToKey(a.noteDoc.replyDate) ?? undefined }
              : {}),
          }
        : undefined,    /* اطلاعات اختصاصی ابلاغیه — منبع واحد برای پنجرهٔ «ابلاغیه‌ها */
    circular: a.memoDoc
      ? {
          // شرح ابلاغیه (fallback متن کامل) فقط در نمای جزئیات
          ...(list ? {} : { description: a.memoDoc.description ?? a.memoDoc.context ?? "" }),
          publishDateKey: a.memoDoc.publishDate
            ? dateUTCToKey(a.memoDoc.publishDate)!
            : dateUTCToKey(a.regDate),
          source: a.memoDoc.source ?? "—",
          needsAction: a.memoDoc.needsAction,
          ...(a.memoDoc.planTitle ? { planTitle: a.memoDoc.planTitle } : {}),
          steps: (Array.isArray(a.memoDoc.steps) ? a.memoDoc.steps : []) as {
            id: string;
            title: string;
            done: boolean;
          }[],
          // بندهای ابلاغیه — فقط در نمای جزئیات (مثل شرح)
          ...(list
            ? {}
            : {
                clauses: (Array.isArray(a.memoDoc.clauses) ? a.memoDoc.clauses : []) as {
                  id: string;
                  text: string;
                }[],
              }),
          ...(a.memoDoc.result ? { result: a.memoDoc.result } : {}),
          ...(a.memoDoc.completionDate
            ? { completionDateKey: dateUTCToKey(a.memoDoc.completionDate) ?? undefined }
            : {}),
          recipients: a.memoDoc.recipients.map((r) => ({
            personId: r.personId,
            ...(r.name ? { name: r.name } : {}),
            ...(r.role ? { role: r.role } : {}),
            ackStatus: r.ackStatus as "not_acknowledged" | "acknowledged" | "declined",
            actionStatus: r.actionStatus as "pending" | "done",
            isInternal: r.isInternal,
            ...(r.actedAt ? { actedAt: r.actedAt.getTime() } : {}),
            ...(r.actionNote ? { actionNote: r.actionNote } : {}),
            ...(r.acknowledgedAt ? { acknowledgedAt: r.acknowledgedAt.getTime() } : {}),
            ...(r.ackNote ? { ackNote: r.ackNote } : {}),
          })),
        }
      : undefined,
    /* اطلاعات اختصاصی دستور شفاهی — منبع واحد برای پنجرهٔ «دستورات شفاهی» */
    verbal: a.verbalDoc
      ? {
          issuerLabel: a.verbalDoc.issuerLabel ?? "—",
          ...(a.verbalDoc.issuerPersonId ? { issuerPersonId: a.verbalDoc.issuerPersonId } : {}),
          receiverLabel: a.verbalDoc.receiverLabel ?? "—",
          ...(a.verbalDoc.receiverPersonId ? { receiverPersonId: a.verbalDoc.receiverPersonId } : {}),
          ...(a.verbalDoc.registrantPersonId ? { registrantPersonId: a.verbalDoc.registrantPersonId } : {}),
          issueDateKey:
            (a.verbalDoc.issueDate ? dateUTCToKey(a.verbalDoc.issueDate) : undefined) ??
            dateUTCToKey(a.regDate),
          // ساعت دستور شفاهی فقط در نمای جزئیات
          ...(list ? {} : { issueTime: a.verbalDoc.orderMin ?? 0 }),
          ...(a.verbalDoc.executionResult ? { executionResult: a.verbalDoc.executionResult } : {}),
          ...(a.verbalDoc.completionDate
            ? { completionDateKey: dateUTCToKey(a.verbalDoc.completionDate) ?? undefined }
            : {}),
        }
      : undefined,
  };
}

// ---------------- رویداد چرخهٔ تکلیف ----------------

/** رویدادهای چرخهٔ تکلیف — actor با نام برای نمایش در تایم‌لاین */
type EventWithActor = AssignmentEvent & {
  actor: { id: string; name: string; roleTitle: string } | null;
};

export function serializeAssignmentEvent(e: EventWithActor) {
  return {
    id: e.id,
    action: e.action,
    detail: e.detail,
    at: e.at.getTime(),
    actorId: e.actorId,
    actorName: e.actor?.name ?? null,
    actorRoleTitle: e.actor?.roleTitle ?? null,
  };
}
