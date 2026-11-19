// منطق دامنهٔ تکالیف — چرخهٔ کامل اقدام، جدا از لایهٔ HTTP

import type { AssignmentStatus, DocType, Importance, Prisma, MemoAckStatus } from "@prisma/client";
import { prisma } from "@/lib/db";
import { ApiError } from "../http";
import { assignmentVisibility, type Viewer } from "../scope";
import { assertPermission, hasFullDomain } from "../access";
import { dateUTCToKey, keyToDateUTC, todayKey } from "../date";
import { diffDaysKeys } from "@/lib/jalali";
import type { CreateAssignmentInput, MemoPlanStepsInput } from "../validators";
import { createNotif } from "./notifs";
import type { AuthUser } from "../auth";

/** روابطی که همیشه همراه تکلیف برگردانده می‌شوند */
export const assignmentInclude = {
  // نام رونوشت‌خوان زمان ثبت — برای حفظ سابقه حتی پس از حذف نرمِ کاربر
  cc: { include: { user: { select: { name: true, roleTitle: true } } } },
  // مجریان چندگانه با نام/سمت زمان ثبت — ترتیب انتخاب با order حفظ می‌شود
  executors: {
    orderBy: { order: "asc" as const },
    include: { user: { select: { id: true, name: true, roleTitle: true } } },
  },
  extRequest: true,
  noteDoc: true,
  verbalDoc: true,
  councilDoc: true,
  memoDoc: { include: { recipients: true } },
  createdBy: { select: { id: true, name: true, roleTitle: true } },
  // مجری نخست زمان ثبت/ارجاع — مرجع پایدار با «شخص»، نه با «مدیرِ فعلیِ اداره کل»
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
 * پاسخ (پیشرفت/اعلام پایان) برای هر یک از مجریان یا دفتر است.
 * رونوشت‌ها فقط مشاهده می‌کنند؛ در تکلیف مشترک، فیلد پاسخ مشترک است و
 * اجازهٔ نوشتن برای رونوشت باعث بازنویسی پاسخ مجریان می‌شد.
 */
function assertCanAct(a: AssignmentWithRelations, user: AuthUser): void {
  if (isDecisionMaker(user)) return;
  if (a.mainDgId !== user.id && !a.executors.some((e) => e.userId === user.id)) {
    throw ApiError.forbidden("فقط مجریِ این تکلیف می‌تواند پاسخ ثبت کند");
  }
}

/** تصمیم‌های دبیرخانه (اختتام، خاتمه، بازگشایی، تذکر) — مجوز assignments.update با دامنهٔ کامل */
async function assertDecisionMaker(user: AuthUser): Promise<void> {
  if (await hasFullDomain(user, "assignments.update")) return;
  throw ApiError.forbidden("این تصمیم فقط برای معاون یا مسئول دفتر مجاز است");
}

type AssignmentWithRelations = Prisma.AssignmentGetPayload<{ include: typeof assignmentInclude }>;

/** لیست تکالیف با فیلترهای اختیاری — صفحه‌بندی سمت سرور با ترتیب قطعی */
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
  pagination?: { page?: number; pageSize?: number },
): Promise<{ rows: AssignmentWithRelations[]; total: number }> {
  const where: Prisma.AssignmentWhereInput = {
    ...(viewer ? assignmentVisibility(viewer) : {}),
    ...(filter.status ? { status: filter.status } : {}),
    // فیلتر مجری — هر یک از مجریان چندگانه (یا ستون قدیمی mainDgId)
    ...(filter.mainDgId
      ? { OR: [{ mainDgId: filter.mainDgId }, { executors: { some: { userId: filter.mainDgId } } }] }
      : {}),
    ...(filter.missionId ? { missionId: filter.missionId } : {}),
    ...(filter.docType ? { docType: filter.docType } : {}),
    ...(filter.importance ? { importance: filter.importance } : {}),
    ...(filter.includeArchived === false ? { NOT: { status: "archived" } } : {}),
    // واحد سازمانی = عنوان سازمانی مجری — می‌تواند هر یک از مجریان چندگانه باشد
    // (زیر AND گذاشته می‌شود تا با OR فیلتر مجری کلید تکراری نسازد)
    ...(filter.unit
      ? {
          AND: [
            {
              OR: [
                { mainDg: { roleTitle: filter.unit } },
                { executors: { some: { user: { roleTitle: filter.unit } } } },
              ],
            },
          ],
        }
      : {}),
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
            // جست‌وجو روی کل مجموعهٔ مجاز در سرور — هم‌ارز و کامل‌تر از جست‌وجوی
            // قبلی سمت کلاینت (نام مجری نخست زمان ثبت + زمینهٔ سند هر نوع)
            { mainDg: { name: { contains: filter.q, mode: "insensitive" } } },
            { noteDoc: { context: { contains: filter.q, mode: "insensitive" } } },
            { verbalDoc: { context: { contains: filter.q, mode: "insensitive" } } },
            { councilDoc: { text: { contains: filter.q, mode: "insensitive" } } },
            { memoDoc: { context: { contains: filter.q, mode: "insensitive" } } },
          ],
        }
      : {}),
  };

  // «دارای تأخیر» و «نزدیک موعد» به‌جای واکشی همهٔ ردیف‌ها و فیلتر در حافظه، داخل
  // خود پرس‌وجو اعمال می‌شود (pushdown). مبنای دقت: dueAt = deadlineDate +
  // deadlineMin دقیقه و deadlineDate همیشه نیمه‌شب UTC است (اپ همه‌جا با
  // keyToDateUTC می‌نویسد). معادل‌سازی دقیق مقایسهٔ میلی‌ثانیه‌ای JS:
  //   dueAt < now            ⇔ deadlineDate < امروزِ UTC  یا  (برابر امروزِ UTC ∧ deadlineMin < دقیقهٔ‌جاری)
  //   now ≤ dueAt ≤ now+48h  ⇔ NOT(dueAt < now) ∧ (deadlineDate < امروز+2d یا (برابر ∧ deadlineMin ≤ دقیقهٔ‌جاری))
  if (filter.overdue || filter.dueSoon) {
    const now = new Date();
    const todayMid = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
    const minutesNow = Math.floor((now.getTime() - todayMid.getTime()) / 60_000);
    const dueSoonMid = new Date(todayMid.getTime() + 2 * 86_400_000);
    const pushdown: Prisma.AssignmentWhereInput[] = [{ status: { not: "archived" } }];
    if (filter.overdue) {
      pushdown.push({
        OR: [{ deadlineDate: { lt: todayMid } }, { deadlineDate: todayMid, deadlineMin: { lt: minutesNow } }],
      });
    }
    if (filter.dueSoon) {
      pushdown.push({
        OR: [{ deadlineDate: { gt: todayMid } }, { deadlineDate: todayMid, deadlineMin: { gte: minutesNow } }],
      });
      pushdown.push({
        OR: [{ deadlineDate: { lt: dueSoonMid } }, { deadlineDate: dueSoonMid, deadlineMin: { lte: minutesNow } }],
      });
    }
    // ترکیب هر دو فیلتر در نسخهٔ JS قبلی نتیجهٔ تهی می‌داد (شرط‌ها ناسازگارند)؛
    // AND همهٔ شرط‌ها همان تهی‌شدن را حفظ می‌کند.
    where.AND = pushdown;
  }

  // ترتیب قطعی: کلید یکتای id به‌عنوان آخرین کلید مرتب‌سازی اضافه می‌شود تا
  // پیمایش صفحات بدون تکرار/جاافتادگی باشد (پیش از صفحه‌بندی ترتیب هم‌کلیدها
  // نامعین بود و در مقایسهٔ محتوایی نرمال می‌شد).
  const orderBy: Prisma.AssignmentOrderByWithRelationInput[] =
    filter.sort === "created"
      ? [{ createdAt: "desc" }, { id: "asc" }]
      : filter.sort === "priority"
        ? [{ importance: "desc" }, { deadlineDate: "asc" }, { deadlineMin: "asc" }, { id: "asc" }]
        : [{ status: "asc" }, { deadlineDate: "asc" }, { deadlineMin: "asc" }, { id: "asc" }];

  const page = Math.max(1, pagination?.page ?? 1);
  const pageSize = Math.min(200, Math.max(1, pagination?.pageSize ?? 50));
  // حالت legacy (بدون pagination) = رفتار قبل از صفحه‌بندی: کل مجموعهٔ مجاز در
  // یک واکشی — پل سازگاری عقب‌رو برای باندل‌های APK نصب‌شدهٔ قدیمی تا انتشار APK جدید
  const unbounded = !pagination;

  // شمارش و واکشی در یک تراکنش — total و ردیف‌های صفحه از یک snapshot
  const [, rows, total] = await prisma.$transaction([
    prisma.assignment.count({ where }),
    prisma.assignment.findMany({
      where,
      include: assignmentInclude,
      orderBy,
      ...(unbounded ? {} : { skip: (page - 1) * pageSize, take: pageSize }),
    }),
    prisma.assignment.count({ where }),
  ]);
  return { rows, total };
}

