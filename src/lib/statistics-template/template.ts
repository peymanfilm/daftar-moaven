// قالب گزارش آماری — مدل و اعتبارسنجی ساختار (مشترک سرور و کلاینت).
// (بخشی از statistics-template — جدایش مسئولیت در بازآرایی P3؛ فقط جابجایی)
// اعتبارسنجی/نرمال‌سازی ورودی و تجمیع نمایش در entry.ts است.

export type StatisticsFieldKind = "number" | "text";

export type TemplateField = {
  /** شناسهٔ پایدار — در اکسل و payload استفاده می‌شود */
  key: string;
  /** عنوان فارسی نمایشی */
  label: string;
  kind: StatisticsFieldKind;
  required: boolean;
  hint: string;
  position: number;
};

export type TemplateNode = {
  id: string;
  parentId: string | null;
  title: string;
  position: number;
  fields: TemplateField[];
};

/** گره آمادهٔ نمایش با آدرس کامل مسیر — همان چیزی که بالای فرم نشان داده می‌شود */
export type NodeWithPath = TemplateNode & {
  /** عنوان‌ها از ریشه تا همین گره */
  path: string[];
  /** شناسه‌ها از ریشه تا همین گره — برای بازگشت با کلیک روی هر بخش مسیر */
  pathIds: string[];
  depth: number;
  isLeaf: boolean;
  childrenCount: number;
};

/**
 * ساخت نقشهٔ فرزندان و اطلاعات مشتق هر گره.
 *
 * یک‌بار محاسبه و سپس برای همهٔ عملیات (نمایش مسیر، برگ بودن، ساخت درخت
 * انتخاب) استفاده می‌شود؛ این کار از پیاده‌سازی‌های تکراری و ناهمگون در
 * کامپوننت‌ها جلوگیری می‌کند.
 */
export function indexTemplate(nodes: TemplateNode[]): {
  byId: Map<string, TemplateNode>;
  childrenOf: Map<string | null, TemplateNode[]>;
  withPaths: NodeWithPath[];
  leaves: NodeWithPath[];
} {
  const byId = new Map<string, TemplateNode>();
  for (const node of nodes) byId.set(node.id, node);

  const childrenOf = new Map<string | null, TemplateNode[]>();
  for (const node of nodes) {
    const key = node.parentId && byId.has(node.parentId) ? node.parentId : null;
    const bucket = childrenOf.get(key) ?? [];
    bucket.push(node);
    childrenOf.set(key, bucket);
  }
  for (const bucket of childrenOf.values()) {
    bucket.sort((a, b) => a.position - b.position || a.title.localeCompare(b.title, "fa"));
  }

  const withPaths: NodeWithPath[] = [];
  const walk = (parentId: string | null, path: string[], pathIds: string[], depth: number) => {
    if (depth > 30) return; // محافظت از حلقهٔ ناخواسته در دادهٔ خراب
    for (const node of childrenOf.get(parentId) ?? []) {
      const childCount = (childrenOf.get(node.id) ?? []).length;
      const entry: NodeWithPath = {
        ...node,
        path: [...path, node.title],
        pathIds: [...pathIds, node.id],
        depth,
        isLeaf: childCount === 0,
        childrenCount: childCount,
      };
      withPaths.push(entry);
      walk(node.id, entry.path, entry.pathIds, depth + 1);
    }
  };
  walk(null, [], [], 0);

  return { byId, childrenOf, withPaths, leaves: withPaths.filter((node) => node.isLeaf) };
}

/** زیرعنوان‌های مستقیم یک گره (یا ریشه‌ها وقتی parentId تهی است) */
export function directChildren(nodes: TemplateNode[], parentId: string | null): TemplateNode[] {
  const ids = new Set(nodes.map((node) => node.id));
  return nodes
    .filter((node) => (node.parentId && ids.has(node.parentId) ? node.parentId : null) === parentId)
    .sort((a, b) => a.position - b.position || a.title.localeCompare(b.title, "fa"));
}

/**
 * آدرس خوانای یک گره — «پژوهشگران / داخل ایران / فعال».
 *
 * عمداً با « / » و نه با شمارهٔ سطح: معنای مسیر برای کاربر مهم است، نه
 * عمق فنی آن.
 */
export function pathLabel(path: string[]): string {
  return path.filter(Boolean).join(" / ");
}

/**
 * آیا گره‌ای با این عنوان در همان سطح وجود دارد؟
 *
 * یکتایی عنوان بین هم‌نیاها لازم است، چون کاربر در مرحلهٔ انتخاب دسته
 * فقط عنوان را می‌بیند. تکرار در سطوح مختلف مجاز است (دو شاخه می‌توانند
 * زیرعنوان هم‌نام داشته باشند) و این همان آزادی مورد نیاز است.
 */
