// قالب رسمی «ورود تکالیف از اکسل» — ثابت‌های شیت، راهنمای ستون‌ها و ساخت فایل قالب
// از ImportAssignmentsDialog جدا شده؛ فقط جابه‌جایی کد بدون تغییر رفتار.

import * as XLSX from "xlsx";
import { IMPORT_COLS, type ImportRowKey } from "@/lib/assignment-import";

export const TEMPLATE_SHEET = "تکالیف";
/** شیت قالب قدیمی «ورود مصوبات» — برای سازگاری با فایل‌های قبلی هم پذیرفته می‌شود */
export const LEGACY_SHEET = "مصوبات";

/** توضیح یک‌خطی هر ستون برای راهنمای درون‌دیالوگ و شیت راهنمای قالب */
export const COL_GUIDE: Record<ImportRowKey, { req: boolean; hint: string; sample: string }> = {
  type: { req: false, hint: "مکاتبات، مصوبه، ابلاغیه، دستور شفاهی — خالی بماند تا «مصوبه» ثبت شود", sample: "مصوبه" },
  subject: { req: true, hint: "موضوع تکلیف — در مصوبه اگر پر شود عنوان کارتابل همین است (جدا از عنوان جلسه)", sample: "سامانه‌سازی فرآیند درخواست‌های پژوهشی" },
  session: { req: false, hint: "فقط مصوبه — عنوان جلسه/رویداد (نقش مرجع تصویب و زمینهٔ سند)", sample: "جلسهٔ شورای معاونت" },
  text: { req: false, hint: "فقط مصوبه — متن کامل مصوبه (اختیاری)", sample: "تدوین برنامهٔ سالانهٔ پژوهشی تا پایان سال" },
  action: { req: true, hint: "اقدامی که مجری باید انجام دهد", sample: "تهیهٔ گزارش عملکرد و ارسال به دبیرخانه" },
  letterNo: { req: false, hint: "شماره سند — خالی بماند تا «—» ثبت شود", sample: "۱۲۳۴/۵" },
  regDate: { req: true, hint: "تاریخ سند — شمسی با قالب ۱۴۰۵/۰۸/۲۴", sample: "۱۴۰۵/۰۸/۲۴" },
  deadlineDate: { req: true, hint: "تاریخ شمسی یا نسبی نسبت به تاریخ سند (۳ روز، ۲ هفته، ۱ ماه)", sample: "۱ هفته" },
  deadlineTime: { req: false, hint: "ساعت مهلت — خالی بماند تا ۱۲:۰۰ ثبت شود", sample: "۱۲:۰۰" },
  executors: { req: true, hint: "نام سمت مدیرکل‌ها یا «دفتر»، جدا با «،» — باید با فهرست سیستم یکی باشد", sample: "مدیرکل پژوهش، دفتر" },
  cc: { req: false, hint: "رونوشت‌ها — مثل مجریان، جدا با «،» (در ابلاغیه گیرندگان اقدام می‌شوند)", sample: "مدیرکل فناوری اطلاعات" },
  importance: { req: false, hint: "عادی، فوری، آنی و حائز اهمیت — خالی بماند تا عادی شود", sample: "فوری" },
  steps: { req: false, hint: "فقط مصوبه — مراحل اجرا، جدا با «،» یا «|»", sample: "مطالعهٔ اسناد|تدوین گزارش" },
  sender: { req: false, hint: "فقط مکاتبات — فرستنده نامه", sample: "سازمان برنامه و بودجه" },
  issuer: { req: false, hint: "فقط ابلاغیه — صادرکننده ابلاغیه", sample: "معاونت پژوهش" },
  place: { req: false, hint: "فقط دستور شفاهی — محل صدور دستور", sample: "بازدید از سالن کنفرانس" },
  orderTime: { req: false, hint: "فقط دستور شفاهی — ساعت دستور؛ خالی بماند تا ۱۰:۰۰ ثبت شود", sample: "۱۰:۳۰" },
};

/** ساخت فایل قالب رسمی — هدر + شیت راهنما؛ ستون‌های تاریخ متنی تا اکسل تاریخ را تبدیل نکند */
export function downloadTemplate() {
  const header = (Object.keys(COL_GUIDE) as ImportRowKey[]).map((k) => IMPORT_COLS[k]);
  const guideRows = (Object.keys(COL_GUIDE) as ImportRowKey[]).map((k) => [
    IMPORT_COLS[k],
    COL_GUIDE[k].req ? "الزامی" : "اختیاری",
    COL_GUIDE[k].hint,
    COL_GUIDE[k].sample,
  ]);
  const data = XLSX.utils.aoa_to_sheet([header]);
  data["!cols"] = header.map((h) => ({ wch: Math.max(14, h.length + 4) }));
  data["!views"] = [{ RTL: true }];
  const guide = XLSX.utils.aoa_to_sheet([
    ["ستون", "الزام", "توضیح", "نمونه"],
    ...guideRows,
  ]);
  guide["!cols"] = [{ wch: 22 }, { wch: 8 }, { wch: 60 }, { wch: 34 }];
  guide["!views"] = [{ RTL: true }];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, data, TEMPLATE_SHEET);
  XLSX.utils.book_append_sheet(wb, guide, "راهنما");
  XLSX.writeFile(wb, "قالب-ورود-تکالیف.xlsx");
}
