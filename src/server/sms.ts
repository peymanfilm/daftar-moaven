// دروازهٔ پیامک — لایهٔ نازک روی پنل پیامک سازمانی یا «پل دستگاه»
//
// دو راه ارسال پشتیبانی می‌شود:
//   ۱) پنل پیامک (SMS_PROVIDER_URL) — همان قرارداد قبلی
//   ۲) پل دستگاه — گوشی اندروید شخصی با توکن، صف سرور را می‌برد و با سیم‌کارت
//      خودش می‌فرستد (بدون خرید هیچ پنل پیامکی). در این حالت پیامک‌ها در
//      وضعیت queued می‌مانند تا دستگاه بردارد و گزارش بدهد؛ هیچ موفقیتی جعل نمی‌شود.
//
// تا زمانی که هیچ‌کدام پیکربندی نشده باشد، نتیجه با خطای شفاف «سرویس پیامک
// پیکربندی نشده است» برمی‌گردد تا وضعیت هر گیرنده صادقانه ثبت شود.
// متغیرهای محیطی:
//   SMS_PROVIDER_URL  — آدرس REST ارسال (POST application/json)
//   SMS_API_KEY       — کلید/توکن (هدر Authorization: Bearer …)
//   SMS_SENDER        — شمارهٔ خط ارسال (اختیاری)
//   SMS_STATUS_URL    — (اختیاری) الگوی گزارش تحویل: {id} جایگزین شناسهٔ پیام می‌شود

import { randomBytes, timingSafeEqual } from "crypto";
import { prisma } from "@/lib/db";
import { getSettings, SETTINGS_ID } from "./services/settings";

export interface SmsResult {
  /** درخواست به سرویس رسید و سرویس پذیرفت (submitted) */
  ok: boolean;
  /** شناسهٔ پیام سمت سرویس — برای پیگیری تحویل */
  providerMessageId?: string;
  /** پیام خطای قابل‌فهم برای نمایش در سامانه */
  error?: string;
}

/** پیکربندی پنل پیامک — اولویت با تنظیمات دیتابیس (صفحهٔ تنظیمات)، سپس متغیر محیطی */
export interface SmsPanelConfig {
  url: string;
  apiKey: string;
  sender: string;
  /** منبع پیکربندی: db = صفحهٔ تنظیمات، env = متغیر محیطی، none = پیکربندی نشده */
  source: "db" | "env" | "none";
}

/** خواندن پیکربندی پنل پیامک — دیتابیس مقدم بر متغیر محیطی است */
export async function getSmsPanelConfig(): Promise<SmsPanelConfig> {
  const s = await prisma.appSetting.findUnique({
    where: { id: SETTINGS_ID },
    select: { smsPanelUrl: true, smsPanelApiKey: true, smsPanelSender: true },
  });
  const dbUrl = s?.smsPanelUrl?.trim();
  if (dbUrl) {
    return {
      url: dbUrl,
      apiKey: s?.smsPanelApiKey?.trim() ?? "",
      sender: s?.smsPanelSender?.trim() ?? "",
      source: "db",
    };
  }
  const envUrl = process.env.SMS_PROVIDER_URL?.trim();
  if (envUrl) {
    return {
      url: envUrl,
      apiKey: process.env.SMS_API_KEY?.trim() ?? "",
      sender: process.env.SMS_SENDER?.trim() ?? "",
      source: "env",
    };
  }
  return { url: "", apiKey: "", sender: "", source: "none" };
}

/** آیا پنل پیامک (از دیتابیس یا محیط) پیکربندی شده است؟ */
export async function isSmsPanelConfigured(): Promise<boolean> {
  return (await getSmsPanelConfig()).url !== "";
}

/** نگاشت پیکربندی پنل به هدرها و بدنهٔ درخواست ارسال */
function panelRequest(config: SmsPanelConfig, phone: string, message: string) {
  return {
    method: "POST" as const,
    headers: {
      "content-type": "application/json",
      ...(config.apiKey ? { authorization: `Bearer ${config.apiKey}` } : {}),
    },
    body: JSON.stringify({
      sender: config.sender,
      receptor: phone,
      message,
    }),
  };
}

export function isSmsConfigured(): boolean {
  return Boolean(process.env.SMS_PROVIDER_URL?.trim());
}

// ---------------------------------------------------------------------------
// پل دستگاه — گوشی شخصی به‌عنوان درگاه ارسال (بدون پنل پیامکی)
// ---------------------------------------------------------------------------

export type SmsMode = "panel" | "device" | "none";

