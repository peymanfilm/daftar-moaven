// سرویس ورود داده آماری: اسکیماهای ورودی، بارگذاری قالب منتشرشده و مسیر عنوان‌ها.
// (استخراج‌شده از app/api/statistics/entry/route.ts در بازآرایی P3؛ فقط جابجایی)

import { z } from "zod";
import { prisma } from "@/lib/db";
import type { TemplateNode } from "@/lib/statistics-template";
import { requireUser } from "@/server/auth";
import { statisticsUnitIds } from "@/server/services/statistics-access";

export const periodSchema = z.string().regex(/^\d{4}-\d{2}$/, "دوره باید به شکل ۱۴۰۵-۰۷ باشد");

export const rowSchema = z.object({
  label: z.string().trim().max(200).default(""),
  values: z.record(z.string(), z.union([z.string(), z.number(), z.null()])),
});

export const inputSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("save"),
    templateId: z.string().min(1).max(100),
    nodeId: z.string().min(1).max(100),
    period: periodSchema,
    expectedVersion: z.number().int().nonnegative(),
    rows: z.array(rowSchema).max(5000),
    /** اگر true، ردیف‌های قبلی همین برگ و دوره جایگزین می‌شوند */
    replace: z.boolean().default(true),
  }),
  z.object({
    action: z.literal("import"),
    templateId: z.string().min(1).max(100),
    nodeId: z.string().min(1).max(100),
    period: periodSchema,
    expectedVersion: z.number().int().nonnegative(),
    requestKey: z.string().min(8).max(120),
    markerVersion: z.number().int().nonnegative(),
    markerNodeId: z.string().min(1).max(100),
    markerPeriod: periodSchema,
    rows: z.array(rowSchema).max(5000),
  }),
]);

/** قالب منتشرشده به شکل درخت مشترک */
export async function loadPublished(templateId: string) {
  const user = await requireUser();
  const allowed = await statisticsUnitIds(user);
  const template = await prisma.statisticsTemplate.findFirst({
    where: { id: templateId, unitId: { in: allowed }, version: { gt: 0 } },
    include: { nodes: { include: { fields: true }, orderBy: [{ position: "asc" }] } },
  });
  if (!template) return null;

  const revision = await prisma.statisticsTemplateRevision.findUnique({
    where: { templateId_version: { templateId: template.id, version: template.version } },
  });
  const snapshotNodes = (revision?.snapshot as { nodes?: TemplateNode[] } | null)?.nodes;
  const nodes: TemplateNode[] = (snapshotNodes ?? template.nodes.map((node) => ({
    id: node.id,
    parentId: node.parentId,
    title: node.title,
    position: node.position,
    fields: node.fields
      .slice()
      .sort((a, b) => a.position - b.position)
      .map((field) => ({
        key: field.key,
        label: field.label,
        kind: field.kind as "number" | "text",
        required: field.required,
        hint: field.hint,
        position: field.position,
      })),
  }))).map((node) => ({
    ...node,
    fields: [...node.fields].sort((a, b) => a.position - b.position),
  }));

  return {
    template: {
      ...template,
      title: revision?.title ?? template.title,
      unitLabel: revision?.unitLabel ?? template.unitLabel,
      description: revision?.description ?? template.description,
    },
    nodes,
    user,
  };
}

/** مسیر عنوان‌ها از ریشه تا گره — همان چیزی که بالای فرم نمایش داده می‌شود */
export function pathOf(nodes: TemplateNode[], nodeId: string): string[] {
  const byId = new Map(nodes.map((node) => [node.id, node]));
  const path: string[] = [];
  let cursor: string | null = nodeId;
  const seen = new Set<string>();
  while (cursor && !seen.has(cursor)) {
    seen.add(cursor);
    const node = byId.get(cursor);
    if (!node) break;
    path.unshift(node.title);
    cursor = node.parentId;
  }
  return path;
}
