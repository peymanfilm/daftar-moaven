// منطق دامنهٔ تکالیف — چرخهٔ کامل اقدام، جدا از لایهٔ HTTP

import type { AssignmentStatus, Prisma, MemoAckStatus } from "@prisma/client";
import { prisma } from "@/lib/db";
import { ApiError } from "../http";
import { dateUTCToKey, keyToDateUTC, todayKey } from "../date";
import { diffDaysKeys } from "@/lib/jalali";
import type { CreateAssignmentInput } from "../validators";
import { createNotif } from "./notifs";
import type { AuthUser } from "../auth";

/** روابطی که همیشه همراه تکلیف برگردانده می‌شوند */
export const assignmentInclude = {
  cc: true,
  extRequest: true,
  noteDoc: true,
  verbalDoc: true,
  councilDoc: true,
  memoDoc: { include: { recipients: true } },
} satisfies Prisma.AssignmentInclude;

/** روابط + تاریخچهٔ رویدادها (فقط برای صفحهٔ جزئیات) */
export const assignmentDetailInclude = {
  ...assignmentInclude,
  events: {
    orderBy: { at: "desc" },
    include: { actor: { select: { id: true, name: true, roleTitle: true } } },
  },
} satisfies Prisma.AssignmentInclude;

export type AssignmentDetail = Prisma.AssignmentGetPayload<{
  include: typeof assignmentDetailInclude;
}>;

// ---------------- کنترل دسترسی ----------------

/** نقش‌هایی که می‌توانند دربارهٔ تمدید/اختتام تصمیم بگیرند (دبیرخانه و رئیس) */
const DECISION_ROLES = ["boss", "secretary"] as const;

function isDecisionMaker(user: AuthUser): boolean {
  return (DECISION_ROLES as readonly string[]).includes(user.userRole);
}

/**
 * مجری (مدیرکل پاسخگو) یا رونوشت‌ها اجازهٔ ثبت پیشرفت/اعلام پایان دارند؛
 * تصمیم‌های دبیرخانه (تمدید، اختتام، خاتمه، بازگشایی، تذکر) برای رئیس/دفتر است.
 */
function assertCanAct(a: AssignmentWithRelations, user: AuthUser): void {
  if (isDecisionMaker(user)) return;
  const isMain = a.mainDgId === user.id;
  const isCc = a.cc.some((c) => c.userId === user.id);
  if (!isMain && !isCc) {
    throw ApiError.forbidden("شما مجری یا رونوشت این تکلیف نیستید");
  }
}

function assertDecisionMaker(user: AuthUser): void {
  if (!isDecisionMaker(user)) {
    throw ApiError.forbidden("این تصمیم فقط برای رئیس یا مسئول دفتر مجاز است");
  }
}

type AssignmentWithRelations = Prisma.AssignmentGetPayload<{ include: typeof assignmentInclude }>;

/** لیست تکالیف با فیلترهای اختیاری */
export async function listAssignments(filter: {
  status?: AssignmentStatus;
  mainDgId?: string;
  missionId?: string;
  includeArchived?: boolean;
}) {
  return prisma.assignment.findMany({
    where: {
      ...(filter.status ? { status: filter.status } : {}),
      ...(filter.mainDgId ? { mainDgId: filter.mainDgId } : {}),
      ...(filter.missionId ? { missionId: filter.missionId } : {}),
      ...(filter.includeArchived === false ? { NOT: { status: "archived" } } : {}),
    },
    include: assignmentInclude,
    orderBy: [{ status: "asc" }, { deadlineDate: "asc" }],
  });
}

export async function getAssignment(id: string) {
  const a = await prisma.assignment.findUnique({ where: { id }, include: assignmentInclude });
  if (!a) throw ApiError.notFound("تکلیف یافت نشد");
  return a;
}

/** جزئیات کامل تکلیف همراه با تاریخچهٔ رویدادها */
export async function getAssignmentDetail(id: string): Promise<AssignmentDetail> {
  const a = await prisma.assignment.findUnique({ where: { id }, include: assignmentDetailInclude });
  if (!a) throw ApiError.notFound("تکلیف یافت نشد");
  return a;
}

// ---------------- ساخت/به‌روزرسانی اسناد اختصاصی (ابلاغیه / دستور شفاهی) ----------------

type VerbalInfoInput = NonNullable<CreateAssignmentInput["verbal"]>;
type CircularInfoInput = NonNullable<CreateAssignmentInput["circular"]>;
type CircularRecipientInput = CircularInfoInput["recipients"][number];

