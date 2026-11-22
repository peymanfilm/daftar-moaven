import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import {
  directChildren,
  normalizeEntryValues,
  pathLabel,
  validateEntryValues,
} from "@/lib/statistics-template";
import { requireUser } from "@/server/auth";
import { ApiError, handler, ok, parseBody } from "@/server/http";
import { assertStatisticsUnit, statisticsUnitIds } from "@/server/services/statistics-access";
import { inputSchema, loadPublished, pathOf } from "@/server/services/statistics-entry";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// ═══════════════════════════════════════════════════════════════════════════
// API ورود داده آماری — محیط کاربر ثبت آمار
//
// تفاوت بنیادی با /api/statistics/templates: این مسیر درخت کامل را افشا
// نمی‌کند. کلاینت مرحله‌به‌مرحله فقط زیرعنوان‌های مستقیم را می‌گیرد، همان‌طور
// که کاربر انتخاب می‌کند. چرا: اگر درخت کامل ارسال شود، UI مجبور می‌شود آن
// را بسازد و کاربر سردرگم می‌شود؛ و اگر ساختار بزرگ شود، payload سنگین
// می‌شود.
//
// GET  ?unitId=                     → گزارش‌های منتشرشدهٔ اداره (مرحلهٔ ۱)
// GET  ?templateId=&parentId=       → زیرعنوان‌های مستقیم یک گره (مرحلهٔ ۲)
// GET  ?templateId=&nodeId=&period= → فیلدهای برگ + ردیف‌های موجود
// POST action=save                  → ثبت ردیف‌های یک برگ برای یک دوره
// POST action=import                → ثبت دسته‌ای از اکسل (idempotent)
//
// اسکیماهای zod و سرویس (loadPublished/pathOf) در
// src/server/services/statistics-entry.ts هستند (بازآرایی P3).
// ═══════════════════════════════════════════════════════════════════════════

export const GET = handler(async (req: Request) => {
  const user = await requireUser();
  const params = new URL(req.url).searchParams;
  const unitId = params.get("unitId");
  const templateId = params.get("templateId");
  const parentId = params.get("parentId");
  const nodeId = params.get("nodeId");
  const period = params.get("period");

  const allowed = await statisticsUnitIds(user);
  const writable = await statisticsUnitIds(user, true);

  // مرحلهٔ ۱ — گزارش‌های منتشرشده برای انتخاب
  if (!templateId) {
    if (unitId && !allowed.includes(unitId)) throw ApiError.forbidden();
    const templates = await prisma.statisticsTemplate.findMany({
      where: { unitId: unitId ?? { in: allowed }, version: { gt: 0 } },
      select: {
        id: true,
        unitId: true,
        title: true,
        unitLabel: true,
        description: true,
        version: true,
        unit: { select: { name: true } },
      },
      orderBy: [{ title: "asc" }],
      take: 200,
    });
    return ok({
      units: await prisma.orgUnit.findMany({
        where: { id: { in: allowed } },
        select: { id: true, name: true },
        orderBy: { name: "asc" },
      }),
      writable,
      templates: templates.map((item) => ({
        id: item.id,
        unitId: item.unitId,
        unitName: item.unit.name,
        title: item.title,
        unitLabel: item.unitLabel,
        description: item.description,
        version: item.version,
      })),
    });
  }

  const loaded = await loadPublished(templateId);
  if (!loaded) throw ApiError.notFound();
  const { template, nodes } = loaded;

  // مرحلهٔ ۳ — فیلدهای برگ و ردیف‌های موجود همان دوره
  if (nodeId) {
    if (period && !/^\d{4}-\d{2}$/.test(period)) throw ApiError.badRequest("دوره نامعتبر است");
    const target = nodes.find((node) => node.id === nodeId);
    if (!target) throw ApiError.notFound();
    if (nodes.some((node) => node.parentId === nodeId)) {
      throw ApiError.badRequest("این عنوان زیرعنوان دارد؛ ابتدا یکی از زیرعنوان‌ها را انتخاب کنید");
    }

    const entries = period
      ? await prisma.statisticsEntry.findMany({
          where: { templateId: template.id, nodeId, period, version: template.version },
          orderBy: { createdAt: "asc" },
          select: {
            id: true,
            label: true,
            values: true,
            author: { select: { name: true } },
            createdAt: true,
          },
        })
      : [];

    return ok({
      template: {
        id: template.id,
        title: template.title,
        unitLabel: template.unitLabel,
        unitId: template.unitId,
        version: template.version,
      },
      writable: writable.includes(template.unitId),
      node: { id: target.id, title: target.title },
      path: pathOf(nodes, target.id),
      fields: target.fields,
      period: period ?? null,
      rows: entries.map((entry) => ({
        id: entry.id,
        label: entry.label,
        values: entry.values as Record<string, string | number | null>,
        authorName: entry.author.name,
        createdAt: entry.createdAt,
      })),
    });
  }

  // مرحلهٔ ۲ — فقط زیرعنوان‌های مستقیم؛ درخت کامل افشا نمی‌شود
  const parent = parentId ?? null;
  if (parent && !nodes.some((node) => node.id === parent)) throw ApiError.notFound();

  return ok({
    template: {
      id: template.id,
      title: template.title,
      unitLabel: template.unitLabel,
      unitId: template.unitId,
    },
    writable: writable.includes(template.unitId),
    parent: parent ? { id: parent, path: pathOf(nodes, parent) } : null,
    options: directChildren(nodes, parent).map((node) => {
      const childCount = nodes.filter((item) => item.parentId === node.id).length;
      return {
        id: node.id,
        title: node.title,
        isLeaf: childCount === 0,
        childrenCount: childCount,
      };
    }),
  });
});

