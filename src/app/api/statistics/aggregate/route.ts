import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { aggregateReport, SCIENTIFIC_ASSOCIATION_PRESET, validateRecords, type AggregationAttribute, type AggregationRecord } from "@/lib/statistics-aggregation";
import { requireUser } from "@/server/auth";
import { ApiError, handler, ok, parseBody } from "@/server/http";
import { assertStatisticsUnit, statisticsUnitIds } from "@/server/services/statistics-access";
import { inputSchema, loadAttributes, replaceAttributes } from "@/server/services/statistics-attributes";

// API تعریف ویژگی‌ها و ثبت فهرست ریز
//
// چرا جدا از /api/statistics: آن مسیر گزارش‌های دستیِ «کل + تفکیک» را
// مدیریت می‌کند و قراردادش منتشر شده است (اپ نصب‌شده روی آن کار می‌کند).
// این مسیر لایهٔ ریز داده را اضافه می‌کند و در نهایت همان گزارش نسخه‌دار
// را می‌سازد؛ پس هیچ قرارداد موجودی شکسته نمی‌شود.
//
// GET  ?unitId=  → موضوع‌ها همراه ویژگی‌ها و مقادیر مجازشان
// POST action=attributes → تعریف/جایگزینی ویژگی‌های یک موضوع
// POST action=preset      → ساخت موضوع «انجمن‌های علمی» با الگوی آماده
// POST action=records     → ثبت فهرست ریز و ساخت خودکار کل و تفکیک‌ها
//
// اسکیماهای zod و سرویس ویژگی‌ها (loadAttributes/replaceAttributes) در
// src/server/services/statistics-attributes.ts هستند (بازآرایی P3).

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const GET = handler(async (req: Request) => {
  const user = await requireUser();
  const allowed = await statisticsUnitIds(user);
  const writable = await statisticsUnitIds(user, true);
  const params = new URL(req.url).searchParams;
  const unitId = params.get("unitId");
  const topicId = params.get("topicId");
  if (unitId && !allowed.includes(unitId)) throw ApiError.forbidden();

  if (topicId) {
    const topic = await prisma.statisticsTopic.findFirst({ where: { id: topicId, unitId: { in: allowed } } });
    if (!topic) throw ApiError.notFound();
    const attributes = (await loadAttributes([topic.id])).get(topic.id) ?? [];
    const latest = await prisma.statisticsReport.findFirst({
      where: { topicId: topic.id, invalidation: null },
      orderBy: [{ referenceDate: "desc" }, { revision: "desc" }],
      include: { records: { orderBy: { position: "asc" } } },
    });
    return ok({
      topic,
      attributes,
      writable: writable.includes(topic.unitId),
      records: latest?.records.map((record) => ({
        id: record.id,
        label: record.label,
        position: record.position,
        values: record.values as Record<string, string>,
      })) ?? [],
    });
  }

  const topics = await prisma.statisticsTopic.findMany({
    where: { unitId: unitId ?? { in: allowed } },
    orderBy: [{ title: "asc" }],
    take: 200,
  });
  const attributes = await loadAttributes(topics.map((topic) => topic.id));
  return ok({
    units: await prisma.orgUnit.findMany({ where: { id: { in: allowed } }, select: { id: true, name: true }, orderBy: { name: "asc" } }),
    writable,
    topics: topics.map((topic) => ({ ...topic, attributes: attributes.get(topic.id) ?? [] })),
  });
});

