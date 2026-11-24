import type { DocType } from "@/lib/types";

export type AssignmentImportColumn =
  | "subject" | "session" | "text" | "action" | "letterNo" | "regDate"
  | "deadlineDate" | "deadlineTime" | "executors" | "cc" | "importance"
  | "steps" | "sender" | "issuer" | "place" | "orderTime";

const commonColumns: AssignmentImportColumn[] = [
  "subject", "action", "regDate", "deadlineDate", "deadlineTime", "executors", "cc", "importance",
];

export const ASSIGNMENT_IMPORT_TEMPLATE_VERSION = 1;

export const ASSIGNMENT_IMPORT_TEMPLATES: Record<DocType, readonly AssignmentImportColumn[]> = {
  council: ["subject", "session", "text", "action", "letterNo", "regDate", "deadlineDate", "deadlineTime", "executors", "cc", "importance", "steps"],
  note: ["subject", "sender", "letterNo", ...commonColumns.filter((column) => column !== "subject")],
  memo: ["subject", "issuer", "letterNo", ...commonColumns.filter((column) => column !== "subject")],
  verbal: ["subject", "place", "orderTime", ...commonColumns.filter((column) => column !== "subject")],
};

export const ASSIGNMENT_IMPORT_REQUIRED_COLUMNS: readonly AssignmentImportColumn[] = [
  "subject", "action", "regDate", "deadlineDate", "executors",
];

/**
 * هدرهای دقیق تمپلیت رسمی «مصوبات شورا» (فایل assignment-council-v1.xlsx) —
 * همان ۹ ستون فایل ارسالی کاربر؛ «شماره مصوبه» و «تاریخ مصوبه» با مترادف‌های
 * تطبیق هدر (parse.ts) خوانده می‌شوند.
 */
export const ASSIGNMENT_IMPORT_COUNCIL_HEADERS: readonly string[] = [
  "موضوع", "عنوان جلسه", "متن مصوبه", "شرح اقدام مورد انتظار", "شماره مصوبه",
  "تاریخ مصوبه", "مهلت اقدام", "مجریان", "رونوشت‌ها",
];

/** خطوط شیت راهنمای همهٔ قالب‌ها — پس از خط مارکر نوشته می‌شوند */
export const ASSIGNMENT_IMPORT_GUIDE_LINES: readonly string[] = [
  "هم‌سو با ثبت جلسه‌محور جدید: عنوان جلسه و تاریخ مصوبه برای همهٔ ردیف‌های یک جلسه یکسان است.",
  "مهلت اقدام فقط تاریخ است — شمسی مثل ۱۴۰۵/۰۹/۰۵ یا نسبی مثل ۳ روز، ۱ هفته، ۱ ماه؛ ساعت مهلت حذف شده.",
  "ساعت مهلت و درجهٔ اهمیت در ثبت جدید وجود ندارند — ستون‌های قدیمی را خالی بگذارید (۱۲:۰۰ و عادی ثبت می‌شود).",
  "متن مصوبه می‌تواند همان شرح اقدام مورد انتظار باشد؛ شرح اقدام الزامی است.",
  "نام مجریان باید با سمت مدیرکل‌ها یا کاربر «دفتر» در سامانه مطابق باشد — جداکننده: کاما.",
];

export function assignmentImportTemplateMarker(type: DocType): string {
  return `karsaz-assignment:${type}:v${ASSIGNMENT_IMPORT_TEMPLATE_VERSION}`;
}

export function validateAssignmentImportTemplate(
  type: DocType,
  marker: string,
  columns: readonly string[],
): string[] {
  const errors: string[] = [];
  if (marker !== assignmentImportTemplateMarker(type)) {
    errors.push("نوع یا نسخهٔ قالب با نوع تکلیف انتخاب‌شده مطابقت ندارد.");
  }
  for (const column of ASSIGNMENT_IMPORT_REQUIRED_COLUMNS) {
    if (!columns.includes(column)) errors.push(`ستون الزامی ${column} وجود ندارد.`);
  }
  if (columns.some((column) => !ASSIGNMENT_IMPORT_TEMPLATES[type].includes(column as AssignmentImportColumn))) {
    errors.push("فایل دارای ستون نامرتبط با نوع تکلیف است.");
  }
  if (new Set(columns).size !== columns.length) errors.push("ستون تکراری در قالب وجود دارد.");
  return errors;
}
