// تبدیل رکوردهای دیتابیس (میلادی) به شکل قرارداد API (تاریخ شمسی)
// کلاینت هیچ‌گاه Date میلادی نمی‌بیند؛ همه‌چیز dateKey شمسی است.

import type {
  Assignment,
  AssignmentCc,
  AssignmentEvent,
  Contact,
  EventGuest,
  ExtRequest,
  NoteDoc,
  OrgUnit,
  SmsMessage,
  SmsReminder,
  MeetingOrgUnit,
  VerbalDoc,
  CouncilDoc,
  MemoDoc,
  Meeting,
  MeetingOwner,
  Mission,
  Notif,
  NotifRead,
  Participant,
  Recurrence,
  RequiredParticipant,
  AppSetting,
  User,
  Location,
  MemoRecipient,
} from "@prisma/client";
import { dateUTCToKey } from "./date";
import { Prisma } from "@prisma/client";
import type { TemplateRecord } from "./services/meeting-templates";

// ---------------- کاربر ----------------

/** کمینهٔ فیلدهای لازم برای شکل‌دهی کاربر در API (ساختاری — بدون وابستگی به select) */
export interface UserShape {
  id: string;
  name: string;
  roleTitle: string;
  userRole: User["userRole"];
  username: string;
  phone: string;
  color: string;
  photo: string | null;
  outOfOffice: boolean;
  isActive: boolean;
  deletedAt?: Date | null;
}

export function serializeUser(u: UserShape) {
  return {
    id: u.id,
    name: u.name,
    roleTitle: u.roleTitle,
    userRole: u.userRole,
    username: u.username,
    phone: u.phone,
    color: u.color,
    photo: u.photo,
    outOfOffice: u.outOfOffice,
    isActive: u.isActive,
    deleted: Boolean(u.deletedAt),
  };
}

/** شکل عمومی کاربر (بدون شناسه‌های ورود/تماس) — برای نمایش در فهرست‌ها */
export function serializePublicUser(u: UserShape) {
  return {
    id: u.id,
    name: u.name,
    roleTitle: u.roleTitle,
    userRole: u.userRole,
    color: u.color,
    photo: u.photo,
    outOfOffice: u.outOfOffice,
  };
}

// ---------------- رویداد ----------------

// ---------------- مکان ----------------

export function serializeLocation(l: Location) {
  return {
    id: l.id,
    name: l.name,
    kind: l.kind,
    capacity: l.capacity,
    isActive: l.isActive,
    sort: l.sort,
    createdAt: l.createdAt.getTime(),
  };
}

type MeetingWithRelations = Meeting & {
  owners: MeetingOwner[];
  participants: Participant[];
  required: RequiredParticipant[];
  recurrence: Recurrence | null;
  guests: EventGuest[];
  relatedUnits: (MeetingOrgUnit & { unit: OrgUnit })[];
  organizerUnit: OrgUnit | null;
  hostUnit: OrgUnit | null;
};

/** نقش‌هایی که یادداشت محرمانهٔ رویداد را می‌بینند (رئیس و مسئول دفتر) */
const MEETING_NOTE_ROLES: readonly string[] = ["boss", "secretary"];

/**
 * رویداد را برای قرارداد API می‌سازد.
 * `note` یادداشت «محرمانهٔ مسئول دفتر» است و تنها برای رئیس/مسئول دفتر
 * برگردانده می‌شود؛ برای سایر نقش‌ها رشتهٔ خالی می‌شود (وگرنه رازداری نقض می‌شد).
 */