/** دادهٔ ایجاد/به‌روزرسانی VerbalDoc از بارfare اختصاصی کلاینت */
function verbalDocData(
  v: VerbalInfoInput | null | undefined,
  context: string | null | undefined,
  orderMin: number | null | undefined,
) {
  return {
    context: context ?? null,
    orderMin: v?.issueTime ?? orderMin ?? null,
    ...(v
      ? {
          issuerLabel: v.issuerLabel,
          ...(v.issuerPersonId ? { issuerPersonId: v.issuerPersonId } : {}),
          receiverLabel: v.receiverLabel,
          ...(v.receiverPersonId ? { receiverPersonId: v.receiverPersonId } : {}),
          ...(v.registrantPersonId ? { registrantPersonId: v.registrantPersonId } : {}),
          issueDate: keyToDateUTC(v.issueDateKey),
          ...(v.executionResult ? { executionResult: v.executionResult } : {}),
          ...(v.completionDateKey ? { completionDate: keyToDateUTC(v.completionDateKey) } : {}),
        }
      : {}),
  };
}

/** رکوردهای مخاطبان ابلاغیه — با فیلتر شناسه‌های تکراری */
function memoRecipientCreateData(recs: CircularRecipientInput[]) {
  const unique = new Map<string, CircularRecipientInput>();
  for (const r of recs) if (!unique.has(r.personId)) unique.set(r.personId, r);
  return [...unique.values()].map((r) => ({
    personId: r.personId,
    name: r.name ?? null,
    role: r.role ?? null,
    ackStatus: r.ackStatus,
    acknowledgedAt: r.ackStatus === "not_acknowledged" ? null : new Date(),
  }));
}

/** دادهٔ ایجاد MemoDoc از بارfare اختصاصی کلاینت */
function memoDocData(
  c: CircularInfoInput | null | undefined,
  context: string | null | undefined,
) {
  return {
    context: context ?? null,
    ...(c
      ? {
          description: c.description,
          source: c.source,
          publishDate: keyToDateUTC(c.publishDateKey),
          ...(c.result ? { result: c.result } : {}),
          ...(c.completionDateKey ? { completionDate: keyToDateUTC(c.completionDateKey) } : {}),
          recipients: { create: memoRecipientCreateData(c.recipients) },
        }
      : {}),
  };
}

/** ثبت تکلیف جدید + رویداد «created» */
export async function createAssignment(input: CreateAssignmentInput, actorId: string) {
  const { cc, followUpDate, missionId, orderMin, docContext, followUpLabel, mainDgId, circular, verbal, ...rest } = input;

  return prisma.assignment.create({
    data: {
      ...rest,
      regDate: keyToDateUTC(rest.regDate),
      deadlineDate: keyToDateUTC(rest.deadlineDate),
      followUpDate: followUpDate ? keyToDateUTC(followUpDate) : null,
      mainDg: { connect: { id: mainDgId } },
      ...(missionId ? { mission: { connect: { id: missionId } } } : {}),
      followUpLabel: followUpLabel ?? null,
      ...(rest.docType === "note"
        ? { noteDoc: { create: { context: docContext ?? null } } }
        : rest.docType === "verbal"
          ? { verbalDoc: { create: verbalDocData(verbal, docContext, orderMin ?? null) } }
          : rest.docType === "council"
            ? { councilDoc: { create: { context: docContext ?? null } } }
            : rest.docType === "memo"
              ? { memoDoc: { create: memoDocData(circular, docContext) } }
              : {}),
      progress: 0,
      lastAction: "ثبت و ابلاغ دستور به کارتابل مدیرکل",
      status: "active",
      cc: { create: cc.map((userId) => ({ userId })) },
      events: {
        create: {
          action: "created",
          detail: "ثبت و ابلاغ دستور به کارتابل مدیرکل",
          actorId,
        },
      },
    },
    include: assignmentInclude,
  });
}