export function hasDuplicateSibling(
  nodes: TemplateNode[],
  parentId: string | null,
  title: string,
  exceptId?: string,
): boolean {
  const clean = title.trim();
  if (!clean) return false;
  return directChildren(nodes, parentId).some(
    (node) => node.id !== exceptId && node.title.trim() === clean,
  );
}

/**
 * شناسهٔ ماشینی پایدار از عنوان فارسی.
 *
 * چرا لازم است: فایل اکسل باید با یک شناسهٔ ثابت به فیلد گره بخورد، نه با
 * عنوان فارسیِ قابل ویرایش. اگر مسئول اداره بعداً «تعداد» را به «تعداد کل»
 * تغییر دهد، فیلدهای قبلی نباید بی‌اعتبار شوند.
 *
 * اگر عنوان فارسی باشد، حروف لاتین ندارد؛ در آن حالت از شمارهٔ ترتیبی
 * استفاده می‌شود تا کلید یکتا و قابل خواندن بماند (`field_1`, `field_2`).
 */
export function fieldKeyFromLabel(label: string, used: Set<string>): string {
  const latin = label
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
  if (latin.length >= 2) {
    let key = latin;
    let counter = 2;
    while (used.has(key)) key = `${latin}_${counter++}`;
    used.add(key);
    return key;
  }
  let counter = used.size + 1;
  while (used.has(`field_${counter}`)) counter += 1;
  const key = `field_${counter}`;
  used.add(key);
  return key;
}

/**
 * اعتبارسنجی ساختار قالب پیش از انتشار.
 *
 * چرا در سرور و نه فقط کلاینت: قالب منتشرشده قرارداد کاربران است؛ ساختار
 * ناقص (گره بدون فیلد، فیلد بدون عنوان، حلقه) باید پیش از انتشار گرفته شود.
 */
export type TemplateIssue = { code: string; message: string; nodeId?: string };

export function validateTemplate(nodes: TemplateNode[]): TemplateIssue[] {
  const issues: TemplateIssue[] = [];
  if (nodes.length === 0) {
    issues.push({ code: "empty", message: "ساختار گزارش خالی است؛ دست‌کم یک عنوان اضافه کنید" });
    return issues;
  }

  const ids = new Set<string>();
  for (const node of nodes) {
    if (ids.has(node.id)) {
      issues.push({ code: "duplicate_id", message: "شناسهٔ تکراری در ساختار", nodeId: node.id });
    }
    ids.add(node.id);
  }

  for (const node of nodes) {
    if (!node.title.trim()) {
      issues.push({ code: "empty_title", message: "عنوان یک گره خالی است", nodeId: node.id });
    }
    if (node.parentId && !ids.has(node.parentId)) {
      issues.push({
        code: "orphan",
        message: `والد «${node.title}» در ساختار نیست`,
        nodeId: node.id,
      });
    }
  }

  // حلقه: هر گره باید در حداکثر n گام به ریشه برسد
  const parentOf = new Map(nodes.map((node) => [node.id, node.parentId]));
  for (const node of nodes) {
    let cursor = parentOf.get(node.id) ?? null;
    let steps = 0;
    const seen = new Set<string>([node.id]);
    while (cursor && steps <= nodes.length) {
      if (seen.has(cursor)) {
        issues.push({
          code: "cycle",
          message: `ساختار «${node.title}» حلقه دارد`,
          nodeId: node.id,
        });
        break;
      }
      seen.add(cursor);
      cursor = parentOf.get(cursor) ?? null;
      steps += 1;
    }
  }

  const { withPaths } = indexTemplate(nodes);
  const leaves = withPaths.filter((node) => node.isLeaf);
  if (leaves.length === 0) {
    issues.push({
      code: "no_leaf",
      message: "هیچ نقطهٔ ورود داده‌ای وجود ندارد؛ به دست‌کم یک عنوان زیرعنوان ندهید تا فرم بگیرد",
    });
  }
  for (const leaf of leaves) {
    if (leaf.fields.length === 0) {
      issues.push({
        code: "leaf_without_field",
        message: `«${pathLabel(leaf.path)}» فیلدی ندارد؛ برای ثبت داده دست‌کم یک فیلد لازم است`,
        nodeId: leaf.id,
      });
    }
    const keys = new Set<string>();
    for (const field of leaf.fields) {
      if (!field.label.trim()) {
        issues.push({
          code: "empty_field_label",
          message: `یک فیلد در «${pathLabel(leaf.path)}» عنوان ندارد`,
          nodeId: leaf.id,
        });
      }
      if (keys.has(field.key)) {
        issues.push({
          code: "duplicate_field_key",
          message: `کلید فیلد تکراری در «${pathLabel(leaf.path)}»`,
          nodeId: leaf.id,
        });
      }
      keys.add(field.key);
    }
  }

  return issues;
}
