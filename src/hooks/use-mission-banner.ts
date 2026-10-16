// انتخاب نزدیک‌ترین ماموریت جاری یا پیش‌رو برای بنر وضعیت — استخراج از HomeScreen
import { useMemo } from "react";
import type { Mission } from "@/lib/types";
import { dateToKey } from "@/lib/jalali";

export function useMissionBanner(missions: Mission[]): Mission | undefined {
  const todayKey = dateToKey(new Date());
  return useMemo(() => {
    return (
      [...missions]
        .filter((m) => !m.closed && m.endDateKey >= todayKey)
        .sort((a, b) => {
          const ao = a.startDateKey <= todayKey ? 0 : 1;
          const bo = b.startDateKey <= todayKey ? 0 : 1;
          return ao !== bo ? ao - bo : a.startDateKey.localeCompare(b.startDateKey);
        })[0] ?? undefined
    );
  }, [missions, todayKey]);
}
