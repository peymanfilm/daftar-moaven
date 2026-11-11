// منطق دامنهٔ تکالیف — چرخهٔ کامل اقدام، جدا از لایهٔ HTTP

import type { AssignmentStatus, DocType, Importance, Prisma, MemoAckStatus } from "@prisma/client";
import { prisma } from "@/lib/db";
import { ApiError } from "../http";
import { assignmentVisibility, EXTENSION_DECIDER_ROLE, type Viewer } from "../scope";
import { dateUTCToKey, keyToDateUTC, todayKey } from "../date";
import { diffDaysKeys } from "@/lib/jalali";
import type { CreateAssignmentInput } from "../validators";
import { createNotif } from "./notifs";
import type { AuthUser } from "../auth";

/** روابطی که همیشه همراه تکلیف برگردانده می‌شوند */
export const assignmentInclude = {
  // نام رونوشت‌خوان زمان ثبت — برای حفظ سابقه حتی پس از حذف نرمِ کاربر
  cc: { include: { user: { select: { name: true, roleTitle: true } } } },
  extRequest: true,
  noteDoc: true,
  verbalDoc: true,
  councilDoc: true,
  memoDoc: { include: { recipients: true } },
  createdBy: { select: { id: true, name: true, roleTitle: true } },
  // مجری زمان ثبت/ارجاع — مرجع پایدار با «شخص»، نه با «مدیرِ فعلیِ اداره کل»
  mainDg: { select: { id: true, name: true, roleTitle: true } },
} satisfies Prisma.AssignmentInclude;

