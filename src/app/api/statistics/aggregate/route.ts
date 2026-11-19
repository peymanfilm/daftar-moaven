import { Prisma } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { aggregateReport, SCIENTIFIC_ASSOCIATION_PRESET, validateRecords, type AggregationAttribute, type AggregationRecord } from "@/lib/statistics-aggregation";
import { requireUser } from "@/server/auth";
import { ApiError, handler, ok, parseBody } from "@/server/http";
import { assertStatisticsUnit, statisticsUnitIds } from "@/server/services/statistics-access";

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

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const valueSchema = z.object({
  id: z.string().min(1).max(100).optional(),
  label: z.string().trim().min(1).max(120),
  parentLabel: z.string().trim().min(1).max(120).nullable().optional(),
});

const attributeSchema = z.object({
  name: z.string().trim().min(1).max(120),
  values: z.array(valueSchema).min(1).max(100),
});

const recordSchema = z.object({
  label: z.string().trim().max(200),
  values: z.record(z.string(), z.string().min(1).max(100)),
});

const inputSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("preset"), unitId: z.string().min(1).max(100) }),
  z.object({
    action: z.literal("attributes"),
    topicId: z.string().min(1).max(100),
    attributes: z.array(attributeSchema).min(1).max(20),
  }),
  z.object({
    action: z.literal("records"),
    topicId: z.string().min(1).max(100),
    expectedRevision: z.number().int().nonnegative(),
    referenceDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    records: z.array(recordSchema).max(5000),
    description: z.string().max(2000).default(""),
    source: z.string().max(500).default(""),
  }),
]);

/** ساختار ویژگی با مقادیر مرتب‌شده برای ارسال به کلاینت */
type AttributePayload = {
  id: string;
  name: string;
  position: number;
  values: { id: string; label: string; parentId: string | null; position: number }[];
};

async function loadAttributes(topicIds: string[]): Promise<Map<string, AttributePayload[]>> {
  if (topicIds.length === 0) return new Map();
  const rows = await prisma.statisticsAttribute.findMany({
    where: { topicId: { in: topicIds } },
    orderBy: [{ position: "asc" }, { createdAt: "asc" }],
    include: { values: { orderBy: [{ position: "asc" }, { createdAt: "asc" }] } },
  });
  const grouped = new Map<string, AttributePayload[]>();
  for (const row of rows) {
    const bucket = grouped.get(row.topicId) ?? [];
    bucket.push({
      id: row.id,
      name: row.name,
      position: row.position,
      values: row.values.map((value) => ({
        id: value.id,
        label: value.label,
        parentId: value.parentId,
        position: value.position,
      })),
    });
    grouped.set(row.topicId, bucket);
  }
  return grouped;
}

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

/**
 * آیا این شناسه (ویژگی یا مقدار) در رکوردهای ریز ثبت‌شده به‌کار رفته است؟
 *
 * چرا در JS و نه با فیلتر JSON دیتابیس: فیلتر مسیر JSON در Prisma به شکل
 * خاصی نیاز دارد و برای کلید پویا شکننده است. تعداد رکوردها محدود است
 * (سقف ۵۰۰۰ در هر گزارش)، پس بررسی در حافظه ساده و قابل اعتماد است و
 * جلوی حذف داده‌ای که سابقه به آن وابسته است را می‌گیرد.
 */
async function valueUsedInHistory(
  tx: Prisma.TransactionClient,
  topicId: string,
  id: string,
): Promise<boolean> {
  const records = await tx.statisticsRecord.findMany({
    where: { report: { topicId } },
    select: { values: true },
    take: 5000,
  });
  return records.some((record) => {
    const values = record.values as Record<string, unknown> | null;
    if (!values || typeof values !== "object") return false;
    if (Object.prototype.hasOwnProperty.call(values, id)) return true;
    return Object.values(values).some((value) => value === id);
  });
}

