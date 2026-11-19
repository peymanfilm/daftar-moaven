// ============================================================================
// اکسل قالب گزارش آماری — تعریف مشترک فرم دستی و فایل
//
// چرا یک فایل جدا و نه منطق پراکنده در کامپوننت: الزام پروژه این است که
// «فرم دستی و فایل اکسل از یک تعریف مشترک از فیلدها ساخته شوند». اگر
// ستون‌های اکسل در یک کامپوننت و اعتبارسنجی در جای دیگر تعریف شود، دو
// قاعدهٔ متفاوت پدید می‌آید. اینجا همان TemplateField منبع حقیقت است.
//
// ساختار فایل:
//   سطر ۱ — سرستون‌های فیلدهای تعریف‌شده در گره نهایی
//   سطر ۲ — نشانگر ماشینی: karsaz-stat:{templateId}:v{version}:{nodeId}:{period}
//   سطر ۳ — راهنما (هنگام خواندن نادیده گرفته می‌شود)
//   سطر ۴+ — دادهٔ هر رکورد
//
// چرا شناسهٔ گره در فایل: تا فایل دستهٔ «داخل ایران / فعال» در فرم دستهٔ
// «داخل ایران / غیرفعال» ثبت نشود. سرور این نشانگر را با گره هدف تطبیق
// می‌دهد و در صورت ناسازگاری با خطای روشن رد می‌کند.
// ============================================================================

import { toEnDigits } from "./digits";
import { validateEntryValues, type TemplateField } from "./statistics-template";

/** پیشوند ثابت نشانگر — اگر تغییر کند، فایل‌های قدیمی باید صریحاً رد شوند */
export const STATS_SHEET_MARKER_PREFIX = "karsaz-stat";

export function statsSheetMarker(templateId: string, version: number, nodeId: string, period: string): string {
  return `${STATS_SHEET_MARKER_PREFIX}:${templateId}:v${version}:${nodeId}:${period}`;
}

export type ParsedMarker = { templateId: string; version: number; nodeId: string; period: string };

/**
 * خواندن نشانگر فایل.
 *
 * چرا با اعتبارسنجی سخت: فایل ممکن است از قالب دیگری یا نسخهٔ قدیمی باشد.
 * برگرداندن null به فراخوان اجازه می‌دهد خطای دقیق و فارسی بسازد، نه
 * استثنای مبهم.
 */
export function parseStatsSheetMarker(value: unknown): ParsedMarker | null {
  if (typeof value !== "string") return null;
  const text = value.trim();
  if (!text.startsWith(`${STATS_SHEET_MARKER_PREFIX}:`)) return null;
  const parts = text.split(":");
  if (parts.length !== 5) return null;
  const [, templateId, versionPart, nodeId, period] = parts;
  if (!templateId || !nodeId || !/^\d{4}-\d{2}$/.test(period)) return null;
  const version = Number(versionPart.replace(/^v/, ""));
  if (!Number.isInteger(version) || version < 0) return null;
  return { templateId, version, nodeId, period };
}

/** ستون‌های اکسل برای یک گره — همان فیلدهای فرم دستی به‌علاوهٔ برچسب */
export function statsColumns(fields: TemplateField[]): { key: string; label: string; kind: string }[] {
  const ordered = [...fields].sort((a, b) => a.position - b.position);
  return ordered.map((field) => ({ key: field.key, label: field.label, kind: field.kind }));
}

/** سطرهای راهنما که در شیت «راهنما» نوشته می‌شود */
export function statsGuideLines(fields: TemplateField[], path: string, periodLabel: string): string[] {
  const ordered = [...fields].sort((a, b) => a.position - b.position);
  const required = ordered.filter((field) => field.required).map((field) => field.label);
  const lines = [
    `این فایل مخصوص عنوان «${path}» و دورهٔ «${periodLabel}» است.`,
    "سطر عنوان ستون‌ها و نشانگر فایل را تغییر ندهید؛ از ردیف سوم، هر سطر یک رکورد است.",
  ];
  if (required.length) lines.push(`ستون‌های الزامی: ${required.join("، ")}.`);
  const numbers = ordered.filter((field) => field.kind === "number").map((field) => field.label);
  if (numbers.length) {
    lines.push(`ستون‌های عددی باید عدد صحیح نامنفی باشند: ${numbers.join("، ")}.`);
  }
  lines.push("فایل قالب عنوان دیگری را اینجا بارگذاری نکنید؛ سامانه آن را رد می‌کند.");
  return lines;
}

export type ParsedRow = {
  /** شمارهٔ سطر واقعی در فایل — برای پیام خطای دقیق */
  rowNumber: number;
  label: string;
  values: Record<string, string>;
};

export type ExcelIssue = { rowNumber: number; column: string; message: string };

/**
 * خواندن ماتریس سلول‌ها به ردیف‌های نام‌دار.
 *
 * چرا ماتریس خام و نه sheet_to_json با هدر: می‌خواهیم ستون‌های جاافتاده را
 * تشخیص دهیم و شمارهٔ سطر واقعی فایل را در خطا گزارش کنیم. sheet_to_json
 * شمارهٔ سطر را پنهان می‌کند.
 */
