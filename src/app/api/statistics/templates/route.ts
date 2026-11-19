import { Prisma } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/db";
import {
  hasDuplicateSibling,
  validateTemplate,
  type TemplateField,
  type TemplateNode,
} from "@/lib/statistics-template";
import { requireUser } from "@/server/auth";
import { ApiError, handler, ok, parseBody } from "@/server/http";
import { assertStatisticsUnit, statisticsUnitIds } from "@/server/services/statistics-access";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// ═══════════════════════════════════════════════════════════════════════════
// API طراحی قالب گزارش — محیط مسئول اداره
//
// این مسیر فقط برای کسانی است که دسترسی نوشتن آماری به اداره دارند. کاربر
// ثبت آمار به این مسیر کاری ندارد؛ او از /api/statistics/entry استفاده
// می‌کند تا درخت کامل را نبیند و فقط مسیر انتخاب را طی کند.
//
// GET  ?unitId=       → فهرست قالب‌های اداره (هر قالب با درخت کامل)
// GET  ?templateId=   → یک قالب با درخت و فیلدها
// POST action=create  → ساخت قالب جدید
// POST action=save    → جایگزینی کامل درخت (ذخیرهٔ پیش‌نویس)
// POST action=publish → انتشار نسخهٔ جدید پس از اعتبارسنجی ساختار
// ═══════════════════════════════════════════════════════════════════════════

const fieldSchema = z.object({
  key: z.string().trim().min(1).max(60),
  label: z.string().trim().min(1).max(120),
  kind: z.enum(["number", "text"]),
  required: z.boolean(),
  hint: z.string().max(300).default(""),
  position: z.number().int().nonnegative().max(100).default(0),
});

const nodeSchema = z.object({
  id: z.string().trim().min(1).max(100),
  parentId: z.string().trim().min(1).max(100).nullable(),
  title: z.string().trim().min(1).max(160),
  position: z.number().int().nonnegative().max(1000).default(0),
  fields: z.array(fieldSchema).max(30).default([]),
});