export function serializeMeeting(m: MeetingWithRelations, viewer?: { userRole: string }) {
  const canSeeNote = !viewer || MEETING_NOTE_ROLES.includes(viewer.userRole);
  return {
    id: m.id,
    title: m.title,
    dateKey: dateUTCToKey(m.date),
    start: m.start,
    end: m.end,
    type: m.type,
    location: m.location,
    locationId: m.locationId,
    locationAddress: m.locationAddress ?? null,
    locationNotes: m.locationNotes ?? null,
    note: canSeeNote ? m.note : "",
    agenda: m.agenda ?? null,
    mealEnabled: m.mealEnabled,
    mealType: m.mealType ?? null,
    mealNotes: m.mealNotes ?? null,
    status: m.status,
    cancelReason: m.cancelReason,
    createdById: m.createdById ?? null,
    missionId: m.missionId,
    term: m.term,
    courseName: m.courseName,
    className: m.className,
    sessionNumber: m.sessionNumber,
    owners: m.owners.map((o) => o.userId),
    participants: m.participants.map((p) => ({
      personId: p.userId,
      status: p.status,
      ...(p.role ? { role: p.role } : {}),
    })),
    requiredParticipants: m.required.map((r) => r.userId),
    guests: m.guests.map((g) => ({
      id: g.id,
      name: g.name,
      position: g.position,
      org: g.org,
      mobile: g.mobile,
      role: g.role,
      contactId: g.contactId,
    })),
    organizerUnitId: m.organizerUnitId,
    organizerUnitName: m.organizerUnit?.name ?? null,
    hostUnitId: m.hostUnitId,
    hostUnitName: m.hostUnit?.name ?? null,
    relatedUnitIds: m.relatedUnits.map((r) => r.unitId),
    relatedUnitNames: m.relatedUnits.map((r) => r.unit.name),
    recurring: m.recurrence
      ? {
          pattern: m.recurrence.pattern,
          daysOfWeek: m.recurrence.daysOfWeek,
          dayOfMonth: m.recurrence.dayOfMonth ?? undefined,
          endDateKey: dateUTCToKey(m.recurrence.endDate) ?? undefined,
          occurrences: m.recurrence.occurrences ?? undefined,
        }
      : undefined,
    createdAt: m.createdAt.getTime(),
  };
}

// ---------------- مخاطبین / واحدها / پیامک ----------------

export function serializeContact(c: Contact) {
  return {
    id: c.id,
    name: c.name,
    mobile: c.mobile,
    position: c.position,
    org: c.org,
    notes: c.notes,
    createdAt: c.createdAt.getTime(),
  };
}

export function serializeOrgUnit(u: OrgUnit) {
  return {
    id: u.id,
    name: u.name,
    isActive: u.isActive,
  };
}

/** الگوی رویداد پرتکرار — کتابخانهٔ مشترک ثبت سریع */
export function serializeTemplate(t: TemplateRecord) {
  return {
    id: t.id,
    name: t.name,
    title: t.title,
    type: t.type,
    start: t.start,
    end: t.end,
    location: t.location,
    locationAddress: t.locationAddress,
    locationNotes: t.locationNotes,
    agenda: t.agenda,
    mealEnabled: t.mealEnabled,
    mealType: t.mealType,
    mealNotes: t.mealNotes,
    term: t.term,
    courseName: t.courseName,
    participants: t.participants,
    guests: t.guests,
    organizerUnitId: t.organizerUnitId,
    hostUnitId: t.hostUnitId,
    relatedUnitIds: t.relatedUnitIds,
    createdById: t.createdById,
    createdByName: t.createdBy?.name ?? null,
    lastUsedAt: t.lastUsedAt ? t.lastUsedAt.getTime() : null,
    createdAt: t.createdAt.getTime(),
  };
}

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

// ---------------- ماموریت ----------------

export function serializeMission(m: Prisma.MissionGetPayload<{ include: { companions: true; stops: true } }>) {
  return {
    id: m.id,
    title: m.title,
    destination: m.destination,
    startDateKey: dateUTCToKey(m.startDate),
    endDateKey: dateUTCToKey(m.endDate),
    note: m.note,
    closed: m.isClosed,
    companions: m.companions?.map((c) => c.userId),
    stops: (m.stops ?? []).map((st) => ({
      id: st.id,
      kind: st.kind,
      title: st.title,
      location: st.location,
      dateKey: dateUTCToKey(st.date),
      startMin: st.startMin,
      endMin: st.endMin,
      note: st.note,
      sort: st.sort,
      createdAt: st.createdAt.getTime(),
    })),
    contactFrom: m.contactFrom,
    contactTo: m.contactTo,
    createdAt: m.createdAt.getTime(),
  };
}

