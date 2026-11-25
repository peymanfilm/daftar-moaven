// ورود ابلاغیه‌ها از اکسل — گروه‌بندی اداره‌کل‌محور و ساخت ورودی ثبت گروهی.
// مبنای دسته‌بندی «اداره کل» است (برخلاف مصوبات که مبنای آن‌ها عنوان جلسه بود):
// همهٔ ردیف‌های با «اداره کل + موضوع ابلاغیه» یکسان، یک ابلاغیه می‌سازند و
// هر ردیف متنِ یک بند آن ابلاغیه است. منطق یکسان کلاینت (پیش‌نمایش) و سرور
// (اعتبارسنجی نهایی در /api/assignments/import/batch).

import { dateToKey, fmtJDate } from "@/lib/jalali";
import {
  normalizeFa,
  parseDeadline,
  parseJalaliDate,
  type ImportRow,
  type ServerUserLike,
} from "./parse";

// ---------------- گروه ابلاغیه ----------------

export interface DirectiveGroup {
  /** شاخص صفر-مبنای ردیف‌های عضو گروه (نسبت به آرایهٔ ردیف‌های داده، بدون هدر) */
  rowIndexes: number[];
  /** عنوان اداره کل — همان متن ستون اداره کل */
  directorTitle: string;
  /** شناسه کاربر مدیرکل — در صورت تطابق با مدیرکل فعال */
  directorId?: string;
  title: string;
  publishDateKey: string;
  expectedAction: string;
  deadlineDateKey: string;
  clauses: { text: string; rowIndex: number }[];
  /** خطاهای گروه — برای پیش‌نمایش کلاینت و رد خطا در سرور */
  errors: string[];
}

const norm = (s: string): string =>
  normalizeFa(s).replace(/[\s_]+/g, "").replace(/[«»"']/g, "");

/** تطابق اداره کل — فقط مدیرکل‌های فعال (کاربر دفتر به‌عنوان اداره کل پذیرفته نیست) */
function resolveDirector(raw: string, users: ServerUserLike[]): { id?: string; missing: boolean } {
  const name = normalizeFa(raw);
  if (!name) return { missing: true };
  const hit = users.find(
    (u) => u.userRole === "director" && !u.deleted && (norm(u.roleTitle) === norm(name) || norm(u.name) === norm(name)),
  );
  return hit ? { id: hit.id, missing: false } : { missing: true };
}

/**
 * ردیف‌های قالب ابلاغیه → گروه‌های ابلاغیه (هر گروه = یک ابلاغیهٔ یک اداره کل).
 * ترتیب گروه‌ها = ترتیب نخستین ردیف هر گروه در فایل؛ بندها به ترتیب ردیف‌ها.
 */
export function buildDirectiveGroups(rows: ImportRow[], users: ServerUserLike[]): DirectiveGroup[] {
  const todayKey = dateToKey(new Date());
  const groups = new Map<string, DirectiveGroup>();

  rows.forEach((row, index) => {
    const val = (k: keyof ImportRow) => normalizeFa(row[k] ?? "");

    const directorRaw = val("director");
    const subject = val("subject");
    const groupKey = `${norm(directorRaw)}\u0000${norm(subject)}`;

    let group = groups.get(groupKey);
    if (!group) {
      group = {
        rowIndexes: [],
        directorTitle: directorRaw || subject,
        title: subject,
        publishDateKey: "",
        expectedAction: "",
        deadlineDateKey: "",
        clauses: [],
        errors: [],
      };
      groups.set(groupKey, group);
    }
    group.rowIndexes.push(index);

    // متن بند — الزام هر ردیف
    const clauseText = val("clause");
    if (clauseText.length < 2) {
      group.errors.push(`ردیف ${index + 2}: متن بند وارد نشده است`);
    } else {
      group.clauses.push({ text: clauseText, rowIndex: index });
    }

    // فیلدهای سطح ابلاغیه — از نخستین مقدار غیرخالی گروه
    if (!group.expectedAction && val("action")) group.expectedAction = val("action");
    if (!group.publishDateKey && row.regDate) {
      const key = parseJalaliDate(row.regDate);
      if (key && key !== "empty") group.publishDateKey = key;
    }
    if (!group.deadlineDateKey && row.deadlineDate) {
      const base = group.publishDateKey || todayKey;
      const key = parseDeadline(row.deadlineDate, base);
      if (key && key !== "empty") group.deadlineDateKey = key;
    }
  });

  const out: DirectiveGroup[] = [];
  for (const group of groups.values()) {
    // اعتبارسنجی سطح گروه — یک‌بار برای هر ابلاغیه
    const director = resolveDirector(group.directorTitle, users);
    if (!normalizeFa(group.directorTitle)) group.errors.push("اداره کل وارد نشده است");
    else if (director.missing || !director.id)
      group.errors.push(
        `اداره کل «${group.directorTitle}» در فهرست مدیرکل‌های سامانه یافت نشد — سمت را دقیقاً مطابق سامانه بنویسید`,
      );
    else group.directorId = director.id;

    if (group.title.length < 2) group.errors.push("موضوع ابلاغیه وارد نشده است");
    if (!group.expectedAction || group.expectedAction.length < 2)
      group.errors.push("شرح اقدام مورد انتظار وارد نشده است");
    if (!group.publishDateKey) group.errors.push("تاریخ ابلاغ وارد نشده است (نمونه: ۱۴۰۵/۰۹/۰۵)");
    if (!group.deadlineDateKey)
      group.errors.push("مهلت اقدام وارد نشده است (تاریخ شمسی یا نسبی مثل «۱ هفته»)");
    if (group.clauses.length === 0 && !group.errors.some((e) => e.includes("متن بند"))) {
      group.errors.push("حداقل یک بند با متن کامل لازم است");
    }
    if (group.expectedAction.length > 4000) group.errors.push("شرح اقدام مورد انتظار حداکثر ۴۰۰۰ نویسه است");
    if (group.title.length > 400) group.errors.push("موضوع ابلاغیه حداکثر ۴۰۰ نویسه است");
    if (group.clauses.length > 50) group.errors.push("حداکثر ۵۰ بند در هر ابلاغیه مجاز است");
    out.push(group);
  }
  return out;
}

/** برچسب یک‌خطی گروه برای پیش‌نمایش */
export function directiveGroupLabel(group: DirectiveGroup): string {
  const date = group.publishDateKey ? fmtJDate(group.publishDateKey) : "بدون تاریخ";
  return `${group.directorTitle || "اداره کل نامشخص"} — ${group.title || "بدون موضوع"} (${date})`;
}
