// تجمیع خودکار آمار از ریز داده‌ها (پایین به بالا)
//
// چرا این ماژول: در مدل قبلی کاربر «کل = ۳۰» و سپس دستی «فعال = ۲۵» را
// وارد می‌کرد و سامانه فقط بررسی می‌کرد که جمع‌ها بخوانند. نتیجه دو محدودیت
// ساختاری بود:
//
//   ۱. اگر جمع نمی‌خواند، داده رد می‌شد و کاربر باید دنبال خطا می‌گشت.
//   ۲. تفکیک ترکیبی ممکن نبود؛ چون «وضعیت» و «محل استقرار» دو بُعد جدا
//      ذخیره می‌شدند، پاسخ «چند انجمن فعال در افغانستان داریم؟» گم می‌شد.
//
// اکنون کاربر هر رکورد را با ویژگی‌هایش ثبت می‌کند و این ماژول همهٔ
// تجمیع‌ها را از همان یک منبع می‌سازد. نتیجه:
//
//   • مغایرت مجموع ساختاراً غیرممکن است (چون عددی دستی وارد نمی‌شود).
//   • تفکیک ترکیبی دقیق است (چون ویژگی‌ها روی هر رکورد کنار هم هستند).
//   • مقدار والد خودکار از فرزندان ساخته می‌شود، نه دستی.
//
// خروجی، همان ساختار Dimension/Category مدل قبلی است؛ بنابراین داشبورد،
// تاریخچه و مقایسهٔ موجود بدون تغییر کار می‌کنند.

/** یک مقدار مجاز ویژگی، با امکان سلسله‌مراتب */
export interface AggregationValue {
  id: string;
  label: string;
  parentId: string | null;
  position: number;
}

/** تعریف یک ویژگی و مقادیر مجازش */
export interface AggregationAttribute {
  id: string;
  name: string;
  position: number;
  values: AggregationValue[];
}

/** یک رکورد ریز؛ values نگاشت attributeId → valueId */
export interface AggregationRecord {
  id: string;
  label: string;
  position: number;
  values: Record<string, string | null | undefined>;
}

/** گره درخت تجمیع — سازگار با validateStatistics و compareStatistics */
export interface AggregationNode {
  id: string;
  name: string;
  value: number | null;
  exhaustive: boolean;
  children: AggregationNode[];
}

/** بُعد تجمیع‌شده — سازگار با StatisticsDimension */
export interface AggregationDimension {
  id: string;
  name: string;
  exhaustive: boolean;
  categories: AggregationNode[];
}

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