/** ویرایش فیلدهای تکلیف (بدون تغییر وضعیت چرخه) */
export async function updateAssignment(
  id: string,
  patch: Partial<CreateAssignmentInput>,
) {
  const a = await getAssignment(id);
  const { cc, followUpDate, missionId, docContext, orderMin, mainDgId, circular, verbal, ...rest } = patch;

  // Find which document field is relevant (existing doc on assignment takes priority)
  const docFieldFromAssignment =
    a.noteDoc ? "noteDoc" :
    a.verbalDoc ? "verbalDoc" :
    a.councilDoc ? "councilDoc" :
    a.memoDoc ? "memoDoc" :
    null;

  // Fall back to patch.docType if no existing doc field
  const relKey = docFieldFromAssignment ?? (patch.docType ? `${patch.docType}Doc` : undefined);

  const docChanged = docContext !== undefined || orderMin !== undefined;

  return prisma.assignment.update({
    where: { id },
    data: {
      ...rest,
      ...(rest.regDate ? { regDate: keyToDateUTC(rest.regDate) } : {}),
      ...(rest.deadlineDate ? { deadlineDate: keyToDateUTC(rest.deadlineDate) } : {}),
      ...(followUpDate !== undefined
        ? { followUpDate: followUpDate ? keyToDateUTC(followUpDate) : null }
        : {}),
      ...(mainDgId !== undefined ? { mainDg: { connect: { id: mainDgId } } } : {}),
      ...(missionId !== undefined
        ? { mission: missionId ? { connect: { id: missionId } } : { disconnect: true } }
        : {}),
      ...(cc ? { cc: { deleteMany: {}, create: cc.map((userId) => ({ userId })) } } : {}),
      // اطلاعات اختصاصی ابلاغیه — در صورت ارسال بارfare جدید، سند را همان‌جا به‌روز می‌کنیم
      ...(circular
        ? {
            memoDoc: a.memoDoc
              ? {
                  update: {
                    ...memoDocData(circular, a.memoDoc.context ?? docContext),
                    recipients: { deleteMany: {}, create: memoRecipientCreateData(circular.recipients) },
                  },
                }
              : { create: memoDocData(circular, docContext) },
          }
        : {}),
      // اطلاعات اختصاصی دستور شفاهی — در صورت ارسال بارfare جدید
      ...(verbal
        ? {
            verbalDoc: a.verbalDoc
              ? { update: verbalDocData(verbal, docContext, orderMin ?? null) }
              : { create: verbalDocData(verbal, docContext, orderMin ?? null) },
          }
        : {}),
      ...(docChanged && relKey === "noteDoc"
        ? { noteDoc: { update: { context: docContext !== undefined ? docContext : a.noteDoc!.context } } }
        : docChanged && relKey === "verbalDoc" && !verbal
          ? {
              verbalDoc: {
                update: {
                  context: docContext !== undefined ? docContext : a.verbalDoc!.context,
                  orderMin: orderMin !== undefined ? orderMin : a.verbalDoc!.orderMin,
                },
              },
            }
          : docChanged && relKey === "councilDoc"
            ? { councilDoc: { update: { context: docContext !== undefined ? docContext : a.councilDoc!.context } } }
            : docChanged && relKey === "memoDoc" && !circular
              ? { memoDoc: { update: { context: docContext !== undefined ? docContext : a.memoDoc!.context } } }
              : {}),
    },
    include: assignmentInclude,
  });
}

/** ثبت پیشرفت — رسیدن به ۱۰۰ خودکار به «در انتظار اختتام» می‌برد */
export async function recordProgress(
  id: string,
  progress: number,
  lastAction: string,
  user: AuthUser,
) {
  const current = await getAssignment(id);
  assertCanAct(current, user);
  if (current.status === "archived") {
    throw ApiError.conflict("تکلیف بایگانی‌شده قابل تغییر نیست");
  }

  const nextStatus: AssignmentStatus = progress >= 100 ? "awaiting_closure" : current.status;

  return prisma.assignment.update({
    where: { id },
    data: {
      progress,
      lastAction,
      status: nextStatus,
      events: {
        create: {
          action: "progress",
          detail: `پیشرفت ${progress}٪ — ${lastAction}`,
          actorId: user.id,
        },
      },
    },
    include: assignmentInclude,
  });
}

/** درخواست تمدید مهلت */
export async function requestExtension(
  id: string,
  input: { newDate: string; newMin: number; reason: string },
  user: AuthUser,
) {
  const current = await getAssignment(id);
  assertCanAct(current, user);
  if (current.status === "archived") {
    throw ApiError.conflict("تکلیف بایگانی‌شده قابل تمدید نیست");
  }
  if (current.status === "awaiting_ext") {
    throw ApiError.conflict("درخواست تمدید قبلاً ثبت شده است");
  }

  return prisma.assignment.update({
    where: { id },
    data: {
      status: "awaiting_ext",
      extRequest: {
        upsert: {
          create: {
            newDate: keyToDateUTC(input.newDate),
            newMin: input.newMin,
            reason: input.reason,
          },
          update: {
            newDate: keyToDateUTC(input.newDate),
            newMin: input.newMin,
            reason: input.reason,
            requestedAt: new Date(),
          },
        },
      },
      events: {
        create: { action: "request_ext", detail: input.reason, actorId: user.id },
      },
    },
    include: assignmentInclude,
  });
}

