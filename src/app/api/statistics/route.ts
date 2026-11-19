import { Prisma } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { validateStatistics, type StatisticsBreakdown } from "@/lib/department-statistics-validation";
import { compareStatistics, type ComparisonDimension } from "@/lib/statistics-comparison";
import { requireUser } from "@/server/auth";
import { keyToDateUTC, todayKey } from "@/server/date";
import { ApiError, handler, ok, parseBody } from "@/server/http";
import { assertStatisticsUnit, statisticsUnitIds } from "@/server/services/statistics-access";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type CategoryInput = StatisticsBreakdown & { name: string; children: CategoryInput[] };
const categorySchema: z.ZodType<CategoryInput> = z.lazy(() => z.object({
  id: z.string().min(1).max(100),
  name: z.string().trim().min(1).max(120),
  value: z.number().int().nonnegative().max(2147483647).nullable(),
  exhaustive: z.boolean(),
  children: z.array(categorySchema).max(50),
}));
const dimensionSchema = z.object({ id: z.string().min(1).max(100), name: z.string().trim().min(1).max(120), exhaustive: z.boolean(), categories: z.array(categorySchema).max(50) });
const inputSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("topic"), unitId: z.string().min(1).max(100), title: z.string().trim().min(1).max(160), unitLabel: z.string().trim().min(1).max(60) }),
  z.object({ action: z.literal("report"), topicId: z.string().min(1).max(100), expectedRevision: z.number().int().nonnegative(), referenceDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), total: z.number().int().nonnegative().max(2147483647), dimensions: z.array(dimensionSchema).max(20), description: z.string().max(2000), source: z.string().max(500) }),
  z.object({ action: z.literal("invalidate"), topicId: z.string().min(1).max(100), reportId: z.string().min(1).max(100), expectedRevision: z.number().int().nonnegative(), reason: z.string().trim().min(1).max(1000) }),
]);

export const GET = handler(async (req: Request) => {
  const user = await requireUser();
  const allowed = await statisticsUnitIds(user);
  const writable = await statisticsUnitIds(user, true);
  const params = new URL(req.url).searchParams;
  const unitId = params.get("unitId");
  const topicId = params.get("topicId");
  const asOf = params.get("asOf");
  let referenceCutoff: Date | undefined;
  if (asOf) {
    referenceCutoff = new Date(`${asOf}T00:00:00.000Z`);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(asOf) || Number.isNaN(referenceCutoff.getTime()) || referenceCutoff.toISOString().slice(0, 10) !== asOf) throw ApiError.badRequest("تاریخ فیلتر نامعتبر است");
  }
  if (unitId && !allowed.includes(unitId)) throw ApiError.forbidden();
  const units = await prisma.orgUnit.findMany({ where: { id: { in: allowed } }, select: { id: true, name: true }, orderBy: { name: "asc" } });
  if (topicId) {
    const baseTopic = await prisma.statisticsTopic.findFirst({ where: { id: topicId, unitId: { in: allowed } } });
    if (!baseTopic || (unitId && baseTopic.unitId !== unitId)) throw ApiError.notFound();
    const cursor = params.get("cursor");
    if (cursor && (cursor.length > 100 || !await prisma.statisticsReport.findFirst({ where: { id: cursor, topicId: baseTopic.id }, select: { id: true } }))) throw ApiError.notFound();
    const reports = await prisma.statisticsReport.findMany({ where: { topicId: baseTopic.id }, orderBy: [{ referenceDate: "desc" }, { revision: "desc" }], take: 26, ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}), include: { author: { select: { name: true } }, invalidation: { include: { actor: { select: { name: true } } } } } });
    const hasMore = reports.length > 25;
    const page = reports.slice(0, 25);
    const nextCursor = hasMore ? page[page.length - 1].id : null;
    const topic = { ...baseTopic, reports: page };
    const currentReport = await prisma.statisticsReport.findFirst({ where: { topicId: topic.id, invalidation: null, ...(referenceCutoff ? { referenceDate: { lte: referenceCutoff } } : {}) }, orderBy: [{ referenceDate: "desc" }, { revision: "desc" }], include: { author: { select: { name: true } }, invalidation: { include: { actor: { select: { name: true } } } } } });
    const from = params.get("compareFrom");
    const to = params.get("compareTo");
    if (from || to) {
      if (!from || !to || from.length > 100 || to.length > 100) throw ApiError.badRequest("دو نسخه معتبر برای مقایسه انتخاب کنید");
      const reports = await prisma.statisticsReport.findMany({ where: { topicId: topic.id, id: { in: [from, to] } } });
      const previous = reports.find((report) => report.id === from);
      const current = reports.find((report) => report.id === to);
      if (!previous || !current) throw ApiError.notFound();
      const comparison = compareStatistics({ total: previous.total, snapshot: previous.snapshot as unknown as ComparisonDimension[] }, { total: current.total, snapshot: current.snapshot as unknown as ComparisonDimension[] });
      return ok({ units, writable, topic, currentReport, nextCursor, comparison, today: todayKey() });
    }
    return ok({ units, writable, topic, currentReport, nextCursor, today: todayKey() });
  }
  const search = (params.get("search") ?? "").trim();
  const topicsCursor = params.get("topicsCursor");
  if (search.length > 160 || (topicsCursor && topicsCursor.length > 100)) throw ApiError.badRequest("جست‌وجو یا نشانگر صفحه نامعتبر است");
  const topicWhere = { unitId: unitId ?? { in: allowed }, ...(search ? { title: { contains: search, mode: "insensitive" as const } } : {}) };
  if (topicsCursor && !await prisma.statisticsTopic.findFirst({ where: { ...topicWhere, id: topicsCursor }, select: { id: true } })) throw ApiError.notFound();
  const results = await prisma.statisticsTopic.findMany({ where: topicWhere, include: { reports: { where: { invalidation: null, ...(referenceCutoff ? { referenceDate: { lte: referenceCutoff } } : {}) }, orderBy: [{ referenceDate: "desc" }, { revision: "desc" }], take: 1 } }, orderBy: [{ title: "asc" }, { id: "asc" }], take: 26, ...(topicsCursor ? { cursor: { id: topicsCursor }, skip: 1 } : {}) });
  const topics = results.slice(0, 25);
  return ok({ units, writable, topics, nextTopicsCursor: results.length > 25 ? topics[topics.length - 1].id : null, today: todayKey() });
});

