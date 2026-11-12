// POST /api/auth/verify — ورود با نام کاربری و رمز عبور و صدور نشست
//
// مسیر کد یکبارمصرف (OTP) برای فازهای بعدی در /api/auth/otp باقی مانده است،
// اما ورود اصلی سامانه نام کاربری + رمز عبور است.

import { ApiError, handler, ok, parseBody } from "@/server/http";
import { loginSchema } from "@/server/validators";
import { loginWithPassword } from "@/server/services/auth";
import { createSession } from "@/server/auth";
import { effectivePermissionIds } from "@/server/access";
import { serializeUser } from "@/server/serializers";
import { normalizeUsername } from "@/server/crypto";
import { prisma } from "@/lib/db";
import { clientIp, enforceRateLimit, resetRateLimit } from "@/server/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const POST = handler(async (req: Request) => {
  const { username, password } = await parseBody(req, loginSchema);

  // حداکثر ۸ تلاش ورود در هر ۵ دقیقه برای هر نام کاربری و ۲۰ برای هر IP
  // نکته: کلید محدودسازی با نام کاربری «نرمال‌شده» ساخته می‌شود؛ وگرنه با
  // تغییر حروف بزرگ/کوچک یا ارقام فارسی، سطل محدودسازی دور زده می‌شد.
  const userKey = normalizeUsername(username);
  enforceRateLimit({ key: `login:user:${userKey}`, limit: 8, windowMs: 5 * 60_000 });
  enforceRateLimit({ key: `login:ip:${clientIp(req)}`, limit: 20, windowMs: 5 * 60_000 });

  const userId = await loginWithPassword(username, password);

  const user = await prisma.user.findUnique({
    where: { id: userId },
  });
  if (!user) throw ApiError.notFound("کاربر یافت نشد");

  await createSession(userId, req);
  resetRateLimit(`login:user:${userKey}`);

  return ok({
    user: serializeUser({
      id: user.id,
      name: user.name ?? "",
      roleTitle: user.roleTitle ?? "",
      userRole: (user.userRole ?? "secretary") as any,
      username: user.username ?? "",
      phone: user.phone ?? "",
      color: user.color ?? "#000",
      photo: user.photo ?? null,
      outOfOffice: user.outOfOffice ?? false,
      isActive: user.isActive ?? true,
    }),
    // مجوزهای مؤثر بلافاصله پس از ورود — مبنای منو و guard کلاینت (فاز ۳)
    permissions: await effectivePermissionIds({
      id: user.id,
      userRole: user.userRole ?? "expert",
      isActive: user.isActive ?? true,
    }),
  });
});
