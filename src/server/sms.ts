// دروازهٔ پیامک — لایهٔ نازک روی پنل پیامک سازمانی
//
// تا زمانی که SMS_PROVIDER_URL تنظیم نشده باشد، کد در کنسول سرور چاپ می‌شود
// (حالت توسعه). در پروداکشن فقط باید مقداردهی شود؛ قرارداد تابع ثابت است.

export interface SmsResult {
  sent: boolean;
  /** در حالت توسعه، کد برای نمایش/تست برگردانده می‌شود */
  devCode?: string;
  error?: string;
}

export function isSmsConfigured(): boolean {
  return Boolean(process.env.SMS_PROVIDER_URL?.trim());
}

/** ارسال کد یکبارمصرف به شمارهٔ همراه */
export async function sendOtpSms(phone: string, code: string): Promise<SmsResult> {
  const url = process.env.SMS_PROVIDER_URL?.trim();

  if (!url) {
    // حالت توسعه: بدون پنل پیامک، کد فقط در لاگ سرور دیده می‌شود
    console.info(`[sms:dev] کد یکبارمصرف ${phone} → ${code}`);
    return { sent: false, devCode: code };
  }

  try {
    const res = await fetch(url, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        ...(process.env.SMS_API_KEY ? { authorization: `Bearer ${process.env.SMS_API_KEY}` } : {}),
      },
      body: JSON.stringify({
        sender: process.env.SMS_SENDER ?? "",
        receptor: phone,
        message: `کد ورود شما به سامانه مدیریت زمان مدیران: ${code}`,
      }),
    });

    if (!res.ok) {
      return { sent: false, error: `پنل پیامک پاسخ ${res.status} داد` };
    }
    return { sent: true };
  } catch (error) {
    return { sent: false, error: error instanceof Error ? error.message : "خطای نامشخص" };
  }
}