export const POST = handler(async (req: Request) => {
  const user = await requireUser();
  const input = await parseBody(req, inputSchema);

  const loaded = await loadPublished(input.templateId);
  if (!loaded) throw ApiError.notFound();
  const { template, nodes } = loaded;

  const target = nodes.find((node) => node.id === input.nodeId);
  if (!target) throw ApiError.notFound();
  if (nodes.some((node) => node.parentId === input.nodeId)) {
    throw ApiError.badRequest("این عنوان زیرعنوان دارد و نقطهٔ ورود داده نیست");
  }

  await assertStatisticsUnit(user, template.unitId, true);

  // نسخهٔ قالب: اگر کاربر فرمی از نسخهٔ قدیمی باز کرده باشد، ثبت باید رد شود
  // تا داده در ساختار منقضی نوشته نشود.
  if (input.expectedVersion !== template.version) {
    throw ApiError.conflict(
      "قالب این گزارش به‌روزرسانی شده است؛ صفحه را تازه کنید و دوباره ثبت کنید",
    );
  }

  if (input.action === "import") {
    if (input.markerVersion !== template.version || input.markerNodeId !== input.nodeId || input.markerPeriod !== input.period) {
      throw ApiError.badRequest(
        "این فایل برای همین گزارش، عنوان، دوره یا نسخهٔ قالب نیست؛ فایل نمونهٔ همین عنوان و دوره را دانلود کنید",
      );
    }
    const existing = await prisma.statisticsEntryBatch.findUnique({
      where: { actorId_requestKey: { actorId: user.id, requestKey: input.requestKey } },
    });
    if (existing) {
      return ok({ duplicate: true, result: existing.result }, 200);
    }
  }

  // اعتبارسنجی همهٔ ردیف‌ها با قاعدهٔ مشترک — همان چیزی که فرم دستی استفاده می‌کند
  const issues: { row: number; field: string; message: string }[] = [];
  const prepared = input.rows.map((row, index) => {
    const rowIssues = validateEntryValues(target.fields, row.values);
    for (const issue of rowIssues) {
      issues.push({
        row: index + 1,
        field: issue.field,
        message: issue.message,
      });
    }
    return {
      label: row.label,
      values: normalizeEntryValues(target.fields, row.values),
    };
  });
  if (issues.length) throw ApiError.badRequest("داده‌های ورودی معتبر نیست", issues);

  const path = pathOf(nodes, target.id);

  const result = await prisma.$transaction(
    async (tx) => {
      if (input.action === "save" && input.replace) {
        await tx.statisticsEntry.deleteMany({
          where: { templateId: template.id, nodeId: target.id, period: input.period, version: template.version },
        });
      }

      const created = await tx.statisticsEntry.createMany({
        data: prepared.map((row) => ({
          templateId: template.id,
          unitId: template.unitId,
          nodeId: target.id,
          version: template.version,
          period: input.period,
          pathTitles: path as unknown as Prisma.InputJsonValue,
          values: row.values as unknown as Prisma.InputJsonValue,
          authorId: user.id,
        })),
      });

      if (input.action === "import") {
        await tx.statisticsEntryBatch.create({
          data: {
            actorId: user.id,
            requestKey: input.requestKey,
            requestHash: `${input.templateId}:${input.nodeId}:${input.period}:${prepared.length}`,
            templateId: template.id,
            period: input.period,
            result: { count: created.count, path } as unknown as Prisma.InputJsonValue,
          },
        });
      }

      return created;
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
  );

  return ok(
    {
      count: result.count,
      path,
      pathLabel: pathLabel(path),
      period: input.period,
      version: template.version,
    },
    201,
  );
});
