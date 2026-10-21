// ابزارهای مشترک لایهٔ HTTP — پاسخ یکدست، خطاها و اعتبارسنجی ورودی

import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { ZodError, type ZodType } from "zod";

/** خطای دامنه با کد وضعیت HTTP */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly details?: unknown,
  ) {
    super(message);
    this.name = "ApiError";
  }

  static badRequest(message = "درخواست نامعتبر است", details?: unknown) {
    return new ApiError(400, message, details);
  }
  static unauthorized(message = "ابتدا وارد شوید") {
    return new ApiError(401, message);
  }
  static forbidden(message = "دسترسی مجاز نیست") {
    return new ApiError(403, message);
  }
  static notFound(message = "یافت نشد") {
    return new ApiError(404, message);
  }
  static conflict(message = "تضاد داده") {
    return new ApiError(409, message);
  }
  static tooMany(message = "تعداد درخواست‌ها زیاد است") {
    return new ApiError(429, message);
  }
}

/** پاسخ موفق استاندارد */
export function ok<T>(data: T, status = 200): NextResponse {
  return NextResponse.json({ ok: true, data }, { status });
}

/** پاسخ خطای استاندارد */
export function fail(error: unknown): NextResponse {
  if (error instanceof ApiError) {
    return NextResponse.json(
      { ok: false, error: error.message, details: error.details ?? null },
      { status: error.status },
    );
  }
  if (error instanceof ZodError) {
    return NextResponse.json(
      {
        ok: false,
        error: "داده‌های ورودی نامعتبر است",
        details: error.issues.map((i) => ({ path: i.path.join("."), message: i.message })),
      },
      { status: 400 },
    );
  }
  // خطاهای شناخته‌شدهٔ دیتابیس به پاسخ قابل‌فهم تبدیل می‌شوند (نه ۵۰۰ خام)
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === "P2002") {
      return NextResponse.json(
        { ok: false, error: "رکوردی با این مقدار یکتا از قبل وجود دارد", details: null },
        { status: 409 },
      );
    }
    if (error.code === "P2025") {
      return NextResponse.json(
        { ok: false, error: "رکورد موردنظر یافت نشد", details: null },
        { status: 404 },
      );
    }
    if (error.code === "P2003") {
      return NextResponse.json(
        { ok: false, error: "ارجاع به رکورد نامعتبر است", details: null },
        { status: 409 },
      );
    }
  }
  console.error("[api] خطای پیش‌بینی‌نشده:", error);
  return NextResponse.json({ ok: false, error: "خطای داخلی سرور" }, { status: 500 });
}

/** بدنهٔ JSON را با اسکیمای zod اعتبارسنجی و برمی‌گرداند */
export async function parseBody<T>(req: Request, schema: ZodType<T>): Promise<T> {
  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    throw ApiError.badRequest("بدنهٔ درخواست JSON معتبر نیست");
  }
  const result = schema.safeParse(raw);
  if (!result.success) throw result.error;
  return result.data;
}

/** پارامترهای جست‌وجو را با اسکیمای zod اعتبارسنجی می‌کند */
export function parseQuery<T>(req: Request, schema: ZodType<T>): T {
  const url = new URL(req.url);
  const obj: Record<string, string> = {};
  url.searchParams.forEach((v, k) => {
    obj[k] = v;
  });
  const result = schema.safeParse(obj);
  if (!result.success) throw result.error;
  return result.data;
}

/** بستهٔ handler — خطاها را یکدست تبدیل می‌کند */
export function handler<A extends unknown[]>(
  fn: (req: Request, ...args: A) => Promise<NextResponse>,
): (req: Request, ...args: A) => Promise<NextResponse> {
  return async (req, ...args) => {
    try {
      return await fn(req, ...args);
    } catch (error) {
      return fail(error);
    }
  };
}