/** حالت فعلی ارسال پیامک — پنل (دیتابیس یا محیط) اولویت دارد؛ سپس پل دستگاه */
export async function getSmsMode(): Promise<SmsMode> {
  if (await isSmsPanelConfigured()) return "panel";
  const s = await prisma.appSetting.findUnique({
    where: { id: SETTINGS_ID },
    select: { smsDeviceToken: true },
  });
  return s?.smsDeviceToken ? "device" : "none";
}

/** آیا ارسال از طریق پل دستگاه (گوشی شخصی) است؟ */
export async function isDeviceSmsMode(): Promise<boolean> {
  return (await getSmsMode()) === "device";
}

function newDeviceToken(): string {
  return `dvc_${randomBytes(24).toString("base64url")}`;
}

/** فعال‌سازی پل دستگاه — توکن در صورت نبود ساخته می‌شود */
export async function getOrCreateSmsDeviceToken(): Promise<string> {
  const s = await prisma.appSetting.findUnique({
    where: { id: SETTINGS_ID },
    select: { smsDeviceToken: true },
  });
  if (s?.smsDeviceToken) return s.smsDeviceToken;
  const token = newDeviceToken();
  await getSettings(); // تضمین وجود رکورد سینگلتون تنظیمات
  await prisma.appSetting.update({ where: { id: SETTINGS_ID }, data: { smsDeviceToken: token } });
  return token;
}

/** بازتولید توکن دستگاه — توکن قبلی بی‌اعتبار می‌شود */
export async function regenerateSmsDeviceToken(): Promise<string> {
  const token = newDeviceToken();
  await getSettings(); // تضمین وجود رکورد سینگلتون تنظیمات
  await prisma.appSetting.update({ where: { id: SETTINGS_ID }, data: { smsDeviceToken: token } });
  return token;
}

/** غیرفعال‌سازی پل دستگاه — توکن و وضعیت اتصال پاک می‌شود */
export async function clearSmsDeviceToken(): Promise<void> {
  await getSettings(); // تضمین وجود رکورد سینگلتون تنظیمات
  await prisma.appSetting.update({
    where: { id: SETTINGS_ID },
    data: { smsDeviceToken: null, smsDeviceLastSeen: null },
  });
}

/** ذخیرهٔ پیکربندی پنل پیامک از صفحهٔ تنظیمات — مقدار خالی/null یعنی پاک شدن */
export async function updateSmsPanelConfig(patch: {
  smsPanelUrl?: string | null;
  smsPanelApiKey?: string | null;
  smsPanelSender?: string | null;
}): Promise<void> {
  await getSettings(); // تضمین وجود رکورد سینگلتون تنظیمات
  const data: { smsPanelUrl?: string | null; smsPanelApiKey?: string | null; smsPanelSender?: string | null } = {};
  if (patch.smsPanelUrl !== undefined) data.smsPanelUrl = patch.smsPanelUrl?.trim() || null;
  if (patch.smsPanelApiKey !== undefined) data.smsPanelApiKey = patch.smsPanelApiKey?.trim() || null;
  if (patch.smsPanelSender !== undefined) data.smsPanelSender = patch.smsPanelSender?.trim() || null;
  if (Object.keys(data).length === 0) return;
  await prisma.appSetting.update({ where: { id: SETTINGS_ID }, data });
}

/** بررسی توکن دستگاه از هدر Authorization: Bearer — مقایسهٔ زمان-ثابت */
export async function verifyDeviceToken(req: Request): Promise<boolean> {
  const s = await prisma.appSetting.findUnique({
    where: { id: SETTINGS_ID },
    select: { smsDeviceToken: true },
  });
  const expected = s?.smsDeviceToken;
  if (!expected) return false;
  const header = req.headers.get("authorization") ?? "";
  const token = header.startsWith("Bearer ") ? header.slice(7).trim() : "";
  if (!token) return false;
  const a = Buffer.from(token, "utf8");
  const b = Buffer.from(expected, "utf8");
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

/** ثبت heartbeat دستگاه (هنگام برداشتن صف) */
export async function touchDeviceSeen(): Promise<void> {
  try {
    await prisma.appSetting.update({
      where: { id: SETTINGS_ID },
      data: { smsDeviceLastSeen: new Date() },
    });
  } catch {
    /* رکورد تنظیمات هنوز ساخته نشده — بی‌اهمیت */
  }
}

export function smsNotConfiguredError(): string {
  return "سرویس پیامک پیکربندی نشده است — پیام ثبت شد اما ارسال انجام نشد";
}

/** نرمال‌سازی شمارهٔ موبایل ایران: ۰۰۹۸… / ۹۸… / ۰۹… → ۰۹… */
export function normalizeMobile(raw?: string | null): string | null {
  if (!raw) return null;
  const latin = raw
    .replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)))
    .replace(/[^\d+]/g, "");
  if (!latin) return null;
  let m = latin
    .replace(/^\+98/, "0")
    .replace(/^0098/, "0")
    .replace(/^98(?=9\d{9}$)/, "0");
  return m || null;
}