/** روابط + تاریخچهٔ رویدادها (فقط برای صفحهٔ جزئیات) */
export const assignmentDetailInclude = {
  ...assignmentInclude,
  events: {
    orderBy: { at: "desc" },
    include: { actor: { select: { id: true, name: true, roleTitle: true, userRole: true } } },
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
 * پاسخ (پیشرفت/اعلام پایان) فقط برای مجری اصلی یا دفتر است.
 * رونوشت‌ها فقط مشاهده می‌کنند؛ در تکلیف مشترک، فیلد پاسخ مشترک است و
 * اجازهٔ نوشتن برای رونوشت باعث بازنویسی پاسخ مدیرکل دیگر می‌شد.
 */
function assertCanAct(a: AssignmentWithRelations, user: AuthUser): void {
  if (isDecisionMaker(user)) return;
  if (a.mainDgId !== user.id) {
    throw ApiError.forbidden("فقط مجری اصلی این تکلیف می‌تواند پاسخ ثبت کند");
  }
}

function assertDecisionMaker(user: AuthUser): void {
  if (!isDecisionMaker(user)) {
    throw ApiError.forbidden("این تصمیم فقط برای رئیس یا مسئول دفتر مجاز است");
  }
}

type AssignmentWithRelations = Prisma.AssignmentGetPayload<{ include: typeof assignmentInclude }>;

/** لیست تکالیف با فیلترهای اختیاری */
export async function listAssignments(
  filter: {
  status?: AssignmentStatus;
  mainDgId?: string;
  missionId?: string;
  includeArchived?: boolean;
  docType?: DocType;
  importance?: Importance;
  q?: string;
  fromKey?: string;
  toKey?: string;
  unit?: string;
  overdue?: boolean;
  dueSoon?: boolean;
  sort?: "deadline" | "created" | "priority";
  },
  viewer?: Viewer,
) {
  const where: Prisma.AssignmentWhereInput = {
    ...(viewer ? assignmentVisibility(viewer) : {}),
    ...(filter.status ? { status: filter.status } : {}),
    ...(filter.mainDgId ? { mainDgId: filter.mainDgId } : {}),
    ...(filter.missionId ? { missionId: filter.missionId } : {}),
    ...(filter.docType ? { docType: filter.docType } : {}),
    ...(filter.importance ? { importance: filter.importance } : {}),
    ...(filter.includeArchived === false ? { NOT: { status: "archived" } } : {}),
    // واحد سازمانی = عنوان سازمانی مسئول اصلی (مدل واحد جدا در پروژه وجود ندارد)
    ...(filter.unit ? { mainDg: { roleTitle: filter.unit } } : {}),
    ...((filter.fromKey || filter.toKey) && {
      deadlineDate: {
        ...(filter.fromKey ? { gte: keyToDateUTC(filter.fromKey) } : {}),
        ...(filter.toKey ? { lte: keyToDateUTC(filter.toKey) } : {}),
      },
    }),
    ...(filter.q
      ? {
          OR: [
            { title: { contains: filter.q, mode: "insensitive" } },
            { letterNo: { contains: filter.q, mode: "insensitive" } },
            { expectedAction: { contains: filter.q, mode: "insensitive" } },
            { lastAction: { contains: filter.q, mode: "insensitive" } },
          ],
        }
      : {}),
  };

  const orderBy: Prisma.AssignmentOrderByWithRelationInput[] =
    filter.sort === "created"
      ? [{ createdAt: "desc" }]
      : filter.sort === "priority"
        ? [{ importance: "desc" }, { deadlineDate: "asc" }, { deadlineMin: "asc" }]
        : [{ status: "asc" }, { deadlineDate: "asc" }, { deadlineMin: "asc" }];

  const rows = await prisma.assignment.findMany({ where, include: assignmentInclude, orderBy });

  // «دارای تأخیر» و «نزدیک موعد» از موعد و وضعیت محاسبه می‌شوند — نه با ورود دستی
  if (filter.overdue || filter.dueSoon) {
    const now = Date.now();
    return rows.filter((a) => {
      if (a.status === "archived") return false;
      const dueAt = a.deadlineDate.getTime() + a.deadlineMin * 60_000;
      if (filter.overdue && dueAt >= now) return false;
      if (filter.dueSoon && (dueAt < now || dueAt > now + 48 * 60 * 60_000)) return false;
      return true;
    });
  }

  return rows;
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

type CorrInfoInput = NonNullable<CreateAssignmentInput["corr"]>;
type CouncilInfoInput = NonNullable<CreateAssignmentInput["council"]>;
type VerbalInfoInput = NonNullable<CreateAssignmentInput["verbal"]>;
type CircularInfoInput = NonNullable<CreateAssignmentInput["circular"]>;
type CircularRecipientInput = CircularInfoInput["recipients"][number];

/** دادهٔ ایجاد/به‌روزرسانی VerbalDoc از بارfare اختصاصی کلاینت.
 *  ثبت‌کننده همیشه کاربر واردشدهٔ سمت سرور است — مقدار کلاینت قابل اعتماد نیست. */
function verbalDocData(
  v: VerbalInfoInput | null | undefined,
  context: string | null | undefined,
  orderMin: number | null | undefined,
  actorId: string,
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
          registrantPersonId: actorId,
          issueDate: keyToDateUTC(v.issueDateKey),
          ...(v.executionResult ? { executionResult: v.executionResult } : {}),
          ...(v.completionDateKey ? { completionDate: keyToDateUTC(v.completionDateKey) } : {}),
        }
      : {}),
  };
}

/** رکوردهای مخاطبان ابلاغیه — با فیلتر شناسه‌های تکراری.
 *  `isInternal` از دیتابیس تشخیص داده می‌شود: فقط مخاطبی که هویت او در سامانه
 *  معلوم است می‌تواند رؤیت/اقدام ثبت کند؛ مخاطب خارجی همیشه false می‌ماند. */
async function resolveRecipientsCreate(recs: CircularRecipientInput[]) {
  const unique = new Map<string, CircularRecipientInput>();
  for (const r of recs) if (!unique.has(r.personId)) unique.set(r.personId, r);
  const ids = [...unique.keys()];
  const known = ids.length
    ? new Set(
        (await prisma.user.findMany({ where: { id: { in: ids } }, select: { id: true } })).map(
          (u) => u.id,
        ),
      )
    : new Set<string>();
  return [...unique.values()].map((r) => ({
    personId: r.personId,
    name: r.name ?? null,
    role: r.role ?? null,
    ackStatus: r.ackStatus,
    acknowledgedAt: r.ackStatus === "not_acknowledged" ? null : new Date(),
    isInternal: known.has(r.personId),
  }));
}