export const POST = handler(async (req: Request) => {
  const user = await requireUser();
  const input = await parseBody(req, inputSchema);

  // ساخت موضوع با الگوی آمادهٔ انجمن‌های علمی
  if (input.action === "preset") {
    await assertStatisticsUnit(user, input.unitId, true);
    const topic = await prisma.$transaction(async (tx) => {
      const created = await tx.statisticsTopic.create({
        data: { unitId: input.unitId, title: SCIENTIFIC_ASSOCIATION_PRESET.title, unitLabel: SCIENTIFIC_ASSOCIATION_PRESET.unitLabel },
      });
      for (const [attributeIndex, attribute] of SCIENTIFIC_ASSOCIATION_PRESET.attributes.entries()) {
        const row = await tx.statisticsAttribute.create({
          data: { topicId: created.id, name: attribute.name, position: attributeIndex },
        });
        const ids = new Map<string, string>();
        for (const [valueIndex, value] of attribute.values.entries()) {
          const valueRow = await tx.statisticsAttributeValue.create({
            data: { attributeId: row.id, label: value.label, position: valueIndex, parentId: null },
          });
          ids.set(value.label, valueRow.id);
        }
        for (const value of attribute.values) {
          for (const [childIndex, childLabel] of value.children.entries()) {
            await tx.statisticsAttributeValue.create({
              data: { attributeId: row.id, label: childLabel, position: childIndex, parentId: ids.get(value.label) ?? null },
            });
          }
        }
      }
      return tx.statisticsTopic.findUniqueOrThrow({
        where: { id: created.id },
        include: { attributes: { include: { values: true } } },
      });
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    return ok({ topic }, 201);
  }

  const topic = await prisma.statisticsTopic.findFirst({
    where: { id: input.topicId, unitId: { in: await statisticsUnitIds(user, true) } },
  });
  if (!topic) throw ApiError.notFound();

  if (input.action === "attributes") {
    try {
      await assertStatisticsUnit(user, topic.unitId, true);
      await replaceAttributes(topic.id, input.attributes);
      const attributes = (await loadAttributes([topic.id])).get(topic.id) ?? [];
      const updated = await prisma.statisticsTopic.findUniqueOrThrow({ where: { id: topic.id } });
      return ok({ topic: { ...updated, attributes } }, 201);
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2034") {
        throw ApiError.conflict("هم‌زمان تغییر کرده است؛ دوباره تلاش کنید");
      }
      throw error;
    }
  }

  // action === "records": ثبت فهرست ریز و ساخت خودکار کل و تفکیک‌ها
  const date = new Date(`${input.referenceDate}T00:00:00.000Z`);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== input.referenceDate) {
    throw ApiError.badRequest("تاریخ مرجع نامعتبر است");
  }

  const attributeRows = await prisma.statisticsAttribute.findMany({
    where: { topicId: topic.id },
    include: { values: { orderBy: [{ position: "asc" }, { createdAt: "asc" }] } },
    orderBy: [{ position: "asc" }, { createdAt: "asc" }],
  });
  if (attributeRows.length === 0) throw ApiError.badRequest("ابتدا ویژگی‌های این موضوع را تعریف کنید");

  const attributes: AggregationAttribute[] = attributeRows.map((attribute) => ({
    id: attribute.id,
    name: attribute.name,
    position: attribute.position,
    values: attribute.values.map((value) => ({ id: value.id, label: value.label, parentId: value.parentId, position: value.position })),
  }));

  const aggregationRecords: AggregationRecord[] = input.records.map((record, index) => ({
    id: `in-${index}`,
    label: record.label,
    position: index,
    values: record.values,
  }));

  const issues = validateRecords(attributes, aggregationRecords);
  if (issues.length) throw ApiError.badRequest("فهرست ریز داده معتبر نیست", issues);

  // تجمیع خودکار: تنها منبع اعداد همین فهرست است، پس مغایرت مجموع
  // ساختاراً غیرممکن می‌شود و هیچ عددی دستی وارد نمی‌شود.
  const aggregated = aggregateReport(attributes, aggregationRecords);

  try {
    const report = await prisma.$transaction(async (tx) => {
      await assertStatisticsUnit(user, topic.unitId, true, tx);
      const updated = await tx.statisticsTopic.updateMany({
        where: { id: topic.id, revision: input.expectedRevision },
        data: { revision: { increment: 1 } },
      });
      if (updated.count !== 1) throw ApiError.conflict("این موضوع تغییر کرده است؛ اطلاعات را تازه‌سازی و دوباره بررسی کنید");
      return tx.statisticsReport.create({
        data: {
          topicId: topic.id,
          revision: input.expectedRevision + 1,
          referenceDate: date,
          total: aggregated.total,
          snapshot: aggregated.dimensions as unknown as Prisma.InputJsonValue,
          description: input.description,
          source: input.source,
          authorId: user.id,
          records: {
            create: input.records.map((record, index) => ({
              position: index,
              label: record.label,
              values: record.values as Prisma.InputJsonValue,
            })),
          },
        },
      });
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    return ok({ report, total: aggregated.total, dimensions: aggregated.dimensions }, 201);
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && (error.code === "P2034" || error.code === "P2002")) {
      throw ApiError.conflict("اطلاعات هم‌زمان تغییر کرده است؛ دوباره بررسی کنید");
    }
    throw error;
  }
});
