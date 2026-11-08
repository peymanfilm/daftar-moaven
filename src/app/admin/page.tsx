// مسیر /admin — پنل مدیریت دفتر معاونت (وب، چیدمان دسکتاپ)
//
// این مسیر داخل همان پروژهٔ Next.js است و با همان احراز هویت سرور کار می‌کند؛
// فقط نقش‌های «رئیس» و «مسئول دفتر» به آن راه دارند (محافظت در AdminShell).

import type { Metadata } from "next";
import { AdminShell } from "@/components/admin/AdminShell";

export const metadata: Metadata = {
  title: "پنل مدیریت | کارساز",
  description: "پنل مدیریت کاربران، رویدادها، تکالیف، ماموریت‌ها و تنظیمات دفتر معاونت",
};

export default function AdminPage() {
  return <AdminShell />;
}