/** تصمیم دفتر دربارهٔ تمدید — تایید مهلت جدید را اعمال می‌کند، رد مهلت قبلی را نگه می‌دارد */
export async function resolveExtension(id: string, approve: boolean, user: AuthUser) {
  const current = await getAssignment(id);
  assertDecisionMaker(user);
  if (!current.extRequest) throw ApiError.badRequest("درخواست تمدیدی وجود ندارد");

  const req = current.extRequest;

  const updated = await prisma.assignment.update({
    where: { id },
    data: {
      status: "active",
      ...(approve
        ? { deadlineDate: req.newDate, deadlineMin: req.newMin }
        : { extRejectedReason: "درخواست تمدید رد شد" }),
      extRequest: { delete: true },
      events: {
        create: {
          action: approve ? "approve_ext" : "reject_ext",
          detail: approve
            ? `مهلت به ${dateUTCToKey(req.newDate)} تمدید شد`
            : "درخواست تمدید رد شد و مهلت قبلی حفظ شد",
          actorId: user.id,
        },
      },
    },
    include: assignmentInclude,
  });

  await createNotif({
    kind: approve ? "info" : "rejected",
    title: approve ? "تمدید مهلت تایید شد" : "درخواست تمدید رد شد",
    body: `«${current.title}» — ${approve ? `مهلت جدید: ${dateUTCToKey(req.newDate)}` : "مهلت قبلی حفظ شد"}`,
    authorId: user.id,
  });

  return updated;
}

/** اعلام پایان اقدام توسط مجری (فقط با پیشرفت ۱۰۰) */
export async function submitClosure(id: string, user: AuthUser) {
  const current = await getAssignment(id);
  assertCanAct(current, user);
  if (current.progress < 100) {
    throw ApiError.badRequest("برای اعلام پایان، پیشرفت باید ۱۰۰٪ باشد");
  }
  if (current.status === "archived") {
    throw ApiError.conflict("تکلیف قبلاً بایگانی شده است");
  }

  return prisma.assignment.update({
    where: { id },
    data: {
      status: "awaiting_closure",
      events: { create: { action: "submit_closure", detail: "اعلام پایان اقدام", actorId: user.id } },
    },
    include: assignmentInclude,
  });
}

/** تصمیم دفتر دربارهٔ اختتام — تایید = بایگانی، رد = بازگشت به چرخه با ذکر نقص */
export async function resolveClosure(
  id: string,
  approve: boolean,
  user: AuthUser,
  defectNote?: string,
) {
  const current = await getAssignment(id);
  assertDecisionMaker(user);
  if (current.status !== "awaiting_closure") {
    throw ApiError.badRequest("این تکلیف در وضعیت انتظار اختتام نیست");
  }

  if (approve) {
    const today = todayKey();
    const deadline = dateKeyOf(current.deadlineDate);
    const delay = diffDaysKeys(today, deadline);

    const archived = await prisma.assignment.update({
      where: { id },
      data: {
        status: "archived",
        closedDate: keyToDateUTC(today),
        finalApprover: "office",
        delayDays: delay,
        events: {
          create: {
            action: "approve_closure",
            detail: `تایید نهایی و بایگانی (${delay > 0 ? `${delay} روز تاخیر` : delay < 0 ? `${-delay} روز تعجیل` : "در موعد"})`,
            actorId: user.id,
          },
        },
      },
      include: assignmentInclude,
    });

    await createNotif({
      kind: "info",
      title: "تکلیف بایگانی شد",
      body: `«${current.title}» تایید نهایی و بایگانی شد${
        delay > 0 ? ` (${delay} روز تاخیر)` : delay < 0 ? ` (${-delay} روز تعجیل)` : " (در موعد)"
      }.`,
      authorId: user.id,
    });

    return archived;
  }

  if (!defectNote?.trim()) {
    throw ApiError.badRequest("برای رد اختتام، ذکر نقص الزامی است");
  }

  const reopened = await prisma.assignment.update({
    where: { id },
    data: {
      status: "active",
      progress: 90,
      defectNote,
      events: { create: { action: "reject_closure", detail: defectNote, actorId: user.id } },
    },
    include: assignmentInclude,
  });

  await createNotif({
    kind: "rejected",
    title: "اختتام تکلیف رد شد",
    body: `«${current.title}» با ذکر نقص بازگردانده شد: ${defectNote}`,
    authorId: user.id,
  });

  return reopened;
}

