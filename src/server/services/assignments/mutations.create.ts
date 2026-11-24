// ثبت و ویرایش تکلیف — تفکیک‌شده از mutations.ts (فقط جابه‌جایی، بدون تغییر منطق)
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { ApiError } from "../../http";
import { keyToDateUTC } from "../../date";
import type { CreateAssignmentInput } from "../../validators";
import { assignmentInclude } from "./includes";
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
import { assertExecutors, normalizeExecutorIds } from "./mutations.shared";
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
              ? { update: councilDocData(council, docContext ?? a.councilDoc.context) }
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
          : docChanged && relKey === "councilDoc" && !council
            ? { councilDoc: { update: { context: docContext !== undefined ? docContext : a.councilDoc!.context } } }
            : docChanged && relKey === "memoDoc" && !circular
              ? { memoDoc: { update: { context: docContext !== undefined ? docContext : a.memoDoc!.context } } }
              : {}),
      ...(reassignEvent ? { events: { create: reassignEvent } } : {}),
    },
    include: assignmentInclude,
  });
}
