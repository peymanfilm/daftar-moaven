import { prisma } from "@/lib/db";
import { summarizeTree, type TemplateNode } from "@/lib/statistics-template";
import { requireUser } from "@/server/auth";
import { ApiError, handler, ok } from "@/server/http";
import { statisticsUnitIds } from "@/server/services/statistics-access";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// ═══════════════════════════════════════════════════════════════════════════
// API داشبورد آمار قالب‌محور
//
// فقط خواندنی. برای یک قالب و یک دوره، همهٔ ردیف‌ها را می‌خواند و با منطق
// مشترک summarizeTree جمع می‌زند تا «کاری که سامانه خودش کلی نشان می‌دهد»
// در وب و موبایل و داشبورد یک عدد یکسان باشد. جمع در سرور انجام می‌شود تا
// نسخهٔ موبایل با دادهٔ زیاد سنگین نشود و دو کلاینت هرگز دو عدد ندهند.
//
// GET ?templateId=&period=   → درخت جمع‌بندی‌شده + فهرست دوره‌های موجود
// GET ?unitId=               → فهرست قالب‌های قابل مشاهده با آخرین دوره
// ═══════════════════════════════════════════════════════════════════════════

export const GET = handler(async (req: Request) => {
  const user = await requireUser();
  const params = new URL(req.url).searchParams;
  const templateId = params.get("templateId");
  const unitId = params.get("unitId");
  const period = params.get("period");

  const allowed = await statisticsUnitIds(user);

  if (!templateId) {
    if (unitId && !allowed.includes(unitId)) throw ApiError.forbidden();
    const templates = await prisma.statisticsTemplate.findMany({
      where: { unitId: unitId ?? { in: allowed }, version: { gt: 0 } },
      select: {
        id: true,
        title: true,
        unitLabel: true,
        unitId: true,
        version: true,
        unit: { select: { name: true } },
      },
      orderBy: { title: "asc" },
      take: 100,
    });

    const summary = await Promise.all(
      templates.map(async (template) => {
        const periods = await prisma.statisticsEntry.findMany({
          where: { templateId: template.id },
          select: { period: true },
          distinct: ["period"],
          orderBy: { period: "desc" },
          take: 12,
        });
        const latest = periods[0]?.period ?? null;
        const count = latest
          ? await prisma.statisticsEntry.count({ where: { templateId: template.id, period: latest } })
          : 0;
        return {
          id: template.id,
          title: template.title,
          unitLabel: template.unitLabel,
          unitId: template.unitId,
          unitName: template.unit.name,
          version: template.version,
          periods: periods.map((item) => item.period),
          latestPeriod: latest,
          latestCount: count,
        };
      }),
    );

    return ok({
      units: await prisma.orgUnit.findMany({
        where: { id: { in: allowed } },
        select: { id: true, name: true },
        orderBy: { name: "asc" },
      }),
      templates: summary,
    });
  }

  if (period && !/^\d{4}-\d{2}$/.test(period)) throw ApiError.badRequest("دوره نامعتبر است");

  const template = await prisma.statisticsTemplate.findFirst({
    where: { id: templateId, unitId: { in: allowed }, version: { gt: 0 } },
    include: {
      nodes: { include: { fields: { orderBy: { position: "asc" } } }, orderBy: { position: "asc" } },
      unit: { select: { id: true, name: true } },
    },
  });
  if (!template) throw ApiError.notFound();

  const periods = await prisma.statisticsEntry.findMany({
    where: { templateId: template.id },
    select: { period: true },
    distinct: ["period"],
    orderBy: { period: "desc" },
    take: 24,
  });
  const selectedPeriod = period ?? periods[0]?.period ?? null;
  const selectedVersion = selectedPeriod
    ? await prisma.statisticsEntry.findFirst({
        where: { templateId: template.id, period: selectedPeriod },
        orderBy: [{ version: "desc" }, { createdAt: "desc" }],
        select: { version: true },
      }).then((entry) => entry?.version ?? null)
    : null;
  const revision = selectedVersion
    ? await prisma.statisticsTemplateRevision.findUnique({
        where: { templateId_version: { templateId: template.id, version: selectedVersion } },
      })
    : null;
  const reportTemplate = {
    ...template,
    title: revision?.title ?? template.title,
    unitLabel: revision?.unitLabel ?? template.unitLabel,
  };

  const entries = selectedPeriod
    ? await prisma.statisticsEntry.findMany({
        where: { templateId: template.id, period: selectedPeriod, ...(selectedVersion ? { version: selectedVersion } : {}) },
        select: { nodeId: true, values: true },
      })
    : [];

  const nodes: TemplateNode[] = ((revision?.snapshot as { nodes?: TemplateNode[] } | undefined)?.nodes ?? template.nodes.map((node) => ({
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
  }))).map((node) => ({ ...node, fields: [...node.fields].sort((a, b) => a.position - b.position) }));

  const tree = summarizeTree(
    nodes,
    entries.map((entry) => ({
      nodeId: entry.nodeId,
      values: (entry.values ?? {}) as Record<string, unknown>,
    })),
  );

  // فیلدهای عددی که در ریشه‌ها مشترک‌اند — همین‌ها «کل» را می‌سازند
  const totals: { key: string; label: string; value: number }[] = [];
  const seen = new Set<string>();
  for (const root of tree.roots) {
    for (const [key, value] of Object.entries(root.totals)) {
      if (seen.has(key)) continue;
      seen.add(key);
      const owner = nodes.find((node) => node.fields.some((field) => field.key === key));
      const field = owner?.fields.find((item) => item.key === key);
      if (field && field.kind === "number") {
        totals.push({ key, label: field.label, value });
      }
    }
  }

  return ok({
    template: {
      id: reportTemplate.id,
      title: reportTemplate.title,
      unitLabel: reportTemplate.unitLabel,
      unitId: reportTemplate.unitId,
      unitName: reportTemplate.unit.name,
      version: selectedVersion ?? template.version,
    },
    periods: periods.map((item) => item.period),
    period: selectedPeriod,
    totals,
    roots: tree.roots,
    entryCount: entries.length,
  });
});
