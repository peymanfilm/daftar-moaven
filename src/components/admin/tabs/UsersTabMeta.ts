// ثابت‌های تب کاربران — از UsersTab جدا شده (انتقال صرف، بدون تغییر منطق)

import type { ServerRole } from "@/lib/endpoints";

export const ROLES: ServerRole[] = ["boss", "director", "expert", "secretary"];

/** رنگ‌های پیشنهادی آواتار — تخت و سازمانی (هم‌راستا با دادهٔ موجود) */
export const COLORS = ["#0f766e", "#0f766e", "#7c3aed", "#be185d", "#dc2626", "#4f46e5", "#d97706"];