const inputSchema = z.discriminatedUnion("action", [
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
async function loadTemplate(templateId: string) {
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
async function saveNodes(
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

export const GET = handler(async (req: Request) => {
  const user = await requireUser();
  const params = new URL(req.url).searchParams;
  const templateId = params.get("templateId");
  const unitId = params.get("unitId");

  const allowed = await statisticsUnitIds(user);
  const writable = await statisticsUnitIds(user, true);

  if (templateId) {
    const found = await prisma.statisticsTemplate.findFirst({
      where: { id: templateId, unitId: { in: allowed } },
      select: { unitId: true, version: true },
    });
    if (!found) throw ApiError.notFound();
    const requestedVersion = params.get("version");
    if (requestedVersion && !/^\d+$/.test(requestedVersion)) throw ApiError.badRequest("نسخهٔ قالب نامعتبر است");
    if (requestedVersion && Number(requestedVersion) > found.version) throw ApiError.notFound();
    const full = requestedVersion
      ? await prisma.statisticsTemplateRevision.findUnique({
          where: { templateId_version: { templateId, version: Number(requestedVersion) } },
          include: { template: { include: { unit: { select: { id: true, name: true } } } } },
        }).then((revision) => revision ? {
          id: revision.templateId,
          unitId: revision.template.unitId,
          unitName: revision.template.unit.name,
          title: revision.title,
          unitLabel: revision.unitLabel,
          description: revision.description,
          version: revision.version,
          publishedAt: revision.publishedAt,
          nodes: ((revision.snapshot as { nodes: TemplateNode[] }).nodes ?? []),
        } : null)
      : await loadTemplate(templateId);
    if (!full) throw ApiError.notFound();
    return ok({ template: full, writable: writable.includes(found.unitId) });
  }

  if (unitId && !allowed.includes(unitId)) throw ApiError.forbidden();

  const ids = await prisma.statisticsTemplate.findMany({
    where: { unitId: unitId ?? { in: allowed } },
    orderBy: { updatedAt: "desc" },
    take: 100,
    select: { id: true },
  });

  const loaded = await Promise.all(ids.map((item) => loadTemplate(item.id)));

  return ok({
    units: await prisma.orgUnit.findMany({
      where: { id: { in: allowed } },
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    }),
    writable,
    templates: loaded.filter((item) => item !== null),
  });
});

export const POST = handler(async (req: Request) => {
  const user = await requireUser();
  const input = await parseBody(req, inputSchema);

  if (input.action === "create") {
    const created = await prisma.$transaction(async (tx) => {
      await assertStatisticsUnit(user, input.unitId, true, tx);
      return tx.statisticsTemplate.create({
        data: {
          unitId: input.unitId,
          title: input.title,
          unitLabel: input.unitLabel,
          description: input.description,
          createdById: user.id,
        },
      });
    });
    return ok({ template: await loadTemplate(created.id) }, 201);
  }

  const existing = await prisma.statisticsTemplate.findUnique({
    where: { id: input.templateId },
    select: { id: true, unitId: true, version: true },
  });
  if (!existing) throw ApiError.notFound();
  await assertStatisticsUnit(user, existing.unitId, true);

  if (input.action === "save") {
    const nodes: TemplateNode[] = input.nodes.map((node) => ({
      id: node.id,
      parentId: node.parentId,
      title: node.title,
      position: node.position,
      fields: node.fields as TemplateField[],
    }));

    // یکتایی عنوان بین هم‌نیاها: کاربر در مرحلهٔ انتخاب فقط عنوان را می‌بیند،
    // پس دو «فعال» در یک سطح برایش قابل تفکیک نیست.
    for (const node of nodes) {
      if (hasDuplicateSibling(nodes, node.parentId, node.title, node.id)) {
        throw ApiError.badRequest(`عنوان «${node.title}» در همین سطح تکراری است`);
      }
    }

    await saveNodes(existing.id, nodes, input);
    return ok({ template: await loadTemplate(existing.id) });
  }

  // action === "publish"
  const current = await prisma.statisticsTemplate.findUniqueOrThrow({
    where: { id: existing.id },
    include: { nodes: { include: { fields: true } } },
  });

  const nodes: TemplateNode[] = current.nodes.map((node) => ({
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
  }));

  const issues = validateTemplate(nodes);
  if (issues.length) throw ApiError.badRequest("ساختار قالب کامل نیست", issues);

  const published = await prisma.$transaction(async (tx) => {
    const nextVersion = existing.version + 1;
    const updated = await tx.statisticsTemplate.update({
      where: { id: existing.id },
      data: { version: nextVersion, publishedAt: new Date(), publishedById: user.id },
      include: {
        nodes: {
          orderBy: [{ position: "asc" }, { createdAt: "asc" }],
          include: { fields: { orderBy: [{ position: "asc" }, { createdAt: "asc" }] } },
        },
      },
    });
    await tx.statisticsTemplateRevision.create({
      data: {
        templateId: updated.id,
        version: nextVersion,
        title: updated.title,
        unitLabel: updated.unitLabel,
        description: updated.description,
        publishedById: user.id,
        snapshot: {
          nodes: updated.nodes.map((node) => ({
            id: node.id,
            parentId: node.parentId,
            title: node.title,
            position: node.position,
            fields: node.fields.map((field) => ({
              key: field.key,
              label: field.label,
              kind: field.kind,
              required: field.required,
              hint: field.hint,
              position: field.position,
            })),
          })),
        },
      },
    });
    const introduced = updated.nodes.filter((node) => !current.nodes.some((previous) => previous.id === node.id)).map((node) => node.id);
    if (introduced.length) {
      await tx.statisticsTemplateNode.updateMany({
        where: { id: { in: introduced } },
        data: { introducedInVersion: nextVersion },
      });
    }
    return updated;
  });

  return ok({ template: await loadTemplate(existing.id), version: published.version });
});
