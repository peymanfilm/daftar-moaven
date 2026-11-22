// قالب گزارش آماری — ورودی و تجمیع: اعتبارسنجی/نرمال‌سازی مقدارها و جمع‌بندی
// رکوردها روی درخت برای داشبورد و پیش‌نمایش.
// (بخشی از statistics-template — جدایش مسئولیت در بازآرایی P3؛ فقط جابجایی)
// مدل و اعتبارسنجی ساختار قالب در template.ts است.

import { toEnDigits } from "../digits";
import { type TemplateField, type TemplateNode, indexTemplate } from "./template";

/** نتیجهٔ اعتبارسنجی یک مقدار ورودی */
export type FieldValueIssue = { field: string; message: string };

/**
 * اعتبارسنجی مقدارهای یک رکورد بر اساس تعریف فیلدها.
 *
 * نکتهٔ کلیدی: «صفر» با «وارد نشده» یکی نیست. اگر فیلد الزامی خالی بماند
 * خطا می‌دهد؛ اما اگر کاربر عمداً صفر بنویسد، مقدار معتبر است و باید
 * ذخیره شود. برای همین از undefined/null استفاده می‌کنیم، نه از falsy.
 */
export function validateEntryValues(
  fields: TemplateField[],
  values: Record<string, unknown>,
): FieldValueIssue[] {
  const issues: FieldValueIssue[] = [];
  for (const field of fields) {
    const raw = values[field.key];
    const empty =
      raw === undefined || raw === null || (typeof raw === "string" && raw.trim() === "");

    if (empty) {
      if (field.required) issues.push({ field: field.key, message: `«${field.label}» الزامی است` });
      continue;
    }

    if (field.kind === "number") {
      const value = typeof raw === "number" ? raw : Number(toEnDigits(String(raw)).trim());
      if (!Number.isFinite(value)) {
        issues.push({ field: field.key, message: `«${field.label}» باید عدد باشد` });
        continue;
      }
      if (!Number.isInteger(value)) {
        issues.push({ field: field.key, message: `«${field.label}» باید عدد صحیح باشد` });
        continue;
      }
      if (value < 0) {
        issues.push({ field: field.key, message: `«${field.label}» نمی‌تواند منفی باشد` });
      }
      continue;
    }

    if (String(raw).trim().length > 500) {
      issues.push({ field: field.key, message: `«${field.label}» حداکثر ۵۰۰ نویسه باشد` });
    }
  }
  return issues;
}

/** تبدیل مقدار خام به شکل ذخیره‌شدنی (عدد واقعی برای kind=number) */
export function normalizeEntryValues(
  fields: TemplateField[],
  values: Record<string, unknown>,
): Record<string, string | number | null> {
  const result: Record<string, string | number | null> = {};
  for (const field of fields) {
    const raw = values[field.key];
    const empty =
      raw === undefined || raw === null || (typeof raw === "string" && raw.trim() === "");
    if (empty) {
      result[field.key] = null;
      continue;
    }
    if (field.kind === "number") {
      result[field.key] = Number(toEnDigits(String(raw)).trim());
      continue;
    }
    result[field.key] = String(raw).trim();
  }
  return result;
}

// ─────────────────────────── تجمیع برای نمایش ───────────────────────────

/** یک گره در درخت جمع‌بندی‌شده — همان چیزی که داشبورد و پیش‌نمایش نشان می‌دهند */
export type SummaryNode = {
  id: string;
  title: string;
  path: string[];
  depth: number;
  isLeaf: boolean;
  /** مجموع فیلدهای عددی این گره و همهٔ نوادگانش */
  totals: Record<string, number>;
  /** تعداد رکوردهای ثبت‌شده در همین گره (نه نوادگان) */
  entryCount: number;
  children: SummaryNode[];
};

export type EntryLike = {
  nodeId: string;
  values: Record<string, unknown>;
};

/**
 * جمع‌بندی رکوردها روی درخت.
 *
 * قاعدهٔ کلیدی: جمع هر گره = مجموع رکوردهای خودش + جمع همهٔ نوادگانش.
 * چرا: کاربر داده را در برگ‌ها ثبت می‌کند، اما مدیر می‌خواهد «کل پژوهشگران»
 * یا «کل داخل ایران» را ببیند. اگر این جمع سمت کلاینت ساخته شود، وب و
 * موبایل ممکن است دو عدد متفاوت نشان دهند؛ پس یک پیاده‌سازی مشترک دارد.
 *
 * برای فیلدهای متنی جمع معنا ندارد، پس فقط فیلدهای عددی جمع می‌شوند.
 * اگر یک گره فیلدی داشته باشد که در نوادگانش نیست، همان مقدار مستقیم
 * استفاده می‌شود (نه صفر).
 */
export function summarizeTree(
  nodes: TemplateNode[],
  entries: EntryLike[],
): { roots: SummaryNode[]; flat: SummaryNode[] } {
  const { withPaths, childrenOf } = indexTemplate(nodes);
  const byId = new Map(withPaths.map((node) => [node.id, node]));

  const ownEntries = new Map<string, EntryLike[]>();
  for (const entry of entries) {
    if (!byId.has(entry.nodeId)) continue;
    const bucket = ownEntries.get(entry.nodeId) ?? [];
    bucket.push(entry);
    ownEntries.set(entry.nodeId, bucket);
  }

  const build = (nodeId: string): SummaryNode => {
    const node = byId.get(nodeId)!;
    const totals: Record<string, number> = {};
    const own = ownEntries.get(nodeId) ?? [];

    for (const field of node.fields) {
      if (field.kind !== "number") continue;
      let sum = 0;
      for (const entry of own) {
        const value = Number(entry.values?.[field.key] ?? 0);
        if (Number.isFinite(value)) sum += value;
      }
      totals[field.key] = sum;
    }

    const children = (childrenOf.get(nodeId) ?? []).map((child) => build(child.id));
    for (const child of children) {
      for (const [key, value] of Object.entries(child.totals)) {
        totals[key] = (totals[key] ?? 0) + value;
      }
    }

    return {
      id: node.id,
      title: node.title,
      path: node.path,
      depth: node.depth,
      isLeaf: node.isLeaf,
      totals,
      entryCount: own.length,
      children,
    };
  };

  const roots = (childrenOf.get(null) ?? []).map((node) => build(node.id));
  const flat: SummaryNode[] = [];
  const collect = (node: SummaryNode) => {
    flat.push(node);
    node.children.forEach(collect);
  };
  roots.forEach(collect);

  return { roots, flat };
}

/** جمع کل یک فیلد عددی در همهٔ برگ‌های درخت — برای «کل» در داشبورد */
export function grandTotal(root: SummaryNode, fieldKey: string): number {
  return root.totals[fieldKey] ?? 0;
}

/**
 * جمع کل یک فیلد در ریشه‌های همنام.
 *
 * چرا جدا: داشبورد کل یک اداره را از چند گزارش می‌سازد و باید بداند کدام
 * فیلد قابل جمع است. فیلدی که در بعضی ریشه‌ها نیست، جمع نمی‌شود تا عدد
 * گمراه‌کننده ساخته نشود.
 */
export function sumAcrossRoots(roots: SummaryNode[], fieldKey: string): { total: number; covered: number } {
  let total = 0;
  let covered = 0;
  for (const root of roots) {
    if (!(fieldKey in root.totals)) continue;
    total += root.totals[fieldKey];
    covered += 1;
  }
  return { total, covered };
}
