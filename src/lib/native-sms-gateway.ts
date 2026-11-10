// پل نیتیو «درگاه پیامک» — ارسال پیامک با سیم‌کارت همان گوشی، داخل خود APK
//
// با نصب برنامه دیگر نیازی به Termux و اسکریپت عامل نیست؛ کاربر فقط یک بار
// از تنظیمات «فعال‌سازی روی این گوشی» را لمس می‌کند و سرویس پیش‌زمینهٔ
// اندروید (SmsGatewayService) صف پیامک سامانه را برمی‌دارد و می‌فرستد.
//
// روی وب همهٔ متدها no-op هستند تا کد اپ بدون شرط‌بندی امن باشد.

import { registerPlugin } from "@capacitor/core";

/** وضعیت زندهٔ سرویس درگاه روی دستگاه */
export interface SmsGatewayRuntime {
  /** سرویس پیش‌زمینه اندروید در حال اجراست؟ */
  running: boolean;
  /** پیکربندی (سرور + توکن) روی دستگاه ذخیره شده است؟ */
  configured: boolean;
  serverUrl: string | null;
  sentOk: number;
  sentFailed: number;
  /** آخرین بررسی صف (epoch ms) */
  lastPollAt: number;
}

export type SmsGatewayPermission = "granted" | "denied" | "prompt";

export interface SmsGatewayPlugin {
  /** شروع سرویس با پیکربندی — پیکربندی ذخیره و پس از ریبوت/به‌روزرسانی خودکار برمی‌گردد */
  start(options: { serverUrl: string; token: string }): Promise<SmsGatewayRuntime>;
  /** توقف سرویس؛ clear=true پیکربندی دستگاه را هم پاک می‌کند */
  stop(options?: { clear?: boolean }): Promise<SmsGatewayRuntime>;
  /** اگر پیکربندی هست و سرویس مرده، دوباره روشن می‌کند (خودترمیم) */
  ensureStarted(): Promise<SmsGatewayRuntime>;
  isRunning(): Promise<SmsGatewayRuntime>;
  checkPermissions(): Promise<{ sms: SmsGatewayPermission }>;
  requestPermissions(): Promise<{ sms: SmsGatewayPermission }>;
  /**
   * گشودن پیام‌رسان پیش‌فرض گوشی با گیرنده(ها) و متن آماده — ارسال دستی و قطعی؛
   * پیام را خود اپ پیامک گوشی می‌فرستد، پس سابقه و پاسخ‌ها همان‌جا دیده می‌شود.
   * فقط روی اندروید کار می‌کند؛ روی وب {opened:false} برمی‌گردد.
   */
  openDefaultSms(options: { phones: string[]; body: string }): Promise<{ opened: boolean }>;
}

/** پیاده‌سازی وب — همه‌چیز بی‌اثر؛ درگاه فقط روی APK معنا دارد */
const webFallback: SmsGatewayPlugin = {
  start: async () => ({
    running: false,
    configured: false,
    serverUrl: null,
    sentOk: 0,
    sentFailed: 0,
    lastPollAt: 0,
  }),
  stop: async () => ({
    running: false,
    configured: false,
    serverUrl: null,
    sentOk: 0,
    sentFailed: 0,
    lastPollAt: 0,
  }),
  ensureStarted: async () => ({
    running: false,
    configured: false,
    serverUrl: null,
    sentOk: 0,
    sentFailed: 0,
    lastPollAt: 0,
  }),
  isRunning: async () => ({
    running: false,
    configured: false,
    serverUrl: null,
    sentOk: 0,
    sentFailed: 0,
    lastPollAt: 0,
  }),
  checkPermissions: async () => ({ sms: "granted" }),
  requestPermissions: async () => ({ sms: "granted" }),
  openDefaultSms: async () => ({ opened: false }),
};

export const SmsGateway = registerPlugin<SmsGatewayPlugin>("SmsGateway", {
  web: webFallback,
});

/**
 * خودترمیم در شروع برنامه: اگر کاربر قبلاً درگاه را روی این گوشی فعال کرده
 * باشد و سرویس به هر دلیل مرده باشد (kill توسط کاربر، کرش، …)، دوباره روشن
 * می‌شود. بعد از ریبوت و به‌روزرسانی برنامه، BootReceiver این کار را می‌کند؛
 * این تابع مکمل آن است. روی وب و برای کاربرانی که فعال‌سازی نکرده‌اند no-op است.
 */
export async function ensureSmsGateway(): Promise<void> {
  try {
    const { Capacitor } = await import("@capacitor/core");
    if (!Capacitor.isNativePlatform()) return;
    await SmsGateway.ensureStarted();
  } catch {
    /* بی‌صدا — درگاه پیکربندی نشده یا پلتفرم پشتیبانی نمی‌کند */
  }
}