/** شمارهٔ موبایل معتبر برای ارسال (۰۹… ده‌رقمی) */
export function isValidMobile(m: string | null | undefined): m is string {
  return Boolean(m && /^09\d{9}$/.test(m));
}

/** ارسال یک پیامک — نتیجهٔ واقعی سرویس را برمی‌گرداند (بدون جعل موفقیت) */
export async function sendSms(phone: string, message: string): Promise<SmsResult> {
  const config = await getSmsPanelConfig();

  if (!config.url) {
    return { ok: false, error: smsNotConfiguredError() };
  }

  try {
    const res = await fetch(config.url, panelRequest(config, phone, message));

    if (!res.ok) {
      // خطاهای رایج پنل‌ها را قابل‌فهم می‌کنیم
      if (res.status === 401 || res.status === 403) {
        return { ok: false, error: "کلید سرویس پیامک نامعتبر است (خطای احراز هویت)" };
      }
      if (res.status === 429) {
        return { ok: false, error: "محدودیت نرخ ارسال سرویس پیامک" };
      }
      if (res.status === 413 || res.status === 402) {
        return { ok: false, error: "اعتبار سرویس پیامک کافی نیست" };
      }
      return { ok: false, error: `پنل پیامک پاسخ ${res.status} داد` };
    }

    // شناسهٔ پیام در قالب‌های رایج: { entries: [{ messageid }] } یا { messageid } یا { id }
    let providerMessageId: string | undefined;
    try {
      const body = (await res.json()) as {
        entries?: { messageid?: string | number; messageId?: string | number }[];
        messageid?: string | number;
        id?: string | number;
      };
      const first = body.entries?.[0];
      const raw = first?.messageid ?? first?.messageId ?? body.messageid ?? body.id;
      if (raw != null) providerMessageId = String(raw);
    } catch {
      /* پاسخ JSON نبود — شناسه‌ای در دسترس نیست */
    }

    return { ok: true, providerMessageId };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : "خطای نامشخص شبکه" };
  }
}

/**
 * گزارش تحویل (اختیاری) — فقط وقتی SMS_STATUS_URL تنظیم شده باشد.
 * قالب مورد انتظار: JSON با فیلد status؛ نگاشت وضعیت پنل به وضعیت سامانه.
 */
export async function fetchDeliveryStatus(providerMessageId: string): Promise<"delivered" | "failed" | "pending" | null> {
  const pattern = process.env.SMS_STATUS_URL?.trim();
  if (!pattern) return null;
  try {
    const res = await fetch(pattern.replace("{id}", encodeURIComponent(providerMessageId)), {
      headers: process.env.SMS_API_KEY
        ? { authorization: `Bearer ${process.env.SMS_API_KEY}` }
        : {},
    });
    if (!res.ok) return null;
    const body = (await res.json()) as { status?: number | string; deliverStatus?: number | string };
    const s = body.status ?? body.deliverStatus;
    // نگاشت رایج کاوه‌نگار: ۱/۲/۱۰ = ارسال‌شده/تحویل، وضعیت‌های منفی/۴..۸ = خطا
    const n = typeof s === "string" ? Number(s) : s;
    if (n == null || Number.isNaN(n)) return null;
    if ([1, 2, 10].includes(n)) return "delivered";
    if ([4, 5, 6, 8, 100, -1, -2, -3, -4, -5, -6].includes(n)) return "failed";
    return "pending";
  } catch {
    return null;
  }
}

/** ارسال کد یکبارمصرف به شمارهٔ همراه */
export interface OtpSmsResult {
  sent: boolean;
  /** در حالت توسعه، کد برای نمایش/تست برگردانده می‌شود */
  devCode?: string;
  error?: string;
}

export async function sendOtpSms(phone: string, code: string): Promise<OtpSmsResult> {
  const config = await getSmsPanelConfig();

  if (!config.url) {
    // حالت توسعه: بدون پنل پیامک، کد فقط در لاگ سرور دیده می‌شود
    console.info(`[sms:dev] کد یکبارمصرف ${phone} → ${code}`);
    return { sent: false, devCode: code };
  }

  const result = await sendSms(phone, `کد ورود شما به سامانه کارساز: ${code}`);
  return result.ok ? { sent: true } : { sent: false, error: result.error };
}
