// ورود ابلاغیه‌ها از اکسل — گروه‌بندی اداره‌کل‌محور و ساخت ورودی ثبت گروهی.
// مبنای دسته‌بندی «اداره کل» است (برخلاف مصوبات که مبنای آن‌ها عنوان جلسه بود):
// ردیف‌های با «اداره کل + تاریخ ابلاغ» یکسان یک ابلاغیه می‌سازند؛ هر ردیف یک بند
// کامل است (موضوع ابلاغیه، شرح اقدام مورد انتظار، مهلت اقدام) و به‌صورت یک تکلیف
// مستقل با شناسهٔ جدا ثبت می‌شود. منطق یکسان کلاینت (پیش‌نمایش) و سرور
// (اعتبارسنجی نهایی در /api/assignments/import/batch).

import { fmtJDate } from "@/lib/jalali";
import {
  normalizeFa,
  parseDeadline,
  parseJalaliDate,
  type ImportRow,
  type ServerUserLike,
} from "./parse";

// ---------------- گروه ابلاغیه ----------------

/** یک بند ابلاغیه از یک ردیف قالب — هر بند یک تکلیف مستقل می‌شود */
export interface DirectiveClauseRow {
  /** شاخص صفر-مبنای ردیف در آرایهٔ ردیف‌های داده (بدون هدر) */
  rowIndex: number;
  /** موضوع ابلاغیه */
  subject: string;
  /** شرح اقدام مورد انتظار */
  expectedAction: string;
  /** مهلت اقدام — dateKey شمسی */
  deadlineDateKey: string;
}

export interface DirectiveGroup {
  /** شاخص‌های صفر-مبنای ردیف‌های عضو گروه (نسبت به آرایهٔ ردیف‌های داده، بدون هدر) */
  rowIndexes: number[];
  /** عنوان اداره کل / دفتر — همان متن ستون اداره کل */
  ownerTitle: string;
  /** شناسه کاربر مدیرکل یا دفتر — در صورت تطابق با کاربران فعال */
  ownerId?: string;
  /** تاریخ ابلاغ — برای همهٔ بندهای گروه یکسان */
  publishDateKey: string;
  clauses: DirectiveClauseRow[];
  /** خطاهای گروه — برای پیش‌نمایش کلاینت و رد خطا در سرور */
  errors: string[];
}

const norm = (s: string): string =>
  normalizeFa(s).replace(/[\s_]+/g, "").replace(/[«»"']/g, "");

/** تطابق مالک ابلاغیه — مدیرکل فعال یا دفتر (مسئول دفتر معاونت) */
function resolveOwner(raw: string, users: ServerUserLike[]): { id?: string; missing: boolean } {
  const name = normalizeFa(raw);
  if (!name) return { missing: true };
  const hit = users.find(
    (u) =>
      (u.userRole === "director" || u.userRole === "secretary") &&
      !u.deleted &&
      (norm(u.roleTitle) === norm(name) || norm(u.name) === norm(name) || (u.userRole === "secretary" && norm(name) === norm("دفتر"))),
  );
  return hit ? { id: hit.id, missing: false } : { missing: true };
}

/**
 * ردیف‌های قالب ابلاغیه → گروه‌های ابلاغیه (هر گروه = یک ابلاغیه با چند بند).
 * کلید گروه = «اداره کل + تاریخ ابلاغ»؛ ترتیب گروه‌ها = ترتیب نخستین ردیف هر گروه.
 */
export function buildDirectiveGroups(rows: ImportRow[], users: ServerUserLike[]): DirectiveGroup[] {
  const groups = new Map<string, DirectiveGroup>();

  rows.forEach((row, index) => {
    const val = (k: keyof ImportRow) => normalizeFa(row[k] ?? "");

    const ownerRaw = val("director");
    const publishKey = row.regDate ? parseJalaliDate(row.regDate) : null;
    const publishDateKey = publishKey && publishKey !== "empty" ? publishKey : "";
    const groupKey = `${norm(ownerRaw)}\u0000${publishDateKey}`;

    let group = groups.get(groupKey);
    if (!group) {
      group = {
        rowIndexes: [],
        ownerTitle: ownerRaw || "اداره کل نامشخص",
        publishDateKey,
        clauses: [],
        errors: [],
      };
      groups.set(groupKey, group);
    }
    group.rowIndexes.push(index);

    // سه فیلد الزامی بند
    const subject = val("subject");
    const expectedAction = val("action");
    const deadlineRaw = val("deadlineDate");
    const deadlineKey =
      deadlineRaw && publishDateKey ? parseDeadline(deadlineRaw, publishDateKey) : null;
    group.clauses.push({
      rowIndex: index,
      subject,
      expectedAction,
      deadlineDateKey: deadlineKey && deadlineKey !== "empty" ? deadlineKey : "",
    });

    // خطاهای سطح ردیف (هر ردیف یک بند کامل است)
    if (subject.length < 2) group.errors.push(`ردیف ${index + 2}: موضوع ابلاغیه وارد نشده است`);
    if (expectedAction.length < 2) group.errors.push(`ردیف ${index + 2}: شرح اقدام مورد انتظار وارد نشده است`);
    if (!deadlineRaw) group.errors.push(`ردیف ${index + 2}: مهلت اقدام وارد نشده است (تاریخ شمسی یا نسبی مثل «۱ هفته»)`);
    else if (!deadlineKey || deadlineKey === "empty") group.errors.push(`ردیف ${index + 2}: مهلت نامعتبر است (نمونهٔ درست: ۱۴۰۵/۰۹/۰۱ یا ۱ هفته)`);
    if (subject.length > 400) group.errors.push(`ردیف ${index + 2}: موضوع ابلاغیه حداکثر ۴۰۰ نویسه است`);
    if (expectedAction.length > 4000) group.errors.push(`ردیف ${index + 2}: شرح اقدام مورد انتظار حداکثر ۴۰۰۰ نویسه است`);
  });

  const out: DirectiveGroup[] = [];
  for (const group of groups.values()) {
    // اعتبارسنجی سطح ابلاغیه (گروه) — یک‌بار برای هر ابلاغیه
    const owner = resolveOwner(group.ownerTitle, users);
    if (!normalizeFa(group.ownerTitle) || group.ownerTitle === "اداره کل نامشخص")
      group.errors.unshift("اداره کل وارد نشده است");
    else if (owner.missing || !owner.id)
      group.errors.unshift(
        `اداره کل «${group.ownerTitle}» در فهرست مدیرکل‌ها و دفترِ سامانه یافت نشد — سمت را دقیقاً مطابق سامانه بنویسید`,
      );
    else group.ownerId = owner.id;

    if (!group.publishDateKey) group.errors.unshift("تاریخ ابلاغ وارد نشده است (نمونه: ۱۴۰۵/۰۹/۰۵)");
    if (group.clauses.length > 50) group.errors.push("حداکثر ۵۰ بند در هر ابلاغیه مجاز است");
    out.push(group);
  }
  return out;
}

/** برچسب یک‌خطی گروه برای پیش‌نمایش */
export function directiveGroupLabel(group: DirectiveGroup): string {
  const date = group.publishDateKey ? fmtJDate(group.publishDateKey) : "بدون تاریخ";
  return `${group.ownerTitle || "اداره کل نامشخص"} — ${date}`;
}
