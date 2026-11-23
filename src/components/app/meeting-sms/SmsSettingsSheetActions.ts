// کنش‌های درگاه پیامک روی همین گوشی — از SmsSettingsSheet جدا شده به‌صورت مکانیکی
// (فقط جابجایی کد): فعال‌سازی یک‌ضربه‌ای، توقف، بازتولید توکن و غیرفعال‌سازی کامل.
// وضعیت، واکشی و کنش‌های پنل/آزمایش/کپی توکن در برگهٔ اصلی می‌مانند.

import type { Dispatch, SetStateAction } from "react";
import { toast } from "sonner";
import { setSmsDevice, type SmsDeviceStatus } from "@/lib/endpoints";
import { errorMessage } from "@/lib/api";
import { SmsGateway, type SmsGatewayRuntime } from "@/lib/native-sms-gateway";
import { apiBase } from "@/lib/api-base";
import { EMPTY_RUNTIME, type SmsBusy } from "./SmsSettingsSheetMeta";

/** کنش‌های دستگاه — مثل تعریف درون‌تابع قبلی، در هر رندر با وضعیت فعلی ساخته می‌شود */
export function smsGatewayActions({
  runtime,
  setBusy,
  setStatus,
  setRuntime,
}: {
  runtime: SmsGatewayRuntime;
  setBusy: (busy: SmsBusy) => void;
  setStatus: Dispatch<SetStateAction<SmsDeviceStatus | null>>;
  setRuntime: Dispatch<SetStateAction<SmsGatewayRuntime>>;
}) {
  /** فعال‌سازی یک‌ضربه‌ای روی همین گوشی — تمام تنظیمات خودکار انجام می‌شود */
  const activateHere = async () => {
    setBusy("activate");
    try {
      // ۱) سرور: فعال‌سازی پل دستگاه + گرفتن توکن
      const s = await setSmsDevice("enable");
      setStatus(s);
      const token = s.deviceToken;
      if (!token) throw new Error("توکن دستگاه دریافت نشد");

      // ۲) مجوز ارسال پیامک (اندروید فقط با رضایت کاربر)
      let sms = (await SmsGateway.checkPermissions()).sms;
      if (sms !== "granted") {
        sms = (await SmsGateway.requestPermissions()).sms;
      }
      if (sms !== "granted") {
        toast.error("اجازهٔ ارسال پیامک داده نشد", {
          description: "از تنظیمات اندروید ← کارساز ← مجوزها، اجازهٔ SMS را فعال کنید.",
        });
        return;
      }

      // ۳) آدرس سرور (داخل APK از زمان بیلد درج شده است)
      const serverUrl = apiBase();
      if (!serverUrl) throw new Error("آدرس سرور در برنامه تنظیم نشده است");

      // ۴) شروع سرویس پیش‌زمینه — از این پس همه‌چیز خودکار است
      const r = await SmsGateway.start({ serverUrl, token });
      setRuntime(r);
      toast.success("درگاه پیامک روی این گوشی فعال شد", {
        description: "پیامک‌ها با سیم‌کارت همین گوشی ارسال می‌شود — حتی وقتی برنامه بسته است.",
      });
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setBusy("");
    }
  };

  /** توقف فقط روی این گوشی — توکن سرور سر جایش می‌ماند */
  const stopHere = async () => {
    setBusy("stop");
    try {
      const r = await SmsGateway.stop({ clear: false });
      setRuntime(r);
      toast.info("ارسال روی این گوشی متوقف شد", {
        description: "پل دستگاه در سرور فعال مانده — با فعال‌سازی دوباره ادامه می‌دهید.",
      });
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setBusy("");
    }
  };

  /** بازتولید توکن — سرویس همین گوشی خودکار با توکن جدید راه می‌افتد */
  const regenerate = async () => {
    if (!window.confirm("توکن جدید ساخته شود؟ دستگاه‌های دیگر با توکن قبلی از کار می‌افتند.")) return;
    setBusy("regenerate");
    try {
      const s = await setSmsDevice("regenerate");
      setStatus(s);
      const token = s.deviceToken;
      const serverUrl = apiBase();
      if (token && serverUrl && runtime.configured) {
        // راه‌اندازی مجدد با توکن تازه — بدون دخالت کاربر
        const r = await SmsGateway.start({ serverUrl, token });
        setRuntime(r);
      }
      toast.success("توکن جدید ساخته شد");
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setBusy("");
    }
  };

  /** غیرفعال‌سازی کامل: پاک کردن پیکربندی گوشی + خاموش کردن پل در سرور */
  const disableAll = async () => {
    if (!window.confirm("پل دستگاه کاملاً غیرفعال شود؟ پیامک‌های در صف تا اتصال دستگاه بعدی می‌مانند.")) return;
    setBusy("disable");
    try {
      try {
        await SmsGateway.stop({ clear: true });
      } catch {
        /* سرویس ممکن است از قبل مرده باشد */
      }
      setRuntime(EMPTY_RUNTIME);
      const s = await setSmsDevice("disable");
      setStatus(s);
      toast.success("پل دستگاه غیرفعال شد");
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setBusy("");
    }
  };

  return { activateHere, stopHere, regenerate, disableAll };
}
