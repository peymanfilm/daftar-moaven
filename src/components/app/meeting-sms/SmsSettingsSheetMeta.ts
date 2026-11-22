// ثابت‌ها و کمک‌تابع‌های مشترک برگهٔ تنظیمات پیامک — از SmsSettingsSheet
// به‌صورت مکانیکی منتقل شده‌اند (منطق دست‌نخورده).

import { toFa } from "@/lib/format";
import type { SmsGatewayRuntime } from "@/lib/native-sms-gateway";

/** وضعیت «مشغول» دکمه‌های برگه — همان اتحاد قبلیِ useState در برگهٔ اصلی */
export type SmsBusy = "" | "activate" | "stop" | "regenerate" | "disable" | "savePanel" | "clearPanel" | "test";

export const EMPTY_RUNTIME: SmsGatewayRuntime = {
  running: false,
  configured: false,
  serverUrl: null,
  sentOk: 0,
  sentFailed: 0,
  lastPollAt: 0,
};

export function fmtRelative(iso: string | number | null): string {
  if (!iso) return "—";
  const diff = Date.now() - new Date(iso).getTime();
  const min = Math.floor(diff / 60000);
  if (min < 1) return "همین حالا";
  if (min < 60) return `${toFa(min)} دقیقه پیش`;
  const h = Math.floor(min / 60);
  if (h < 24) return `${toFa(h)} ساعت پیش`;
  return `${toFa(Math.floor(h / 24))} روز پیش`;
}
