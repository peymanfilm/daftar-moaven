// هوک ساعت زنده — تنها مرجع interval یک‌ثانیه‌ای (MeetingDetail/Home قبلاً هرکدام جدا داشتند)
import { useEffect, useState } from "react";

/** هر ثانیه Date.now() را برمی‌گرداند — برای شمارش معکوس و ساعت زنده */
export function useNow(intervalMs = 1000): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(t);
  }, [intervalMs]);
  return now;
}