/** شمارنده‌های کلی کارتابل — با همان فرمول دقیقه‌ای فیلترهای تأخیر/نزدیک موعد */
export interface AssignmentFacets {
  total: number;
  byStatus: Record<AssignmentStatus, number>;
  byImportance: Record<Importance, number>;
  overdue: number;
  dueSoon: number;
}

export async function assignmentFacets(viewer?: Viewer): Promise<AssignmentFacets> {
  const visWhere = viewer ? assignmentVisibility(viewer) : {};
  const now = new Date();
  const todayMid = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const minutesNow = Math.floor((now.getTime() - todayMid.getTime()) / 60_000);
  const dueSoonMid = new Date(todayMid.getTime() + 2 * 86_400_000);
  const [statusCounts, overdueCount, dueSoonCount] = await Promise.all([
    prisma.assignment.groupBy({ by: ["status"], where: visWhere, _count: { _all: true } }),
    prisma.assignment.count({
      where: {
        AND: [
          visWhere,
          { status: { not: "archived" } },
          { OR: [{ deadlineDate: { lt: todayMid } }, { deadlineDate: todayMid, deadlineMin: { lt: minutesNow } }] },
        ],
      },
    }),
    prisma.assignment.count({
      where: {
        AND: [
          visWhere,
          { status: { not: "archived" } },
          { OR: [{ deadlineDate: { gt: todayMid } }, { deadlineDate: todayMid, deadlineMin: { gte: minutesNow } }] },
          { OR: [{ deadlineDate: { lt: dueSoonMid } }, { deadlineDate: dueSoonMid, deadlineMin: { lte: minutesNow } }] },
        ],
      },
    }),
  ]);
  const byStatus: Record<AssignmentStatus, number> = {
    active: 0,
    awaiting_ext: 0,
    awaiting_closure: 0,
    archived: 0,
  };
  const byImportance: Record<Importance, number> = { normal: 0, urgent: 0, critical: 0 };
  let total = 0;
  for (const g of statusCounts) {
    byStatus[g.status] = (byStatus[g.status] ?? 0) + g._count._all;
    total += g._count._all;
  }
  const importanceCounts = await prisma.assignment.groupBy({
    by: ["importance"],
    where: visWhere,
    _count: { _all: true },
  });
  for (const g of importanceCounts) {
    byImportance[g.importance] = (byImportance[g.importance] ?? 0) + g._count._all;
  }
  return { total, byStatus, byImportance, overdue: overdueCount, dueSoon: dueSoonCount };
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
async function resolveRecipientsCreate(recs: CircularRecipientInput[], db: Prisma.TransactionClient = prisma) {
  const unique = new Map<string, CircularRecipientInput>();
  for (const r of recs) if (!unique.has(r.personId)) unique.set(r.personId, r);
  const ids = [...unique.keys()];
  const known = ids.length
    ? new Set(
        (await db.user.findMany({ where: { id: { in: ids } }, select: { id: true } })).map(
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
          planTitle: c.planTitle || null,
          steps: (c.steps ?? []) as unknown as Prisma.InputJsonValue,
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

/** پیشرفت ابلاغیه از مراحل طرح — null یعنی مرحله‌ای تعریف نشده */
function memoProgress(c?: CircularInfoInput | null): number | null {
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
          subject: c.subject || null,
          text: c.text || null,
          authority: c.authority || null,
          adoptedDate: c.adoptedDateKey ? keyToDateUTC(c.adoptedDateKey) : null,
          meetingId: c.meetingId ?? null,
          planTitle: c.planTitle || null,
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
 * مجریانِ مجاز تکلیف: مدیرکل فعال یا مسئول دفتر (گزینهٔ «دفتر») — کنترل سمت سرور تا
 * «معاون پژوهش» و سایر نقش‌ها از هیچ مسیری (اپ موبایل، پنل مدیریت یا API) به‌عنوان
 * مجری پذیرفته نشوند. کاربر یافت‌شده برگردانده می‌شود تا در رویداد «تغییر مجری»
 * نام واقعی ثبت شود.
 */
async function assertExecutorUser(userId: string, db: Prisma.TransactionClient = prisma) {
  const u = await db.user.findFirst({
    where: { id: userId, deletedAt: null, isActive: true },
    select: { id: true, name: true, roleTitle: true, userRole: true },
  });
  if (!u) throw ApiError.badRequest("مجری انتخاب‌شده در سامانه یافت نشد");
  if (u.userRole !== "director" && u.userRole !== "secretary") {
    throw ApiError.badRequest("مجری تکلیف باید مدیرکل یا دفتر باشد — انتخاب معاون یا سایر نقش‌ها مجاز نیست");
  }
  return u;
}

/** عادی‌سازی فهرست مجریان: بار قدیمی mainDgId تکی را هم می‌پذیرد، تکرار را حذف می‌کند */
function normalizeExecutorIds(
  input: Pick<CreateAssignmentInput, "mainDgIds" | "mainDgId">,
): string[] {
  const raw = input.mainDgIds?.length ? input.mainDgIds : input.mainDgId ? [input.mainDgId] : [];
  return Array.from(new Set(raw));
}

/** اعتبارسنجی همهٔ مجریان — به‌موازات؛ نام/سمت هر مجری برای رویدادها برمی‌گردد */
async function assertExecutors(ids: string[], db: Prisma.TransactionClient = prisma) {
  return Promise.all(ids.map((id) => assertExecutorUser(id, db)));
}

/** ثبت تکلیف جدید + رویداد «created» */
export async function createAssignment(input: CreateAssignmentInput, actorId: string, db: Prisma.TransactionClient = prisma) {
  const { cc, followUpDate, missionId, orderMin, docContext, followUpLabel, mainDgId, mainDgIds, circular, verbal, corr, council, ...rest } = input;
  const memoRecipients = circular ? await resolveRecipientsCreate(circular.recipients, db) : undefined;

  // مجریان فقط مدیرکل/دفترِ فعال‌اند — کنترل سمت سرور مستقل از رابط کاربری
  const executorIds = normalizeExecutorIds(input);
  if (executorIds.length === 0) throw ApiError.badRequest("حداقل یک مجری انتخاب کنید");
  const executorUsers = await assertExecutors(executorIds, db);
  // mainDgId همچنان «مجری نخست» می‌ماند — سازگاری با ستون قدیمی و جست‌وجوها
  const leadId = executorIds[0];

  return db.assignment.create({
    data: {
      ...rest,
      regDate: keyToDateUTC(rest.regDate),
      deadlineDate: keyToDateUTC(rest.deadlineDate),
      followUpDate: followUpDate ? keyToDateUTC(followUpDate) : null,
      mainDg: { connect: { id: leadId } },
      executors: { create: executorIds.map((userId, order) => ({ userId, order })) },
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
      // اگر مصوبه/ابلاغیهٔ طرح‌دار مرحله دارد، پیشرفت از نسبت مراحل انجام‌شده شروع می‌شود
      progress: councilProgress(council) ?? memoProgress(circular) ?? 0,
      lastAction: `ثبت و ابلاغ دستور به کارتابل ${executorUsers.map((u) => u.roleTitle).join("، ")}`,
      status: "active",
      createdBy: { connect: { id: actorId } },
      // مجری در فهرست رونوشت معنا ندارد — هم‌پوشانی حذف می‌شود
      cc: { create: cc.filter((userId) => !executorIds.includes(userId)).map((userId) => ({ userId })) },
      events: {
        create: {
          action: "created",
          detail: `ثبت و ابلاغ دستور به کارتابل ${executorUsers.map((u) => `${u.name} (${u.roleTitle})`).join("، ")}`,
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
  const { cc, followUpDate, missionId, docContext, orderMin, mainDgId, mainDgIds, circular, verbal, corr, council, ...rest } = patch;
  const memoRecipientsUpdate = circular ? await resolveRecipientsCreate(circular.recipients) : null;

  // تغییر مجریان — سوابق قدیمی (حتی مجریِ حذف‌شده) بدون اعتبارسنجی مجدد حفظ می‌شوند؛
  // فقط اعضای تازه از نظر نقش (مدیرکل/دفتر) کنترل می‌شوند. تغییر به‌عنوان رویداد ثبت می‌شود.
  const currentExecutorIds = a.executors.map((e) => e.userId);
  const newExecutorIds =
    mainDgIds !== undefined ? normalizeExecutorIds({ mainDgIds, mainDgId }) : undefined;
  if (newExecutorIds !== undefined && newExecutorIds.length === 0) {
    throw ApiError.badRequest("حداقل یک مجری انتخاب کنید");
  }
  const executorsChanged =
    newExecutorIds !== undefined &&
    (newExecutorIds.length !== currentExecutorIds.length ||
      newExecutorIds.some((id, i) => id !== currentExecutorIds[i]));
  const freshExecutorUsers =
    executorsChanged && newExecutorIds
      ? await assertExecutors(newExecutorIds.filter((id) => !currentExecutorIds.includes(id)))
      : [];
  const executorNameOf = (id: string) =>
    a.executors.find((e) => e.userId === id)?.user?.name ??
    freshExecutorUsers.find((u) => u.id === id)?.name ??
    id;
  // ارجاع مجدد به‌عنوان تغییرِ قابل پیگیری در تاریخچه ثبت می‌شود؛ انتساب پیشین بازنویسی نمی‌شود
  const reassignEvent =
    executorsChanged && actorId
      ? {
          action: "reassign" as const,
          detail: `تغییر مجری از «${currentExecutorIds.map(executorNameOf).join("، ")}» به «${newExecutorIds!.map(executorNameOf).join("، ")}» — سوابق پیشین حفظ شده است`,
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
      // مجریان چندگانه — مجری نخست هم‌زمان در mainDgId برای سازگاری نوشته می‌شود
      ...(newExecutorIds !== undefined
        ? {
            mainDg: { connect: { id: newExecutorIds[0] } },
            executors: {
              deleteMany: {},
              create: newExecutorIds.map((userId, order) => ({ userId, order })),
            },
          }
        : {}),
      ...(missionId !== undefined
        ? { mission: missionId ? { connect: { id: missionId } } : { disconnect: true } }
        : {}),
      // مجری در فهرست رونوشت معنا ندارد — هم‌پوشانی با مجریانِ نهایی حذف می‌شود
      ...(cc
        ? {
            cc: {
              deleteMany: {},
              create: cc
                .filter((userId) => !(newExecutorIds ?? currentExecutorIds).includes(userId))
                .map((userId) => ({ userId })),
            },
          }
        : {}),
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
            // اگر ابلاغیهٔ طرح‌دار مرحله دارد، پیشرفت از نسبت مراحل انجام‌شده هم‌گام می‌شود
            ...(memoProgress(circular) !== null ? { progress: memoProgress(circular)! } : {}),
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
  // درخواست تمدید فقط برای تکلیفی که به خودِ درخواست‌دهنده اختصاص یافته است (هر یک از مجریان)
  if (!isDecisionMaker(user) && current.mainDgId !== user.id && !current.executors.some((e) => e.userId === user.id)) {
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
  // تصمیم تمدید با دارندهٔ مجوز extensions.approve است (مسیر روت هم همین را می‌سنجد)؛
  // نقش‌های دیگر با اعطای همین مجوز از پنل می‌توانند تصمیم‌گیر شوند.
  await assertPermission(user, "extensions.approve");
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
  await assertDecisionMaker(user);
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
  await assertDecisionMaker(user);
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
  await assertDecisionMaker(user);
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
  await assertDecisionMaker(user);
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
  return (
    isDecisionMaker(user) ||
    a.mainDgId === user.id ||
    a.executors.some((e) => e.userId === user.id) ||
    a.cc.some((c) => c.userId === user.id)
  );
}

function assertStakeholder(a: AssignmentWithRelations, user: AuthUser): void {
  if (!isStakeholder(a, user)) {
    throw ApiError.forbidden("این بخش فقط برای ذی‌نفعان تکلیف در دسترس است");
  }
}

function assertCanEditDocs(a: AssignmentWithRelations, user: AuthUser): void {
  if (isDecisionMaker(user) || a.mainDgId === user.id || a.executors.some((e) => e.userId === user.id)) return;
  throw ApiError.forbidden("افزودن یا حذف مستند فقط برای دبیرخانه و مجری مجاز است");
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
 * ویرایش طرح و مراحل (فازبندی) ابلاغیه — مجریان (مدیرکل‌ها) و دفتر.
 * هر مدیرکلِ مجری می‌تواند مراحل طرح را بنویسد و وضعیت انجام هر مرحله را ثبت کند؛
 * پیشرفت تکلیف از نسبت مراحل انجام‌شده محاسبه و هم‌گام می‌شود تا در همهٔ صفحات
 * «در چه مرحله‌ای هستیم» یکدست دیده شود. تغییر به‌عنوان رویداد ثبت می‌شود.
 */
export async function updateMemoPlanSteps(
  id: string,
  input: MemoPlanStepsInput,
  user: AuthUser,
) {
  const a = await getAssignment(id);
  assertCanAct(a, user);
  if (a.docType !== "memo" || !a.memoDoc) {
    throw ApiError.badRequest("طرح و مراحل فقط روی ابلاغیه‌ها قابل ویرایش است");
  }
  const doneCount = input.steps.filter((s) => s.done).length;
  const progress = input.steps.length
    ? Math.round((doneCount / input.steps.length) * 100)
    : null;
  const planTitle = input.planTitle || a.memoDoc.planTitle || null;
  return prisma.$transaction(async (tx) => {
    return tx.assignment.update({
      where: { id },
      data: {
        memoDoc: {
          update: {
            planTitle: input.planTitle || null,
            steps: input.steps as unknown as Prisma.InputJsonValue,
          },
        },
        ...(progress !== null ? { progress } : {}),
        events: {
          create: {
            action: "progress",
            detail: input.steps.length
              ? `به‌روزرسانی طرح «${planTitle ?? "بدون عنوان"}» — فاز ${doneCount}/${input.steps.length}${progress !== null ? ` — پیشرفت ${progress}٪` : ""}`
              : `به‌روزرسانی طرح «${planTitle ?? "بدون عنوان"}» — مراحل حذف شد`,
            actorId: user.id,
          },
        },
      },
      include: assignmentInclude,
    });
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
