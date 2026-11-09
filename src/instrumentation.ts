// instrumentation — راه‌اندازی زیرساخت سمت سرور هنگام بوت
//
// زمان‌بند پیامک (یادآوری‌های زمان‌بندی‌شده) اینجا فعال می‌شود تا ارسال
// یادآوری‌ها به باز بودن مرورگر یا روشن بودن گوشی وابسته نباشد.
// در حالت استاتیک (خروجی اندروید) سروری وجود ندارد و این فایل اجرا نمی‌شود.

export async function register(): Promise<void> {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  // حالت بیلد/خروجی استاتیک بدون سرور: زمان‌بند لازم نیست
  if (process.env.STATIC_EXPORT === "1") return;

  try {
    const { startSmsScheduler } = await import("./server/services/meeting-sms");
    startSmsScheduler();
  } catch (error) {
    console.error("[instrumentation] راه‌اندازی زمان‌بند پیامک ناموفق بود:", error);
  }
}
