// هوک تاریخ زنده — Date object به‌جای timestamp
// برای کامپوننت‌هایی که نیاز به `new Date(now)` دارند (مثل deadlineInfo)
import { useEffect, useState } from "react";

/**
 * هر interval مشخص، یک Date object به‌روز برمی‌گرداند.
 * @param intervalMs فاصلهٔ به‌روزرسانی (پیش‌فرض: ۳۰ ثانیه)
 *
 * @example
 * // شمارشگر مهلت — هر ۳۰ ثانیه تازه می‌شود
 * const now = useLiveDate();
 *
 * @example
 * // شمارشگر سریع‌تر — هر ۱۵ ثانیه
 * const now = useLiveDate(15_000);
 */
export function useLiveDate(intervalMs = 30_000): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), intervalMs);
    return () => clearInterval(t);
  }, [intervalMs]);
  return now;
}
