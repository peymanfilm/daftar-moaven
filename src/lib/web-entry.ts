// انتخاب مقصد پس از ورود در نسخهٔ وب
//
// Managers (رئیس/مسئول دفتر) در مرورگر دسکتاپ به پنل مدیریت می‌روند؛ در اپ
// اندروید و در عرض‌های موبایل، همان پوستهٔ موبایل میزبان می‌ماند.

import { isNative } from "./native";

const PANEL_ROLES = new Set(["boss", "secretary"]);

/** آیا این کاربر باید پس از ورود به /admin هدایت شود؟ */
export function shouldEnterAdminPanel(userRole: string | undefined): boolean {
  if (typeof window === "undefined") return false;
  if (!userRole || !PANEL_ROLES.has(userRole)) return false;
  if (isNative()) return false;
  return window.matchMedia("(min-width: 1024px)").matches;
}
