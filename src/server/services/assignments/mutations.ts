import type { AssignmentStatus, Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { ApiError } from "../../http";
import { assertPermission, hasFullDomain } from "../../access";
import { dateUTCToKey, keyToDateUTC, todayKey } from "../../date";
import { diffDaysKeys } from "@/lib/jalali";
import type { CreateAssignmentInput } from "../../validators";
import { createNotif } from "../notifs";
import type { AuthUser } from "../../auth";
import { assignmentInclude, type AssignmentWithRelations } from "./includes";
import { getAssignment } from "./queries";
import {
  corrDocData,
  councilDocData,
  councilProgress,
  memoDocData,
  memoProgress,
  resolveRecipientsCreate,
  verbalDocData,
} from "./doc-data";

// ---------------- کنترل دسترسی ----------------

/** نقش‌هایی که می‌توانند دربارهٔ تمدید/اختتام تصمیم بگیرند (دبیرخانه و رئیس) */
const DECISION_ROLES = ["boss", "secretary"] as const;

export function isDecisionMaker(user: AuthUser): boolean {
  return (DECISION_ROLES as readonly string[]).includes(user.userRole);
}

/**
 * پاسخ (پیشرفت/اعلام پایان) برای هر یک از مجریان یا دفتر است.
 * رونوشت‌ها فقط مشاهده می‌کنند؛ در تکلیف مشترک، فیلد پاسخ مشترک است و
 * اجازهٔ نوشتن برای رونوشت باعث بازنویسی پاسخ مجریان می‌شد.
 */
export function assertCanAct(a: AssignmentWithRelations, user: AuthUser): void {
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