export const POST = handler(async (req: Request) => {
  const user = await requireUser();
  const input = await parseBody(req, inputSchema);
  if (input.action === "topic") {
    const topic = await prisma.$transaction(async (tx) => {
      await assertStatisticsUnit(user, input.unitId, true, tx);
      return tx.statisticsTopic.create({ data: { unitId: input.unitId, title: input.title, unitLabel: input.unitLabel } });
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    return ok({ topic }, 201);
  }
  const writableUnits = await statisticsUnitIds(user, true);
  const topic = await prisma.statisticsTopic.findFirst({ where: { id: input.topicId, unitId: { in: writableUnits } } });
  if (!topic) throw ApiError.notFound();
  if (input.action === "invalidate") {
    try {
      const invalidation = await prisma.$transaction(async (tx) => {
        await assertStatisticsUnit(user, topic.unitId, true, tx);
        const report = await tx.statisticsReport.findFirst({ where: { id: input.reportId, topicId: topic.id }, include: { invalidation: true } });
        if (!report) throw ApiError.notFound();
        if (report.invalidation) throw ApiError.conflict("این نسخه قبلاً ابطال شده است");
        const updated = await tx.statisticsTopic.updateMany({ where: { id: topic.id, revision: input.expectedRevision }, data: { revision: { increment: 1 } } });
        if (updated.count !== 1) throw ApiError.conflict("این موضوع تغییر کرده است؛ اطلاعات را تازه‌سازی کنید");
        return tx.statisticsReportInvalidation.create({ data: { reportId: report.id, actorId: user.id, reason: input.reason } });
      }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
      return ok({ invalidation }, 201);
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && (error.code === "P2034" || error.code === "P2002")) throw ApiError.conflict("اطلاعات هم‌زمان تغییر کرده است؛ دوباره بررسی کنید");
      throw error;
    }
  }
  const date = new Date(`${input.referenceDate}T00:00:00.000Z`);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== input.referenceDate || date > keyToDateUTC(todayKey())) {
    throw ApiError.badRequest("تاریخ مرجع نامعتبر یا در آینده است");
  }
  let categoryCount = 0;
  const checkDepth = (categories: CategoryInput[], depth: number) => {
    categoryCount += categories.length;
    if (depth > 6 || categoryCount > 500) throw ApiError.badRequest("تعداد یا عمق دسته‌ها بیش از حد مجاز است");
    for (const category of categories) if (category.children.length) checkDepth(category.children, depth + 1);
  };
  for (const dimension of input.dimensions) checkDepth(dimension.categories, 1);
  const issues = validateStatistics(input.total, input.dimensions);
  if (issues.length) throw ApiError.badRequest("تفکیک‌های آماری معتبر نیستند", issues);
  let report;
  try {
    report = await prisma.$transaction(async (tx) => {
      await assertStatisticsUnit(user, topic.unitId, true, tx);
      const updated = await tx.statisticsTopic.updateMany({ where: { id: topic.id, revision: input.expectedRevision }, data: { revision: { increment: 1 } } });
      if (updated.count !== 1) throw ApiError.conflict("این موضوع تغییر کرده است؛ اطلاعات را تازه‌سازی و دوباره بررسی کنید");
      return tx.statisticsReport.create({ data: { topicId: topic.id, revision: input.expectedRevision + 1, referenceDate: date, total: input.total, snapshot: input.dimensions as unknown as Prisma.InputJsonValue, description: input.description, source: input.source, authorId: user.id } });
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2034") throw ApiError.conflict("اطلاعات هم‌زمان تغییر کرده است؛ دوباره بررسی کنید");
    throw error;
  }
  return ok({ report }, 201);
});
