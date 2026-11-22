// سرویس قالب گزارش آماری: اعتبارسنجی ورودی (zod)، بارگذاری قالب با درخت کامل
// و ذخیرهٔ اتمیک گره‌ها — مشترک بین مسیرهای API.
// (استخراج‌شده از app/api/statistics/templates/route.ts در بازآرایی P3؛ فقط جابجایی)

import { Prisma } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/db";
import type { TemplateNode } from "@/lib/statistics-template";
import { ApiError } from "@/server/http";

export const fieldSchema = z.object({
  key: z.string().trim().min(1).max(60),
  label: z.string().trim().min(1).max(120),
  kind: z.enum(["number", "text"]),
  required: z.boolean(),
  hint: z.string().max(300).default(""),
  position: z.number().int().nonnegative().max(100).default(0),
});

export const nodeSchema = z.object({
  id: z.string().trim().min(1).max(100),
  parentId: z.string().trim().min(1).max(100).nullable(),
  title: z.string().trim().min(1).max(160),
  position: z.number().int().nonnegative().max(1000).default(0),
  fields: z.array(fieldSchema).max(30).default([]),
});

export const inputSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("create"),
    unitId: z.string().min(1).max(100),
    title: z.string().trim().min(1).max(160),
    unitLabel: z.string().trim().max(60).default(""),
    description: z.string().max(1000).default(""),
  }),
  z.object({
    action: z.literal("save"),
    templateId: z.string().min(1).max(100),
    title: z.string().trim().min(1).max(160).optional(),
    unitLabel: z.string().trim().max(60).optional(),
    description: z.string().max(1000).optional(),
    nodes: z.array(nodeSchema).max(500),
  }),
  z.object({
    action: z.literal("publish"),
    templateId: z.string().min(1).max(100),
  }),
]);

/** شکل خروجی یک قالب با درخت کامل — قرارداد مشترک هر دو کلاینت */
export async function loadTemplate(templateId: string) {
  const template = await prisma.statisticsTemplate.findUnique({
    where: { id: templateId },
    include: {
      nodes: {
        orderBy: [{ position: "asc" }, { createdAt: "asc" }],
        include: { fields: { orderBy: [{ position: "asc" }, { createdAt: "asc" }] } },
      },
      unit: { select: { id: true, name: true } },
    },
  });
  if (!template) return null;

  return {
    id: template.id,
    unitId: template.unitId,
    unitName: template.unit.name,
    title: template.title,
    unitLabel: template.unitLabel,
    description: template.description,
    version: template.version,
    publishedAt: template.publishedAt,
    updatedAt: template.updatedAt,
    nodes: template.nodes.map((node) => ({
      id: node.id,
      parentId: node.parentId,
      title: node.title,
      position: node.position,
      fields: node.fields.map((field) => ({
        key: field.key,
        label: field.label,
        kind: field.kind as "number" | "text",
        required: field.required,
        hint: field.hint,
        position: field.position,
      })),
    })),
  };
}

/**
 * ذخیرهٔ اتمیک درخت قالب.
 *
 * مراحل و چرایی‌شان:
 * ۱. حذف گره‌های حذف‌شده — اما گره‌ای که دادهٔ ثبت‌شده دارد حذف نمی‌شود.
 *    حذف والد cascade است، پس پیش از حذف بررسی می‌کنیم تا خطای مبهم
 *    دیتابیس به پیام فارسی تبدیل شود و تاریخچه از دست نرود.
 * ۲. درج/به‌روزرسانی در دو گذر: ابتدا بدون والد تا ترتیب وابستگی مهم نباشد،
 *    سپس والدها ست شوند. این کار از خطای FK در درخت تازه‌ساخته
 *    (فرزند پیش از والد) جلوگیری می‌کند.
 * ۳. فیلدها با کلید پایدار: کلید حفظ می‌شود تا دادهٔ قبلی معنا ندهد.
 */
export async function saveNodes(
  templateId: string,
  nodes: TemplateNode[],
  meta: { title?: string; unitLabel?: string; description?: string },
): Promise<void> {
  await prisma.$transaction(async (tx) => {
    await tx.statisticsTemplate.update({
      where: { id: templateId },
      data: {
        ...(meta.title !== undefined ? { title: meta.title } : {}),
        ...(meta.unitLabel !== undefined ? { unitLabel: meta.unitLabel } : {}),
        ...(meta.description !== undefined ? { description: meta.description } : {}),
      },
    });

    const keepIds = new Set(nodes.map((node) => node.id));
    const current = await tx.statisticsTemplateNode.findMany({
      where: { templateId },
      select: { id: true, title: true },
    });
    const removed = current.filter((node) => !keepIds.has(node.id));

    if (removed.length) {
      const used = await tx.statisticsEntry.findMany({
        where: { nodeId: { in: removed.map((node) => node.id) } },
        select: { nodeId: true },
        take: 1,
      });
      if (used.length) {
        const title = removed.find((node) => node.id === used[0].nodeId)?.title ?? "";
        throw ApiError.conflict(
          `«${title}» دادهٔ ثبت‌شده دارد و حذف نمی‌شود؛ برای بازنشسته کردن آن، عنوان را تغییر نام دهید یا ساختار را گسترش دهید`,
        );
      }
      await tx.statisticsTemplateNode.deleteMany({ where: { id: { in: removed.map((node) => node.id) } } });
    }

    for (const node of nodes) {
      await tx.statisticsTemplateNode.upsert({
        where: { id: node.id },
        create: {
          id: node.id,
          templateId,
          parentId: null,
          title: node.title,
          position: node.position,
        },
        update: { title: node.title, position: node.position },
      });
    }
    for (const node of nodes) {
      await tx.statisticsTemplateNode.update({
        where: { id: node.id },
        data: { parentId: node.parentId },
      });
    }

    for (const node of nodes) {
      await tx.statisticsTemplateField.deleteMany({
        where: { nodeId: node.id, key: { notIn: node.fields.map((field) => field.key) } },
      });
      for (const field of node.fields) {
        await tx.statisticsTemplateField.upsert({
          where: { nodeId_key: { nodeId: node.id, key: field.key } },
          create: {
            nodeId: node.id,
            key: field.key,
            label: field.label,
            kind: field.kind,
            required: field.required,
            hint: field.hint,
            position: field.position,
          },
          update: {
            label: field.label,
            kind: field.kind,
            required: field.required,
            hint: field.hint,
            position: field.position,
          },
        });
      }
    }
  }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
}
