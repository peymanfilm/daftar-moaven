// سرویس ویژگی‌ها و مقادیر آماری: اسکیماهای ورودی، بارگذاری ویژگی‌ها و
// جایگزینی اتمیک ویژگی‌های یک موضوع با حفاظت از تاریخچهٔ گزارش‌ها.
// (استخراج‌شده از app/api/statistics/aggregate/route.ts در بازآرایی P3؛ فقط جابجایی)

import { Prisma } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { ApiError } from "@/server/http";

export const valueSchema = z.object({
  id: z.string().min(1).max(100).optional(),
  label: z.string().trim().min(1).max(120),
  parentLabel: z.string().trim().min(1).max(120).nullable().optional(),
});

export const attributeSchema = z.object({
  name: z.string().trim().min(1).max(120),
  values: z.array(valueSchema).min(1).max(100),
});

export const recordSchema = z.object({
  label: z.string().trim().max(200),
  values: z.record(z.string(), z.string().min(1).max(100)),
});

export const inputSchema = z.discriminatedUnion("action", [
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

export async function loadAttributes(topicIds: string[]): Promise<Map<string, AttributePayload[]>> {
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
export async function replaceAttributes(topicId: string, attributes: z.infer<typeof attributeSchema>[]) {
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
