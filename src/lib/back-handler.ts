// پشتهٔ دستگیره‌های بازگشت (LIFO) — دکمه بازگشت اندروید اولین پنل/دیالوگ باز را می‌بندد
// هر دستگیره true برمی‌گرداند یعنی «مصرف شد» و زنجیره متوقف می‌شود.

export type BackHandler = () => boolean;

const stack: BackHandler[] = [];

/** ثبت دستگیره برای نزدیک‌ترین پنل باز — خروجی: تابع حذف ثبت */
export function pushBackHandler(h: BackHandler): () => void {
  stack.push(h);
  return () => {
    const i = stack.indexOf(h);
    if (i >= 0) stack.splice(i, 1);
  };
}

/** اجرای نزدیک‌ترین دستگیرهٔ باز (آخرین ثبت‌شده). true یعنی توسط پنلی بسته شد */
export function handleBack(): boolean {
  while (stack.length > 0) {
    const h = stack[stack.length - 1];
    if (h()) return true;
    // دستگیره مصرف نکرد؛ اگر هنوز روی صراست، حذفش کن و برو سراغ بعدی
    if (stack[stack.length - 1] === h) stack.pop();
  }
  return false;
}
