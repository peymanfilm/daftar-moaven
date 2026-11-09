// کلاینت HTTP مشترک — تنها مسیر ارتباط کلاینت با API سرور
//
// • همهٔ درخواست‌ها از apiUrl() رد می‌شوند تا وب (نسبی) و اندروید (مطلق) یکسان کار کنند.
// • کوکی نشست به‌صورت خودکار همراه درخواست می‌رود (credentials: "include").
// • پاسخ استاندارد سرور { ok, data } یا { ok: false, error, details } است؛
//   این لایه آن را به مقدار یا ApiClientError تبدیل می‌کند تا کامپوننت‌ها ساده بمانند.

import { apiUrl, isApiMisconfigured } from "./api-base";

/** خطای برگشتی از سرور (یا خطای شبکه) با پیام فارسی آمادهٔ نمایش */
export class ApiClientError extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly details?: unknown,
  ) {
    super(message);
    this.name = "ApiClientError";
  }

  /** خطای احراز هویت (نشست منقضی یا وارد نشده) */
  get isAuthError(): boolean {
    return this.status === 401;
  }
}

interface ServerEnvelope<T> {
  ok: boolean;
  data?: T;
  error?: string;
  details?: unknown;
}

export interface RequestOptions {
  /** بدنهٔ JSON (در صورت وجود، هدر content-type خودکار ست می‌شود) */
  body?: unknown;
  /** پارامترهای query — مقادیر undefined/null حذف می‌شوند */
  query?: Record<string, string | number | boolean | undefined | null>;
  /** لغو درخواست (مثلاً هنگام unmount) */
  signal?: AbortSignal;
}

/** سقف انتظار برای هر درخواست — تا سرورِ نیمه‌مُرده اپ را روی صفحهٔ بارگذاری قفل نکند */
const REQUEST_TIMEOUT_MS = 20_000;

/** ساخت مسیر با پارامترهای query */
function withQuery(path: string, query?: RequestOptions["query"]): string {
  if (!query) return path;
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null) continue;
    params.set(key, String(value));
  }
  const qs = params.toString();
  return qs ? `${path}${path.includes("?") ? "&" : "?"}${qs}` : path;
}

/** درخواست پایه — همهٔ متدها از این تابع استفاده می‌کنند */
export async function apiRequest<T>(
  path: string,
  method: "GET" | "POST" | "PATCH" | "PUT" | "DELETE",
  options: RequestOptions = {},
): Promise<T> {
  if (isApiMisconfigured()) {
    throw new ApiClientError(
      0,
      "آدرس سرور تنظیم نشده است؛ NEXT_PUBLIC_API_BASE را در .env مقداردهی کنید",
    );
  }

  const headers: Record<string, string> = { accept: "application/json" };
  if (options.body !== undefined) headers["content-type"] = "application/json";

  // تایم‌اوت + ترکیب با سیگنال لغو فراخواننده — بدون وابستگی به AbortSignal.timeout
  const controller = new AbortController();
  const forwardAbort = () => controller.abort();
  if (options.signal) {
    if (options.signal.aborted) controller.abort();
    else options.signal.addEventListener("abort", forwardAbort, { once: true });
  }
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  let res: Response;
  try {
    res = await fetch(apiUrl(withQuery(path, options.query)), {
      method,
      headers,
      credentials: "include",
      cache: "no-store",
      ...(options.body !== undefined ? { body: JSON.stringify(options.body) } : {}),
      signal: controller.signal,
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") {
      if (options.signal?.aborted) throw error;
      throw new ApiClientError(0, "پاسخ سرور بیش از حد طول کشید؛ بعداً دوباره تلاش کنید");
    }
    throw new ApiClientError(0, "ارتباط با سرور برقرار نشد؛ اتصال شبکه را بررسی کنید");
  } finally {
    clearTimeout(timer);
    if (options.signal) options.signal.removeEventListener("abort", forwardAbort);
  }

  const text = await res.text();
  let payload: ServerEnvelope<T> | null = null;
  if (text) {
    try {
      payload = JSON.parse(text) as ServerEnvelope<T>;
    } catch {
      payload = null;
    }
  }

  if (!res.ok || !payload?.ok) {
    const message = payload?.error ?? `خطای سرور (${res.status})`;
    throw new ApiClientError(res.status, message, payload?.details);
  }

  return payload.data as T;
}

export const apiGet = <T>(path: string, options?: RequestOptions) =>
  apiRequest<T>(path, "GET", options);

export const apiPost = <T>(path: string, body?: unknown, options?: RequestOptions) =>
  apiRequest<T>(path, "POST", { ...options, body });

export const apiPatch = <T>(path: string, body?: unknown, options?: RequestOptions) =>
  apiRequest<T>(path, "PATCH", { ...options, body });

export const apiPut = <T>(path: string, body?: unknown, options?: RequestOptions) =>
  apiRequest<T>(path, "PUT", { ...options, body });

export const apiDelete = <T>(path: string, options?: RequestOptions) =>
  apiRequest<T>(path, "DELETE", options);

/** پیام خطای آمادهٔ نمایش برای هر throw ناشناخته */
export function errorMessage(error: unknown): string {
  if (error instanceof ApiClientError) return error.message;
  if (error instanceof Error) return error.message;
  return "خطای نامشخص رخ داد";
}
