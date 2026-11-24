// قالب رسمی «ورود تکالیف از اکسل» — ثابت‌های شیت، راهنمای ستون‌ها و ساخت فایل قالب
// از ImportAssignmentsDialog جدا شده؛ فقط جابه‌جایی کد بدون تغییر رفتار.

import * as XLSX from "xlsx";
import type { ImportRowKey } from "@/lib/assignment-import";
import {
  ASSIGNMENT_IMPORT_COUNCIL_HEADERS,
  ASSIGNMENT_IMPORT_GUIDE_LINES,
  assignmentImportTemplateMarker,
} from "@/lib/assignment-import-templates";

export const TEMPLATE_SHEET = "تکالیف";
/** شیت قالب قدیمی «ورود مصوبات» — برای سازگاری با فایل‌های قبلی هم پذیرفته می‌شود */
export const LEGACY_SHEET = "مصوبات";
/** نام فایل تمپلیت رسمی مصوبات شورا — همان فایل ارسالی کاربر */
export const OFFICIAL_TEMPLATE_NAME = "assignment-council-v1.xlsx";
/** مسیر تمپلیت رسمی در public — برای لینک دانلود مستقیم */
export const OFFICIAL_TEMPLATE_PATH = "/templates/assignment-council-v1.xlsx";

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
  executors: { req: true, hint: "نام سمت مدیرکل‌ها یا «دفتر» — چند مجری را با کاما جدا کنید: مدیرکل پژوهش، دفتر", sample: "مدیرکل پژوهش، دفتر" },
  cc: { req: false, hint: "رونوشت‌ها — مثل مجریان با کاما جدا می‌شود (در ابلاغیه گیرندگان اقدام می‌شوند)", sample: "مدیرکل فناوری اطلاعات" },
  importance: { req: false, hint: "عادی، فوری، آنی و حائز اهمیت — خالی بماند تا عادی شود", sample: "فوری" },
  steps: { req: false, hint: "فقط مصوبه — مراحل اجرا، جدا با «،» یا «|»", sample: "مطالعهٔ اسناد|تدوین گزارش" },
  sender: { req: false, hint: "فقط مکاتبات — فرستنده نامه", sample: "سازمان برنامه و بودجه" },
  issuer: { req: false, hint: "فقط ابلاغیه — صادرکننده ابلاغیه", sample: "معاونت پژوهش" },
  place: { req: false, hint: "فقط دستور شفاهی — محل صدور دستور", sample: "بازدید از سالن کنفرانس" },
  orderTime: { req: false, hint: "فقط دستور شفاهی — ساعت دستور؛ خالی بماند تا ۱۰:۰۰ ثبت شود", sample: "۱۰:۳۰" },
};

/**
 * دریافت قالب رسمی — فایل استایل‌شدهٔ RTL از public/templates (همان فایل بازطراحی‌شده)
 * دانلود می‌شود؛ اگر در دسترس نبود، نسخهٔ ساده به‌صورت سراپایی با SheetJS ساخته می‌شود.
 * شیت «تکالیف» با ۹ ستون مصوبات شورا و شیت «راهنما» با خط مارکر + راهنمای ستون‌ها.
 * ستون‌های تاریخ متنی می‌مانند تا اکسل تاریخ شمسی را تبدیل نکند.
 */
export async function downloadTemplate(): Promise<void> {
  try {
    const res = await fetch(OFFICIAL_TEMPLATE_PATH, { cache: "no-store" });
    if (res.ok) {
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = OFFICIAL_TEMPLATE_NAME;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      return;
    }
  } catch {
    // فایل استاتیک در دسترس نبود — نسخهٔ سراپایی ساخته می‌شود
  }
  const header = [...ASSIGNMENT_IMPORT_COUNCIL_HEADERS];
  const data = XLSX.utils.aoa_to_sheet([header]);
  data["!cols"] = header.map((h) => ({ wch: Math.max(14, h.length + 4) }));
  data["!views"] = [{ RTL: true }];
  const guide = XLSX.utils.aoa_to_sheet([
    [assignmentImportTemplateMarker("council")],
    ...ASSIGNMENT_IMPORT_GUIDE_LINES.map((line) => [line]),
  ]);
  guide["!cols"] = [{ wch: 72 }];
  guide["!views"] = [{ RTL: true }];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, data, TEMPLATE_SHEET);
  XLSX.utils.book_append_sheet(wb, guide, "راهنما");
  XLSX.writeFile(wb, OFFICIAL_TEMPLATE_NAME);
}