// ---------------- تکلیف ----------------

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
        : undefined,    /* اطلاعات اختصاصی ابلاغیه — منبع واحد برای پنجرهٔ «ابلاغیه‌ها» */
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

// ---------------- اعلان ----------------

type NotifWithReads = Notif & { reads: NotifRead[] };

/** اعلان از دید یک کاربر مشخص (read به‌ازای هر کاربر) */
export function serializeNotif(n: NotifWithReads, userId: string) {
  return {
    id: n.id,
    kind: n.kind,
    title: n.title,
    body: n.body,
    at: n.at.getTime(),
    read: n.reads.some((r) => r.userId === userId),
  };
}

// ---------------- تنظیمات ----------------

export function serializeSettings(s: AppSetting) {
  return {
    workDays: s.workDays,
    workStart: s.workStart,
    workEnd: s.workEnd,
    specialAlert: s.specialAlert,
    theme: s.theme,
    autoSync: s.autoSync,
    sysReminders: s.sysReminders,
    reminderLead: s.reminderLead,
    morningDigest: s.morningDigest,
    digestMin: s.digestMin,
    autoSmsReminder: s.autoSmsReminder,
    autoSmsReminderLead: s.autoSmsReminderLead,
    // عناوین جلسات پرتکرار (مصوبه) — Json؟ با نرمال‌سازی به آرایهٔ رشتهٔ تمیز
    councilTitles: Array.isArray(s.councilTitles)
      ? s.councilTitles.filter((t): t is string => typeof t === "string" && t.trim().length > 0)
      : [],
  };
}

// استاندارد کردن کاربر از رکورد Prisma به UserShape
export function toUserShape(u: {
  id: string;
  name: string | null;
  roleTitle: string | null;
  userRole: any;
  username: string | null;
  phone: string | null;
  color: string;
  photo: string | null;
  outOfOffice: boolean | null;
  isActive: boolean | null;
  deletedAt?: Date | string | null;
}): UserShape {
  return {
    id: u.id,
    name: u.name ?? "",
    roleTitle: u.roleTitle ?? "",
    userRole: (u.userRole ?? "secretary") as UserShape["userRole"],
    username: u.username ?? "",
    phone: u.phone ?? "",
    color: u.color,
    photo: u.photo,
    outOfOffice: u.outOfOffice ?? false,
    isActive: u.isActive ?? true,
    deletedAt: (u.deletedAt as Date | null | undefined) ?? null,
  };
}

// ---------------- پیوست/مستند و پیگیری ----------------

type ActorInfo = { id: string; name: string; roleTitle: string } | null;

type AttachmentRow = {
  id: string;
  assignmentId: string;
  kind: "link" | "reference";
  title: string;
  url: string | null;
  refNo: string | null;
  note: string | null;
  createdAt: Date;
  createdBy?: ActorInfo;
};

export function serializeAttachment(a: AttachmentRow) {
  return {
    id: a.id,
    kind: a.kind,
    title: a.title,
    url: a.url ?? null,
    refNo: a.refNo ?? null,
    note: a.note ?? null,
    createdAt: a.createdAt.getTime(),
    createdByName: a.createdBy?.name ?? null,
    createdByRole: a.createdBy?.roleTitle ?? null,
  };
}

type FollowUpRow = {
  id: string;
  assignmentId: string;
  note: string;
  progress: number | null;
  dueDate: Date | null;
  createdAt: Date;
  createdBy?: ActorInfo;
};

export function serializeFollowUp(f: FollowUpRow) {
  return {
    id: f.id,
    note: f.note,
    progress: f.progress ?? null,
    dueDateKey: f.dueDate ? dateUTCToKey(f.dueDate) : null,
    createdAt: f.createdAt.getTime(),
    createdByName: f.createdBy?.name ?? null,
    createdByRole: f.createdBy?.roleTitle ?? null,
  };
}
