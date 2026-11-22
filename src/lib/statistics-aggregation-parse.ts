// ورود گروهی مقادیر — تجزیهٔ متن تورفته و تبدیل معکوس — از statistics-aggregation جدا شده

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
