// حفاظت مشترک «آخرین معاون فعال» — برای همهٔ مسیرهای کاهندهٔ معاون (تنزل نقش /
// غیرفعال‌سازی / حذف-بایگانی). مسیرهای افزایشی (ساخت معاون، بازیابی، فعال‌سازی)
// نقض‌کنندهٔ invariant نیستند و نیازی به قفل ندارند.
//
// چرا قلم سطر؟ شمارش ساده در تراکنش، در سطح جداسازی READ COMMITTED در برابر
// «دو معاونِ متفاوتِ تغییرکنندهٔ هم‌زمان» امن نیست (هر دو شمارش قدیمی می‌بینند).
//
// ترتیب قفل‌ها و deadlock: همهٔ مسیرهای حفاظت‌شده فقط و فقط همین یک گزارهٔ
// قفل را (همهٔ معاونان فعال، ORDER BY id) قبل از هر قفل سطر دیگری می‌گیرند؛
// پس هم‌زمانیِ هر ترکیبی از مسیرها روی همین مجموعه سریال می‌شود و چرخهٔ
// deadlock شکل نمی‌گیرد. تراکنش‌های بی‌ربط (مثلاً INSERT با FK روی users که
// قفل KEY SHARE می‌گیرد) فقط ممکن است لحظه‌ای پشت این قفل بایستند و خودشان
// منتظر چیزی از این تراکنش‌ها نیستند → چرخه ندارند.
//
// تصمیم‌گیری: «بعد از» قفل و داخل همان تراکنش بر اساس وضعیت معتبر سطر هدف
// انجام می‌شود، نه بر اساس خوانش قدیمیِ بیرون تراکنش؛ بنابراین تغییر نقش
// هم‌زمان بین خوانش اولیه و قفل، تصمیم را منحرف نمی‌کند.
// ترویج نقش (→boss) نیز همیشه از همین قفل می‌گذرد تا با مسیرهای کاهنده
// سریال شود؛ ترویج هرگز مجموعهٔ معاونان فعال را کم نمی‌کند، پس خودش بلاک
// نمی‌شود و فقط ممکن است پشت قفل صبر کند.

import { ApiError } from "../http";
import type { Prisma } from "@prisma/client";

type Tx = Prisma.TransactionClient;

/**
 * تضمین می‌کند این عملیات، «آخرین معاون فعال» سامانه را از میدان نمی‌اندازد؛
 * در غیر این صورت 409 با پیام فارسیِ فراخوان می‌گیرد و هیچ تغییری اعمال نشده است.
 * باید داخل همان تراکنشِ تعاملیِ خودِ عملیات صدا زده شود.
 */
export async function assertBossInvariant(tx: Tx, targetId: string, message: string): Promise<void> {
  // گام ۱ — قلم سطر همهٔ معاونان فعال (ترتیب ثابت id؛ یکسان در همهٔ مسیرها)
  await tx.$queryRaw`SELECT id FROM users WHERE "userRole" = 'boss' AND "isActive" AND "deletedAt" IS NULL ORDER BY id FOR UPDATE`;

  // گام ۲ — تصمیم بر اساس وضعیتِ پس از قفل: هدف الان معاونِ فعالِ حذف‌نشده است؟
  const targetRows = await tx.$queryRaw<Array<{ one: number }>>`
    SELECT 1 AS one FROM users
    WHERE id = ${targetId} AND "userRole" = 'boss' AND "isActive" AND "deletedAt" IS NULL
    LIMIT 1`;
  if (targetRows.length === 0) return;

  // گام ۳ — آیا معاون فعال دیگری (غیر از هدف) باقی می‌ماند؟
  const otherActiveBosses = await tx.user.count({
    where: { userRole: "boss", isActive: true, deletedAt: null, id: { not: targetId } },
  });
  if (otherActiveBosses === 0) throw ApiError.conflict(message);
}