/** خاتمهٔ مستقیم توسط دفتر */
export async function terminateAssignment(id: string, user: AuthUser) {
  const current = await getAssignment(id);
  assertDecisionMaker(user);
  if (current.status === "archived") throw ApiError.conflict("تکلیف قبلاً بایگانی شده است");

  const today = todayKey();
  const delay = diffDaysKeys(today, dateKeyOf(current.deadlineDate));

  return prisma.assignment.update({
    where: { id },
    data: {
      status: "archived",
      closedDate: keyToDateUTC(today),
      finalApprover: "office",
      delayDays: delay,
      events: { create: { action: "terminate", detail: "خاتمهٔ مستقیم توسط دفتر", actorId: user.id } },
    },
    include: assignmentInclude,
  });
}

/** بازگشایی تکلیف بایگانی‌شده */
export async function reopenAssignment(id: string, user: AuthUser) {
  const current = await getAssignment(id);
  assertDecisionMaker(user);
  if (current.status !== "archived") throw ApiError.badRequest("این تکلیف بایگانی نشده است");

  return prisma.assignment.update({
    where: { id },
    data: {
      status: "active",
      closedDate: null,
      finalApprover: null,
      delayDays: null,
      events: { create: { action: "reopen", detail: "بازگشایی و احیای تکلیف", actorId: user.id } },
    },
    include: assignmentInclude,
  });
}

/** ارسال تذکر پیگیری */
export async function sendReminder(id: string, user: AuthUser) {
  const current = await getAssignment(id);
  assertDecisionMaker(user);
  if (current.status === "archived") throw ApiError.conflict("تکلیف بایگانی‌شده نیاز به تذکر ندارد");

  const updated = await prisma.assignment.update({
    where: { id },
    data: {
      remindersSent: { increment: 1 },
      events: { create: { action: "reminder", detail: "تذکر پیگیری ارسال شد", actorId: user.id } },
    },
    include: assignmentInclude,
  });

  await createNotif({
    kind: "reminder",
    title: "تذکر پیگیری",
    body: `تذکر پیگیری «${current.title}» ارسال شد.`,
    authorId: user.id,
  });

  return updated;
}

/** پیوند/بازکردن پیوند تکلیف به ماموریت */
export async function setAssignmentMission(
  id: string,
  missionId: string | null,
  user: AuthUser,
) {
  const current = await getAssignment(id);
  assertCanAct(current, user);
  return prisma.assignment.update({
    where: { id },
    data: {
      missionId,
      events: {
        create: {
          action: "mission_link",
          detail: missionId ? "پیوند به ماموریت" : "پیوند ماموریت باز شد",
          actorId: user.id,
        },
      },
    },
    include: assignmentInclude,
  });
}

/** تاریخ یک ستون @db.Date را به dateKey شمسی تبدیل می‌کند (کمکی داخلی) */
function dateKeyOf(date: Date): string {
  return dateUTCToKey(date) as string;
}

// ---------------- رؤیت ابلاغیه ----------------

/** ثبت رؤیت/رد یک مخاطب ابلاغیه — خودِ مخاطب یا دبیرخانه */
export async function ackCircular(
  id: string,
  input: { personId: string; ackStatus: MemoAckStatus; note?: string | null },
  user: AuthUser,
) {
  const a = await getAssignment(id);
  if (a.docType !== "memo" || !a.memoDoc) {
    throw ApiError.conflict("این تکلیف ابلاغیه نیست و وضعیت رؤیت ندارد");
  }
  const isSelf = input.personId === user.id;
  if (!isSelf && !isDecisionMaker(user)) {
    throw ApiError.forbidden("فقط خودِ مخاطب یا دبیرخانه می‌تواند رؤیت ثبت کند");
  }

  const acknowledgedAt = input.ackStatus === "not_acknowledged" ? null : new Date();

  await prisma.memoRecipient.upsert({
    where: { memoId_personId: { memoId: a.memoDoc.id, personId: input.personId } },
    create: {
      memoId: a.memoDoc.id,
      personId: input.personId,
      ackStatus: input.ackStatus,
      acknowledgedAt,
      ackNote: input.note ?? null,
    },
    update: {
      ackStatus: input.ackStatus,
      acknowledgedAt,
      ackNote: input.note ?? null,
    },
  });

  return prisma.assignment.findUnique({ where: { id }, include: assignmentInclude });
}