/** حاصل تجمیع کامل یک گزارش */
export interface AggregationResult {
  total: number;
  dimensions: AggregationDimension[];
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

/** یک مقدار در حالت ورود گروهی */
export interface ParsedValue {
  label: string;
  parentLabel: string | null;
}

export interface ParseResult {
  values: ParsedValue[];
  duplicates: string[];
}

/**
 * تجزیهٔ ورود گروهی مقادیر مجاز یک ویژگی.
 *
 * چرا این تابع: در ویرایشگر قبلی هر مقدار یک ردیف با منوی «زیرمجموعهٔ» بود؛
 * برای ۱۰ کشور کاربر باید ۱۰ بار «خارج از ایران» را انتخاب می‌کرد. اینجا
 * کاربر ساختار را یک‌جا می‌نویسد و تورفتگی، سلسله‌مراتب را می‌سازد:
 *
 *   داخل ایران
 *   خارج از ایران
 *     افغانستان
 *     عراق
 *
 * و برای صرفه‌جویی بیشتر، فرم یک‌خطی هم پشتیبانی می‌شود:
 *
 *   خارج از ایران: افغانستان، عراق، پاکستان
 *
 * قواعد: هر خط یک مقدار است؛ دو فاصله یا یک tab در ابتدای خط یعنی یک سطح
 * پایین‌تر از نزدیک‌ترین والد بالاتر. خطوط خالی و خطوط شروع‌شده با # نادیده
 * گرفته می‌شوند. مقدار تکراری حذف و در فهرست `duplicates` گزارش می‌شود تا
 * رابط کاربری به کاربر بگوید، نه اینکه بی‌صدا داده را تغییر دهد.
 */
export function parseIndentedValues(text: string): ParseResult {
  const values: ParsedValue[] = [];
  const duplicates: string[] = [];
  const seen = new Set<string>();
  const emitted: { depth: number; label: string }[] = [];

  const parentAt = (depth: number): string | null => {
    for (let index = emitted.length - 1; index >= 0; index -= 1) {
      if (emitted[index].depth < depth) return emitted[index].label;
    }
    return null;
  };

  const emit = (label: string, parentLabel: string | null, depth: number) => {
    const clean = label.trim().replace(/\s+/g, " ");
    if (!clean) return;
    if (seen.has(clean)) {
      if (!duplicates.includes(clean)) duplicates.push(clean);
      return;
    }
    seen.add(clean);
    values.push({ label: clean, parentLabel });
    emitted.push({ depth, label: clean });
  };

  for (const rawLine of text.split(/\r?\n/)) {
    const expanded = rawLine.replace(/\t/g, "  ");
    const trimmed = expanded.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const indent = expanded.length - expanded.trimStart().length;
    const depth = Math.floor(indent / 2);
    // فرم یک‌خطی: «خارج از ایران: افغانستان، عراق، پاکستان»
    const separatorIndex = trimmed.search(/[:：]/);
    if (separatorIndex > 0) {
      const head = trimmed.slice(0, separatorIndex).trim();
      const tail = trimmed.slice(separatorIndex + 1).trim();
      emit(head, parentAt(depth), depth);
      if (tail) {
        const headIndex = emitted.findIndex((item) => item.label === head);
        const headDepth = headIndex >= 0 ? emitted[headIndex].depth : depth;
        for (const child of tail.split(/[،,]/)) emit(child, head, headDepth + 1);
      }
      continue;
    }
    emit(trimmed, parentAt(depth), depth);
  }

  // والد ناموجود به سطح اول برمی‌گردد تا هیچ مقداری گم نشود.
  const labels = new Set(values.map((value) => value.label));
  for (const value of values) {
    if (value.parentLabel && !labels.has(value.parentLabel)) value.parentLabel = null;
  }
  return { values, duplicates };
}

/**
 * تبدیل ساختار موجود به متن تورفته — برای پر کردن ویرایشگر.
 *
 * چرا لازم است: کاربر باید ساختار فعلی را ببیند و فقط چیزی را که لازم است
 * تغییر دهد، نه اینکه از صفر تایپ کند.
 */
export function formatIndentedValues(values: ParsedValue[]): string {
  const childrenOf = new Map<string | null, ParsedValue[]>();
  for (const value of values) {
    const bucket = childrenOf.get(value.parentLabel) ?? [];
    bucket.push(value);
    childrenOf.set(value.parentLabel, bucket);
  }
  const lines: string[] = [];
  const walk = (parent: string | null, depth: number) => {
    if (depth > 20) return;
    for (const value of childrenOf.get(parent) ?? []) {
      lines.push(`${"  ".repeat(depth)}${value.label}`);
      walk(value.label, depth + 1);
    }
  };
  walk(null, 0);
  return lines.join("\n");
}

/**
 * الگوی آمادهٔ «انجمن علمی» — نقطهٔ شروع سریع برای مدیرکل.
 *
 * هدف: کاربر بدون درگیر شدن با تعریف ساختار، همان مثال رایج را یک‌کلیک
 * بسازد. سایر موضوعات آزادند و به انجمن/کشور محدود نمی‌شوند.
 */
export const SCIENTIFIC_ASSOCIATION_PRESET = {
  title: "انجمن‌های علمی",
  unitLabel: "انجمن",
  attributes: [
    {
      name: "وضعیت فعالیت",
      values: [
        { label: "فعال", children: [] as string[] },
        { label: "غیرفعال", children: [] as string[] },
      ],
    },
    {
      name: "محل استقرار",
      values: [
        { label: "داخل ایران", children: [] as string[] },
        { label: "خارج از ایران", children: ["افغانستان", "عراق", "پاکستان"] },
      ],
    },
  ],
};

