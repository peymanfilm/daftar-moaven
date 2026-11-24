import type { AssignmentStatus, DocType, Importance, Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { ApiError } from "../../http";
import { assignmentVisibility, type Viewer } from "../../scope";
import { keyToDateUTC } from "../../date";
import {
  assignmentDetailInclude,
  assignmentInclude,
  type AssignmentDetail,
  type AssignmentWithRelations,
} from "./includes";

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
  sort?: "deadline" | "created" | "priority" | "title" | "status" | "progress";
  sortDir?: "asc" | "desc";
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
    filter.sort === "title"
      ? [{ title: filter.sortDir ?? "asc" }, { id: "asc" }]
      : filter.sort === "status"
        ? [{ status: filter.sortDir ?? "asc" }, { id: "asc" }]
        : filter.sort === "progress"
          ? [{ progress: filter.sortDir ?? "asc" }, { id: "asc" }]
          : filter.sort === "deadline" && filter.sortDir
            ? [{ deadlineDate: filter.sortDir }, { deadlineMin: filter.sortDir }, { id: "asc" }]
            : filter.sort === "created"
      ? [{ createdAt: filter.sortDir ?? "desc" }, { id: "asc" }]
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