/** دادهٔ ایجاد MemoDoc از بار اختصاصی کلاینت */
function memoDocData(
  c: CircularInfoInput | null | undefined,
  context: string | null | undefined,
  recipients?: Awaited<ReturnType<typeof resolveRecipientsCreate>>,
) {
  return {
    context: context ?? null,
    ...(c
      ? {
          description: c.description,
          source: c.source,
          publishDate: keyToDateUTC(c.publishDateKey),
          needsAction: c.needsAction,
          ...(c.result ? { result: c.result } : {}),
          ...(c.completionDateKey ? { completionDate: keyToDateUTC(c.completionDateKey) } : {}),
          recipients: { create: recipients ?? [] },
        }
      : {}),
  };
}

/** پیشرفت محاسبه‌شده از نسبت مراحل انجام‌شده — null یعنی مرحله‌ای تعریف نشده */
function councilProgress(c?: CouncilInfoInput | null): number | null {
  const steps = c?.steps ?? [];
  if (steps.length === 0) return null;
  return Math.round((steps.filter((s) => s.done).length / steps.length) * 100);
}

/** دادهٔ ایجاد/به‌روزرسانی CouncilDoc از بار اختصاصی مصوبه */
function councilDocData(c?: CouncilInfoInput | null, context?: string | null) {
  return {
    context: context ?? null,
    ...(c
      ? {
          text: c.text || null,
          authority: c.authority || null,
          adoptedDate: c.adoptedDateKey ? keyToDateUTC(c.adoptedDateKey) : null,
          meetingId: c.meetingId ?? null,
          steps: (c.steps ?? []) as unknown as Prisma.InputJsonValue,
          obstacles: c.obstacles ?? null,
          finalResult: c.finalResult ?? null,
        }
      : {}),
  };
}
/** دادهٔ ایجاد/به‌روزرسانی NoteDoc از بار اختصاصی مکاتبه */
function corrDocData(c?: CorrInfoInput | null, context?: string | null) {
  return {
    context: context ?? null,
    ...(c
      ? {
          sender: c.sender || null,
          receiver: c.receiver || null,
          corrKind: c.corrKind,
          needsReply: c.needsReply,
          replyDate: c.replyDateKey ? keyToDateUTC(c.replyDateKey) : null,
          replyNote: c.replyNote ? c.replyNote : null,
        }
      : {}),
  };
}
/**
 * مجری تکلیف فقط مدیرکل فعال است — کنترل سمت سرور تا «معاون پژوهش» و سایر نقش‌ها
 * از هیچ مسیری (اپ موبایل، پنل مدیریت یا API) به‌عنوان مجری پذیرفته نشوند.
 * کاربر یافت‌شده برگردانده می‌شود تا در رویداد «تغییر مجری» نام واقعی ثبت شود.
 */
async function assertDirectorExecutor(mainDgId: string) {
  const u = await prisma.user.findFirst({
    where: { id: mainDgId, deletedAt: null, isActive: true },
    select: { id: true, name: true, roleTitle: true, userRole: true },
  });
  if (!u) throw ApiError.badRequest("مجری انتخاب‌شده در سامانه یافت نشد");
  if (u.userRole !== "director") {
    throw ApiError.badRequest("مجری تکلیف باید مدیرکل باشد — انتخاب معاون یا سایر نقش‌ها مجاز نیست");
  }
  return u;
}

