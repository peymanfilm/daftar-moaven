// کنترل دسترسی و اعتبارسنجی مشترک عملیات‌های mutations — بین فایل‌های خواهرِ همین پوشه
// (تفکیک فایل mutations.ts بر اساس شیت «طرح تقسیم»؛ فقط جابه‌جایی، بدون تغییر منطق)
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { ApiError } from "../../http";
import { hasFullDomain } from "../../access";
import type { CreateAssignmentInput } from "../../validators";
import type { AuthUser } from "../../auth";
import type { AssignmentWithRelations } from "./includes";
// ---------------- کنترل دسترسی ----------------

/** نقش‌هایی که می‌توانند دربارهٔ تمدید/اختتام تصمیم بگیرند (دبیرخانه و رئیس) */
const DECISION_ROLES = ["boss", "secretary"] as const;

export function isDecisionMaker(user: AuthUser): boolean {
  return (DECISION_ROLES as readonly string[]).includes(user.userRole);
}

/**
 * پاسخ (پیشرفت/اعلام پایان) برای هر یک از مجریان یا دفتر است.
 * رونوشت‌ها فقط مشاهده می‌کنند؛ در تکلیف مشترک، فیلد پاسخ مشترک است و
 * اجازهٔ نوشتن برای رونوشت باعث بازنویسی پاسخ مجریان می‌شد.
 */
export function assertCanAct(a: AssignmentWithRelations, user: AuthUser): void {
  if (isDecisionMaker(user)) return;
  if (a.mainDgId !== user.id && !a.executors.some((e) => e.userId === user.id)) {
    throw ApiError.forbidden("فقط مجریِ این تکلیف می‌تواند پاسخ ثبت کند");
  }
}

/** تصمیم‌های دبیرخانه (اختتام، خاتمه، بازگشایی، تذکر) — مجوز assignments.update با دامنهٔ کامل */
export async function assertDecisionMaker(user: AuthUser): Promise<void> {
  if (await hasFullDomain(user, "assignments.update")) return;
  throw ApiError.forbidden("این تصمیم فقط برای معاون یا مسئول دفتر مجاز است");
}

/**
 * مجریانِ مجاز تکلیف: مدیرکل فعال یا مسئول دفتر (گزینهٔ «دفتر») — کنترل سمت سرور تا
 * «معاون پژوهش» و سایر نقش‌ها از هیچ مسیری (اپ موبایل، پنل مدیریت یا API) به‌عنوان
 * مجری پذیرفته نشوند. کاربر یافت‌شده برگردانده می‌شود تا در رویداد «تغییر مجری»
 * نام واقعی ثبت شود.
 */
export async function assertExecutorUser(userId: string, db: Prisma.TransactionClient = prisma) {
  const u = await db.user.findFirst({
    where: { id: userId, deletedAt: null, isActive: true },
    select: { id: true, name: true, roleTitle: true, userRole: true },
  });
  if (!u) throw ApiError.badRequest("مجری انتخاب‌شده در سامانه یافت نشد");
  if (u.userRole !== "director" && u.userRole !== "secretary") {
    throw ApiError.badRequest("مجری تکلیف باید مدیرکل یا دفتر باشد — انتخاب معاون یا سایر نقش‌ها مجاز نیست");
  }
  return u;
}

/** عادی‌سازی فهرست مجریان: بار قدیمی mainDgId تکی را هم می‌پذیرد، تکرار را حذف می‌کند */
export function normalizeExecutorIds(
  input: Pick<CreateAssignmentInput, "mainDgIds" | "mainDgId">,
): string[] {
  const raw = input.mainDgIds?.length ? input.mainDgIds : input.mainDgId ? [input.mainDgId] : [];
  return Array.from(new Set(raw));
}

/** اعتبارسنجی همهٔ مجریان — به‌موازات؛ نام/سمت هر مجری برای رویدادها برمی‌گردد */
export async function assertExecutors(ids: string[], db: Prisma.TransactionClient = prisma) {
  return Promise.all(ids.map((id) => assertExecutorUser(id, db)));
}