/**
 * جایگزینی ویژگی‌های یک موضوع.
 *
 * نکتهٔ مهم دربارهٔ تاریخچه: شناسهٔ ویژگی و مقدار تا حد امکان حفظ می‌شود
 * تا معنی گزارش‌های قبلی تغییر نکند. ویژگی یا مقداری که در گزارش ثبت‌شده
 * استفاده شده باشد حذف نمی‌شود؛ چون رکوردهای ریز نسخه‌های قبلی به آن
 * ارجاع دارند و حذف، سابقه را بی‌معنی می‌کرد.
 */
async function replaceAttributes(topicId: string, attributes: z.infer<typeof attributeSchema>[]) {
  return prisma.$transaction(async (tx) => {
    const existing = await tx.statisticsAttribute.findMany({ where: { topicId }, include: { values: true } });
    const existingByName = new Map(existing.map((attribute) => [attribute.name, attribute]));
    const keptAttributeIds = new Set<string>();

    for (const [index, input] of attributes.entries()) {
      const current = existingByName.get(input.name);
      let attributeId: string;
      if (current) {
        attributeId = current.id;
        keptAttributeIds.add(current.id);
        await tx.statisticsAttribute.update({ where: { id: current.id }, data: { position: index } });
      } else {
        const created = await tx.statisticsAttribute.create({ data: { topicId, name: input.name, position: index } });
        attributeId = created.id;
        keptAttributeIds.add(created.id);
      }

      const currentValues = current?.values ?? [];
      const valueByLabel = new Map(currentValues.map((value) => [value.label, value]));
      const resolved = new Map<string, string>();

      for (const [valueIndex, value] of input.values.entries()) {
        const match = valueByLabel.get(value.label);
        if (match) {
          await tx.statisticsAttributeValue.update({ where: { id: match.id }, data: { position: valueIndex } });
          resolved.set(value.label, match.id);
        } else {
          const created = await tx.statisticsAttributeValue.create({
            data: { attributeId, label: value.label, position: valueIndex, parentId: null },
          });
          resolved.set(value.label, created.id);
        }
      }

      // اتصال فرزندان بر اساس برچسب والد (ورودی کاربر برچسب است، نه شناسه)
      for (const value of input.values) {
        if (!value.parentLabel) continue;
        const childId = resolved.get(value.label);
        const parentId = resolved.get(value.parentLabel);
        if (!childId || !parentId) {
          throw ApiError.badRequest(`والد «${value.parentLabel}» برای «${value.label}» در همان ویژگی تعریف نشده است`);
        }
        if (childId === parentId) throw ApiError.badRequest(`مقدار «${value.label}» نمی‌تواند والد خودش باشد`);
        await tx.statisticsAttributeValue.update({ where: { id: childId }, data: { parentId } });
      }

      const keepIds = new Set(resolved.values());
      for (const value of currentValues) {
        if (keepIds.has(value.id)) continue;
        const childCount = await tx.statisticsAttributeValue.count({ where: { parentId: value.id } });
        if (childCount > 0) {
          throw ApiError.badRequest(`مقدار «${value.label}» زیرگروه دارد؛ ابتدا زیرگروه‌ها را حذف کنید`);
        }
        if (await valueUsedInHistory(tx, topicId, value.id)) {
          throw ApiError.badRequest(`مقدار «${value.label}» در گزارش‌های ثبت‌شده استفاده شده و قابل حذف نیست`);
        }
        await tx.statisticsAttributeValue.delete({ where: { id: value.id } });
      }
    }

    // ویژگی حذف‌شدهٔ بدون سابقه پاک می‌شود؛ دارای سابقه حفظ می‌شود تا
    // معنی نسخه‌های قبلی تغییر نکند.
    for (const attribute of existing) {
      if (keptAttributeIds.has(attribute.id)) continue;
      if (await valueUsedInHistory(tx, topicId, attribute.id)) {
        throw ApiError.badRequest(`ویژگی «${attribute.name}» در گزارش‌های ثبت‌شده استفاده شده و قابل حذف نیست`);
      }
      await tx.statisticsAttribute.delete({ where: { id: attribute.id } });
    }

    await tx.statisticsTopic.update({ where: { id: topicId }, data: { revision: { increment: 1 } } });
    return tx.statisticsTopic.findUniqueOrThrow({ where: { id: topicId } });
  }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
}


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