/** ثبت تکلیف جدید + رویداد «created» */
export async function createAssignment(input: CreateAssignmentInput, actorId: string) {
  const { cc, followUpDate, missionId, orderMin, docContext, followUpLabel, mainDgId, circular, verbal, corr, council, ...rest } = input;
  const memoRecipients = circular ? await resolveRecipientsCreate(circular.recipients) : undefined;

  // مجری فقط مدیرکل فعال است — کنترل سمت سرور مستقل از رابط کاربری
  await assertDirectorExecutor(mainDgId);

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
        ? { noteDoc: { create: corrDocData(corr, docContext) } }
        : rest.docType === "verbal"
          ? { verbalDoc: { create: verbalDocData(verbal, docContext, orderMin ?? null, actorId) } }
          : rest.docType === "council"
            ? { councilDoc: { create: councilDocData(council, docContext) } }
            : rest.docType === "memo"
              ? { memoDoc: { create: memoDocData(circular, docContext, memoRecipients) } }
              : {}),
      // اگر مصوبه مرحله دارد، پیشرفت از نسبت مراحل انجام‌شده شروع می‌شود
      progress: councilProgress(council) ?? 0,
      lastAction: "ثبت و ابلاغ دستور به کارتابل مدیرکل",
      status: "active",
      createdBy: { connect: { id: actorId } },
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
  actorId?: string,
) {
  const a = await getAssignment(id);
  const { cc, followUpDate, missionId, docContext, orderMin, mainDgId, circular, verbal, corr, council, ...rest } = patch;
  const memoRecipientsUpdate = circular ? await resolveRecipientsCreate(circular.recipients) : null;

  // تغییر مجری فقط به مدیرکل فعال — سوابق قدیمی با مجری ثابت‌شده بدون اعتبارسنجی مجدد قابل ویرایش می‌مانند
  const newDirector =
    mainDgId !== undefined && mainDgId !== a.mainDgId ? await assertDirectorExecutor(mainDgId) : null;
  // ارجاع مجدد به‌عنوان تغییرِ قابل پیگیری در تاریخچه ثبت می‌شود؛ انتساب پیشین بازنویسی نمی‌شود
  const reassignEvent =
    newDirector && actorId
      ? {
          action: "reassign" as const,
          detail: `تغییر مجری از «${a.mainDg?.name ?? a.mainDgId}» به «${newDirector.name} (${newDirector.roleTitle})» — سوابق پیشین حفظ شده است`,
          actorId,
        }
      : null;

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
      // اطلاعات اختصاصی مصوبه — با ارسال بار جدید سند و پیشرفت هر دو هم‌گام می‌شوند
      ...(council
        ? {
            councilDoc: a.councilDoc
              ? { update: councilDocData(council, a.councilDoc.context ?? docContext) }
              : { create: councilDocData(council, docContext) },
            ...(councilProgress(council) !== null ? { progress: councilProgress(council)! } : {}),
          }
        : {}),
      // اطلاعات اختصاصی مکاتبه — در صورت ارسال بار جدید، سند همان‌جا به‌روز می‌شود
      ...(corr
        ? {
            noteDoc: a.noteDoc
              ? { update: corrDocData(corr, a.noteDoc.context ?? docContext) }
              : { create: corrDocData(corr, docContext) },
          }
        : {}),
      // اطلاعات اختصاصی ابلاغیه — در صورت ارسال بارfare جدید، سند را همان‌جا به‌روز می‌کنیم
      ...(circular
        ? {
            memoDoc: a.memoDoc
              ? {
                  update: {
                    ...memoDocData(circular, a.memoDoc.context ?? docContext),
                    recipients: { deleteMany: {}, create: memoRecipientsUpdate ?? [] },
                  },
                }
              : { create: memoDocData(circular, docContext, memoRecipientsUpdate ?? []) },
          }
        : {}),
      // اطلاعات اختصاصی دستور شفاهی — در صورت ارسال بارfare جدید
      // ثبت‌کننده همیشه کاربر واردشدهٔ سرور است؛ بدون نشست، مقدار قبلی حفظ می‌شود
      ...(verbal
        ? {
            verbalDoc: a.verbalDoc
              ? { update: verbalDocData(verbal, docContext, orderMin ?? null, actorId ?? a.verbalDoc.registrantPersonId ?? "") }
              : { create: verbalDocData(verbal, docContext, orderMin ?? null, actorId ?? "") },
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
      ...(reassignEvent ? { events: { create: reassignEvent } } : {}),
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
  // درخواست تمدید فقط برای تکلیفی که به خودِ درخواست‌دهنده اختصاص یافته است
  if (!isDecisionMaker(user) && current.mainDgId !== user.id) {
    throw ApiError.forbidden("درخواست تمدید فقط برای تکلیف اختصاص‌یافته به خودتان مجاز است");
  }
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
  // تنها تصمیم‌گیرندهٔ تمدید معاون است؛ مسئول دفتر حق تأیید/رد ندارد
  if (user.userRole !== EXTENSION_DECIDER_ROLE) {
    throw ApiError.forbidden("تصمیم دربارهٔ تمدید فقط برای معاون مجاز است");
  }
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

/** حذف تکلیف — فقط دبیرخانه (معاون/مسئول دفتر). حذف سخت با cascade وابستگی‌ها؛
 *  سازوکار حذف نرم/بازیابی در مرحلهٔ مستقل بررسی می‌شود. */
export async function deleteAssignment(id: string): Promise<void> {
  await getAssignment(id);
  await prisma.assignment.delete({ where: { id } });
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
  // قاعده: رؤیت فقط برای مخاطبی ثبت می‌شود که هویت او در سامانه معلوم است.
  // مخاطب خارجی/ناشناس هرگز رؤیت ساختگی نمی‌گیرد.
  const recipient = a.memoDoc.recipients.find((r) => r.personId === input.personId);
  if (recipient && !recipient.isInternal) {
    throw ApiError.conflict("مخاطب خارجی است و رؤیت او در سامانه قابل ثبت نیست");
  }
  // ثبت رؤیت رکورد مخاطب تازه نمی‌سازد: اگر شخص در فهرست مخاطبان همان ابلاغیه
  // نباشد، از مسیر ack نمی‌توان برایش عضویت/رؤیت جعل کرد (مسیر مستقیم بسته است).
  if (!recipient) {
    throw ApiError.forbidden("این شخص در فهرست مخاطبان این ابلاغیه نیست");
  }

  const acknowledgedAt = input.ackStatus === "not_acknowledged" ? null : new Date();

  // مخاطب همین حالا وجود دارد (بالای همین تابع بررسی شد) — فقط به‌روزرسانی می‌شود
  await prisma.memoRecipient.update({
    where: { memoId_personId: { memoId: a.memoDoc.id, personId: input.personId } },
    data: {
      ackStatus: input.ackStatus,
      acknowledgedAt,
      ackNote: input.note ?? null,
    },
  });

  return prisma.assignment.findUnique({ where: { id }, include: assignmentInclude });
}

// ---------------- پیوست/مستندات و پیگیری‌ها ----------------
// کنترل دسترسی این بخش در همین لایه اعمال می‌شود (نه فقط در رابط کاربری):
//   • مشاهده: فقط ذی‌نفعان تکلیف (رئیس/مسئول دفتر + مجری اصلی + رونوشت‌ها)
//   • افزودن/حذف: فقط دبیرخانه (رئیس/مسئول دفتر) و مجری اصلی

/** ذی‌نفع تکلیف — مبنای دسترسی به مستندات و پیگیری‌ها */
export function isStakeholder(a: AssignmentWithRelations, user: AuthUser): boolean {
  return isDecisionMaker(user) || a.mainDgId === user.id || a.cc.some((c) => c.userId === user.id);
}

function assertStakeholder(a: AssignmentWithRelations, user: AuthUser): void {
  if (!isStakeholder(a, user)) {
    throw ApiError.forbidden("این بخش فقط برای ذی‌نفعان تکلیف در دسترس است");
  }
}

function assertCanEditDocs(a: AssignmentWithRelations, user: AuthUser): void {
  if (isDecisionMaker(user) || a.mainDgId === user.id) return;
  throw ApiError.forbidden("افزودن یا حذف مستند فقط برای دبیرخانه و مجری اصلی مجاز است");
}

/** انتخاب فیلدهای سازندهٔ پیوست/پیگیری (بدون دادهٔ حساس) */
const actorSelect = { select: { id: true, name: true, roleTitle: true } } as const;

export async function listAttachments(assignmentId: string, user: AuthUser) {
  const a = await getAssignment(assignmentId);
  assertStakeholder(a, user);
  return prisma.assignmentAttachment.findMany({
    where: { assignmentId },
    include: { createdBy: actorSelect },
    orderBy: { createdAt: "desc" },
  });
}

export async function createAttachment(
  assignmentId: string,
  input: { kind: "link" | "reference"; title: string; url?: string | null; refNo?: string | null; note?: string | null },
  user: AuthUser,
) {
  const a = await getAssignment(assignmentId);
  assertCanEditDocs(a, user);
  return prisma.assignmentAttachment.create({
    data: {
      assignmentId,
      kind: input.kind,
      title: input.title,
      url: input.url ?? null,
      refNo: input.refNo ?? null,
      note: input.note ?? null,
      createdById: user.id,
    },
    include: { createdBy: actorSelect },
  });
}

export async function deleteAttachment(assignmentId: string, attachmentId: string, user: AuthUser) {
  const a = await getAssignment(assignmentId);
  assertCanEditDocs(a, user);
  const att = await prisma.assignmentAttachment.findUnique({ where: { id: attachmentId } });
  if (!att || att.assignmentId !== assignmentId) throw ApiError.notFound("مستند یافت نشد");
  await prisma.assignmentAttachment.delete({ where: { id: attachmentId } });
  return { deleted: true as const };
}

export async function listFollowUps(assignmentId: string, user: AuthUser) {
  const a = await getAssignment(assignmentId);
  assertStakeholder(a, user);
  return prisma.assignmentFollowUp.findMany({
    where: { assignmentId },
    include: { createdBy: actorSelect },
    orderBy: { createdAt: "desc" },
  });
}

/**
 * ثبت پیگیری: یک یادداشت تاریخ‌دار روی تکلیف + به‌روزرسانی «آخرین اقدام».
 * اگر درصد پیشرفت هم داده شود، همان چرخهٔ موجود به‌روزرسانی می‌شود (۱۰۰٪ → انتظار اختتام).
 * موعد پیگیری بعدی اختیاری است و روی followUpDate تکلیف می‌نشیند.
 */
export async function addFollowUp(
  assignmentId: string,
  input: { note: string; progress?: number | null; dueDateKey?: string | null },
  user: AuthUser,
) {
  const current = await getAssignment(assignmentId);
  assertCanAct(current, user);
  if (current.status === "archived") {
    throw ApiError.conflict("تکلیف بایگانی‌شده قابل پیگیری نیست");
  }

  const nextStatus: AssignmentStatus =
    input.progress != null && input.progress >= 100 ? "awaiting_closure" : current.status;

  return prisma.$transaction(async (tx) => {
    const created = await tx.assignmentFollowUp.create({
      data: {
        assignmentId,
        note: input.note,
        progress: input.progress ?? null,
        dueDate: input.dueDateKey ? keyToDateUTC(input.dueDateKey) : null,
        createdById: user.id,
      },
      include: { createdBy: actorSelect },
    });

    await tx.assignment.update({
      where: { id: assignmentId },
      data: {
        lastAction: input.note,
        ...(input.progress != null ? { progress: input.progress } : {}),
        ...(input.dueDateKey ? { followUpDate: keyToDateUTC(input.dueDateKey) } : {}),
        status: nextStatus,
        ...(input.progress != null
          ? {
              events: {
                create: {
                  action: "progress",
                  detail: `پیگیری با پیشرفت ${input.progress}٪ — ${input.note}`,
                  actorId: user.id,
                },
              },
            }
          : {}),
      },
    });

    return created;
  });
}

// ---------------- اقدام مخاطب (مستقل از رؤیت) ----------------

/**
 * ثبت وضعیت اقدام یک مخاطب ابلاغیه — جدا از «رؤیت».
 * فقط خودِ مخاطب داخلی یا دبیرخانه؛ مخاطب خارجی اقدام ثبت نمی‌کند.
 */
export async function setRecipientAction(
  id: string,
  input: { personId: string; actionStatus: "pending" | "done"; note?: string | null },
  user: AuthUser,
) {
  const a = await getAssignment(id);
  if (a.docType !== "memo" || !a.memoDoc) {
    throw ApiError.conflict("این تکلیف ابلاغیه نیست و وضعیت اقدام ندارد");
  }
  const isSelf = input.personId === user.id;
  if (!isSelf && !isDecisionMaker(user)) {
    throw ApiError.forbidden("فقط خودِ مخاطب یا دبیرخانه می‌تواند اقدام ثبت کند");
  }

  const recipient = await prisma.memoRecipient.findUnique({
    where: { memoId_personId: { memoId: a.memoDoc.id, personId: input.personId } },
  });
  if (!recipient) throw ApiError.notFound("این شخص مخاطب ابلاغیه نیست");
  if (!recipient.isInternal) {
    throw ApiError.conflict("مخاطب خارجی است و اقدام او در سامانه قابل ثبت نیست");
  }

  await prisma.memoRecipient.update({
    where: { id: recipient.id },
    data: {
      actionStatus: input.actionStatus,
      actedAt: input.actionStatus === "done" ? new Date() : null,
      actionNote: input.note ?? null,
    },
  });

  return prisma.assignment.findUnique({ where: { id }, include: assignmentInclude });
}
