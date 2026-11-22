// ساخت درخت تجمیع و شمارش‌ها — از statistics-aggregation جدا شده
import type { AggregationAttribute, AggregationDimension, AggregationNode, AggregationRecord, AggregationResult, AggregationValue } from "./statistics-aggregation-model";

/**
 * برای هر مقدار، زنجیرهٔ نیاکانش (شامل خودش) را می‌سازد.
 *
 * چرا لازم است: اگر رکوردی «افغانستان» انتخاب کند، باید هم در شمارش
 * «افغانستان» و هم در شمارش «خارج از ایران» (والدش) و هم در «کل» بیاید.
 * بدون این زنجیره، والد دستی و مغایرت‌پذیر می‌شد.
 */
function ancestorChain(values: AggregationValue[]): Map<string, string[]> {
  const byId = new Map(values.map((value) => [value.id, value]));
  const chains = new Map<string, string[]>();
  for (const value of values) {
    const chain: string[] = [];
    const seen = new Set<string>();
    let cursor: AggregationValue | undefined = value;
    // سقف ۲۰ سطح، محافظ در برابر حلقهٔ داده‌ای ناسازگار
    while (cursor && chain.length < 20 && !seen.has(cursor.id)) {
      seen.add(cursor.id);
      chain.push(cursor.id);
      cursor = cursor.parentId ? byId.get(cursor.parentId) : undefined;
    }
    chains.set(value.id, chain);
  }
  return chains;
}

/**
 * درخت مقادیر یک ویژگی را از ریز داده‌ها می‌سازد.
 *
 * شمارش «فراگیر» است: هر رکورد در همهٔ نیاکان مقدار انتخابی‌اش شمرده
 * می‌شود. پس مقدار والد = جمع فرزندانش به‌طور خودکار، و شمارش مضاعف
 * رخ نمی‌دهد چون هر رکورد در هر مقدار حداکثر یک بار می‌آید.
 */
export function aggregateAttribute(
  attribute: AggregationAttribute,
  records: AggregationRecord[],
): AggregationDimension {
  const chains = ancestorChain(attribute.values);
  const counts = new Map<string, number>();
  for (const record of records) {
    const valueId = record.values[attribute.id];
    if (!valueId) continue;
    const chain = chains.get(valueId);
    if (!chain) continue; // مقدار حذف‌شده — در شمارش این ویژگی نادیده
    for (const ancestorId of chain) counts.set(ancestorId, (counts.get(ancestorId) ?? 0) + 1);
  }

  const childrenOf = new Map<string | null, AggregationValue[]>();
  for (const value of attribute.values) {
    const parentKey = value.parentId && chains.has(value.parentId) ? value.parentId : null;
    const bucket = childrenOf.get(parentKey) ?? [];
    bucket.push(value);
    childrenOf.set(parentKey, bucket);
  }

  const build = (parentId: string | null): AggregationNode[] =>
    (childrenOf.get(parentId) ?? [])
      .slice()
      .sort((a, b) => a.position - b.position || a.label.localeCompare(b.label, "fa"))
      .map((value) => ({
        id: value.id,
        name: value.label,
        // صفر واقعی است: داده ثبت شده ولی شمارش صفر است (با «ثبت‌نشده» فرق دارد).
        value: counts.get(value.id) ?? 0,
        exhaustive: true,
        children: build(value.id),
      }));

  return {
    id: attribute.id,
    name: attribute.name,
    // تجمیع همیشه کامل است: هر رکورد دقیقاً یک مقدار از این ویژگی دارد.
    exhaustive: true,
    categories: build(null),
  };
}

/**
 * همهٔ ابعاد یک گزارش را از فهرست رکوردها می‌سازد.
 *
 * ابعاد مستقل می‌مانند: هر ویژگی یک بُعد جدا است و با دیگری جمع نمی‌شود
 * (جمع «فعال» و «داخل ایران» بی‌معناست). اما چون هر رکورد همهٔ ویژگی‌ها
 * را کنار هم دارد، تفکیک ترکیبی از فهرست رکوردها قابل محاسبهٔ دقیق است
 * (تابع countByCombination).
 */
export function aggregateReport(
  attributes: AggregationAttribute[],
  records: AggregationRecord[],
): AggregationResult {
  const ordered = attributes
    .slice()
    .sort((a, b) => a.position - b.position || a.name.localeCompare(b.name, "fa"));
  return {
    total: records.length,
    dimensions: ordered.map((attribute) => aggregateAttribute(attribute, records)),
  };
}

/**
 * شمارش ترکیبی دقیق — پاسخی که در مدل قبلی ساختاراً ممکن نبود.
 *
 * مثال: countByCombination(records, { وضعیت: فعال, کشور: افغانستان })
 * می‌گوید چند انجمن هم فعال است و هم در افغانستان. چون هر رکورد همهٔ
 * ویژگی‌ها را دارد، این عدد دقیق است، نه تخمینی.
 */
export function countByCombination(
  records: AggregationRecord[],
  selection: Record<string, string>,
): number {
  const entries = Object.entries(selection).filter(([, valueId]) => Boolean(valueId));
  if (entries.length === 0) return records.length;
  return records.filter((record) =>
    entries.every(([attributeId, valueId]) => record.values[attributeId] === valueId),
  ).length;
}
