// اعتبارسنجی رکوردها — از statistics-aggregation جدا شده
import type { AggregationAttribute } from "./statistics-aggregation-model";

/**
 * اعتبارسنجی یک رکورد پیش از ثبت.
 *
 * قواعد: هر ویژگی تعریف‌شده باید دقیقاً یک مقدار معتبر داشته باشد. مقدار
 * ناموجود، مقدار متعلق به ویژگی دیگر، یا ویژگی ناشناخته رد می‌شود. این
 * اعتبارسنجی در سرور اجرا می‌شود؛ بررسی سمت کاربر فقط مکمل است.
 */
export function validateRecords(
  attributes: AggregationAttribute[],
  records: { label: string; values: Record<string, unknown> }[],
): { path: string; message: string }[] {
  const issues: { path: string; message: string }[] = [];
  const known = new Map(
    attributes.map((attribute) => [attribute.id, new Set(attribute.values.map((value) => value.id))]),
  );
  for (const [index, record] of records.entries()) {
    if (record.label.length > 200) {
      issues.push({ path: `records.${index}.label`, message: "برچسب رکورد بیش از حد بلند است." });
    }
    for (const [attributeId, allowed] of known) {
      const valueId = record.values[attributeId];
      if (valueId === undefined || valueId === null || valueId === "") {
        issues.push({
          path: `records.${index}.values.${attributeId}`,
          message: "برای هر ویژگی باید یک مقدار انتخاب شود.",
        });
        continue;
      }
      if (typeof valueId !== "string" || !allowed.has(valueId)) {
        issues.push({
          path: `records.${index}.values.${attributeId}`,
          message: "مقدار انتخاب‌شده برای این ویژگی معتبر نیست.",
        });
      }
    }
    for (const attributeId of Object.keys(record.values)) {
      if (!known.has(attributeId)) {
        issues.push({ path: `records.${index}.values.${attributeId}`, message: "ویژگی ناشناخته است." });
      }
    }
  }
  return issues;
}