export function readStatsRows(
  matrix: unknown[][],
  fields: TemplateField[],
  expected: { templateId: string; version: number; nodeId: string; period: string },
): { marker: ParsedMarker | null; rows: ParsedRow[]; issues: ExcelIssue[] } {
  const issues: ExcelIssue[] = [];
  const marker = parseStatsSheetMarker(matrix[1]?.[0]);

  if (!marker) {
    issues.push({
      rowNumber: 2,
      column: "نشانگر فایل",
      message:
        "این فایل قالب گزارش‌های این سامانه نیست یا نسخهٔ آن قدیمی است؛ قالب را دوباره دانلود کنید",
    });
  }
  if (marker) {
    if (marker.templateId !== expected.templateId) {
      issues.push({ rowNumber: 2, column: "نشانگر فایل", message: "این فایل مخصوص گزارش دیگری است؛ فایل نمونهٔ همین عنوان را دانلود کنید" });
    }
    if (marker.nodeId !== expected.nodeId) {
      issues.push({ rowNumber: 2, column: "نشانگر فایل", message: "این فایل مخصوص دستهٔ دیگری است؛ فایل نمونهٔ همین عنوان را دانلود کنید" });
    }
    if (marker.version !== expected.version) {
      issues.push({ rowNumber: 2, column: "نسخهٔ قالب", message: "نسخهٔ قالب این فایل قدیمی است؛ فایل نمونه را دوباره دانلود کنید" });
    }
    if (marker.period !== expected.period) {
      issues.push({ rowNumber: 2, column: "دوره", message: "این فایل برای دورهٔ دیگری است؛ فایل نمونهٔ دورهٔ انتخاب‌شده را دانلود کنید" });
    }
  }

  const columns = statsColumns(fields);
  const header = (matrix[0] ?? []).map((cell) => String(cell ?? "").trim());
  const indexOf = new Map<string, number>();
  const firstIndex = new Map<string, number>();
  header.forEach((label, index) => {
    if (!label) return;
    if (firstIndex.has(label)) {
      issues.push({ rowNumber: 1, column: label, message: "سرستون تکراری است؛ فقط یک ستون با این عنوان نگه دارید" });
      return;
    }
    firstIndex.set(label, index);
    indexOf.set(label, index);
  });

  const expectedHeaders = new Set(columns.map((column) => column.label));
  const unknown = [...new Set(header.filter((label) => label && !expectedHeaders.has(label)))];
  if (unknown.length) {
    issues.push({ rowNumber: 1, column: "سرستون‌ها", message: `ستون‌های تعریف‌نشده وجود دارد: ${unknown.join("، ")}` });
  }

  const missing = columns
    .filter((column) => !indexOf.has(column.label))
    .map((column) => column.label);
  if (missing.length) {
    issues.push({
      rowNumber: 1,
      column: "سرستون‌ها",
      message: `ستون‌های لازم پیدا نشد: ${missing.join("، ")}`,
    });
  }

  const rows: ParsedRow[] = [];
  for (let index = 2; index < matrix.length; index += 1) {
    const line = matrix[index] ?? [];
    const rowNumber = index + 1;
    if (line.every((cell) => String(cell ?? "").trim() === "")) continue;

    const values: Record<string, string> = {};
    for (const column of columns) {
      const columnIndex = indexOf.get(column.label);
      values[column.key] = columnIndex === undefined ? "" : String(line[columnIndex] ?? "").trim();
    }
    rows.push({ rowNumber, label: "", values });
  }

  if (rows.length === 0) {
    issues.push({ rowNumber: 0, column: "داده", message: "هیچ ردیف داده‌ای در فایل نیست" });
  }

  return { marker, rows, issues };
}

/**
 * اعتبارسنجی همهٔ ردیف‌ها با همان قاعدهٔ فرم دستی.
 *
 * پیام خطا شامل شمارهٔ سطر و نام ستون فارسی است — مطابق الزام پروژه:
 * «ردیف ۴، ستون تعداد: مقدار باید عدد صحیح باشد».
 */
export function validateStatsRows(fields: TemplateField[], rows: ParsedRow[]): ExcelIssue[] {
  const issues: ExcelIssue[] = [];
  const labelOf = new Map(fields.map((field) => [field.key, field.label]));

  for (const row of rows) {
    const normalized: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(row.values)) {
      normalized[key] = value === "" ? undefined : toEnDigits(value);
    }
    for (const issue of validateEntryValues(fields, normalized)) {
      issues.push({
        rowNumber: row.rowNumber,
        column: labelOf.get(issue.field) ?? issue.field,
        message: issue.message,
      });
    }
  }

  return issues;
}

/** فهرست شماره سطرهای تکراری بر اساس برچسب (وقتی برچسب داده شده است) */
export function duplicateLabels(rows: ParsedRow[]): Map<string, number[]> {
  const seen = new Map<string, number[]>();
  for (const row of rows) {
    const label = row.label.trim();
    if (!label) continue;
    const bucket = seen.get(label) ?? [];
    bucket.push(row.rowNumber);
    seen.set(label, bucket);
  }
  return new Map([...seen].filter(([, lines]) => lines.length > 1));
}
