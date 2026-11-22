// کمکی‌های مشترک اسلایس‌ها — از store.ts جدا شده (طرح تقسیم، ردیف ۲۰)
import { toast } from "sonner";
import { errorMessage } from "../../api";
import type { AppState } from "./types";

/** به‌روزرسانی یک عضو در آرایه بر اساس id */
export function replaceById<T extends { id: string }>(list: T[], item: T): T[] {
  const index = list.findIndex((x) => x.id === item.id);
  if (index === -1) return [...list, item];
  return list.map((x) => (x.id === item.id ? item : x));
}

/** شناسهٔ موقت خوش‌بینانه — با پاسخ سرور جایگزین می‌شود */
let tempUid = 0;
export function tempId(prefix: string): string {
  tempUid += 1;
  return `${prefix}-temp-${Date.now()}-${tempUid}`;
}

/** نمایش خطا و علامت‌گذاری وضعیت همگام‌سازی */
export function reportError(error: unknown, set: (patch: Partial<AppState>) => void) {
  const message = errorMessage(error);
  set({ syncError: message, syncing: false });
  toast.error(message);
}
