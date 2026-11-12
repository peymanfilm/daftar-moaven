// انتخاب مقصد پس از ورود در نسخهٔ وب
//
// کاربر با مجوز منو (فاز ۳) در مرورگر دسکتاپ به پنل مدیریت می‌رود؛ در اپ
// اندروید و در عرض‌های موبایل، همان پوستهٔ موبایل میزبان می‌ماند.

import { isNative } from "./native";
import { PANEL_PERMISSIONS, hasAnyPerm } from "./menu-registry";

/** آیا این کاربر باید پس از ورود به /admin هدایت شود؟ — مجوزمحور، نه نقش‌محور */
export function shouldEnterAdminPanel(
  me: { userRole?: string; permissions?: string[] } | null | undefined,
): boolean {
  if (typeof window === "undefined") return false;
  if (!hasAnyPerm(me?.permissions, PANEL_PERMISSIONS)) return false;
  if (isNative()) return false;
  return window.matchMedia("(min-width: 1024px)").matches;
}
