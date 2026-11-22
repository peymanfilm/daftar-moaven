"use client";

// بدنهٔ تب‌های پنل مدیریت — جدا شده از AdminShell (جابه‌جایی صرف کد)
// نگاشت کلید تب به کامپوننت تب + پیام «دسترسی ندارید» برای تب‌های بدون مجوز

import { ShieldCheck } from "lucide-react";
import type { AdminTabKey } from "./AdminShell";
import type { ServerUser } from "@/lib/endpoints";
import { menuItemAllowed, menuItemById } from "@/lib/menu-registry";
import { AdminCard } from "./ui";
import { HomeTab } from "./tabs/HomeTab";
import { DashboardTab } from "./tabs/DashboardTab";
import { UsersTab } from "./tabs/UsersTab";
import { MeetingsTab } from "./tabs/MeetingsTab";
import { AssignmentsTab } from "./tabs/AssignmentsTab";
import { FollowUpsTab } from "./tabs/FollowUpsTab";
import { MissionsTab } from "./tabs/MissionsTab";
import { NotificationsTab } from "./tabs/NotificationsTab";
import { LocationsTab } from "./tabs/LocationsTab";
import { ContactsTab } from "./tabs/ContactsTab";
import { SettingsTab } from "./tabs/SettingsTab";
import { ReportsTab } from "./tabs/ReportsTab";
import { StatisticsTab } from "./tabs/StatisticsTab";
import { AccessTab } from "./tabs/AccessTab";

export function TabBody({
  tab,
  me,
  onNavigate,
}: {
  tab: AdminTabKey;
  me: ServerUser;
  onNavigate: (t: AdminTabKey) => void;
}) {
  // محافظت مسیر سمت کلاینت — تایپ مستقیم URL محدودیت منو را دور نمی‌زند؛
  // کنترل اصلی و مستقل در API باقی می‌ماند و این فقط تجربهٔ کاربری است.
  const item = menuItemById(tab);
  if (item && item.web?.tab && !menuItemAllowed(item, me.permissions, "web")) {
    return (
      <AdminCard>
        <div className="p-8 text-center">
          <ShieldCheck size={28} className="mx-auto text-cmuted" />
          <p className="mt-2 text-[15px] font-extrabold text-ctext">دسترسی ندارید</p>
          <p className="mt-1.5 text-[13px] font-semibold leading-6 text-cmuted">
            بخش «{item.title}» برای نقش شما فعال نیست یا مجوز آن توسط معاون محدود شده است.
          </p>
          <p className="num mt-1 text-[12px] font-semibold text-cmuted">
            آخرین نوسازی مجوزها هنگام بازگشت به برنامه انجام می‌شود.
          </p>
        </div>
      </AdminCard>
    );
  }
  switch (tab) {
    case "home":
      return <HomeTab onNavigate={onNavigate} />;
    case "dashboard":
      return <DashboardTab onNavigate={onNavigate} />;
    case "users":
      return <UsersTab me={me} />;
    case "contacts":
      return <ContactsTab />;
    case "meetings":
      return <MeetingsTab me={me} />;
    case "calendar":
      return <MeetingsTab me={me} />;
    case "assignments":
      return <AssignmentsTab me={me} />;
    case "followups":
      return <FollowUpsTab />;
    case "missions":
      return <MissionsTab />;
    case "notifications":
      return <NotificationsTab />;
    case "locations":
      return <LocationsTab />;
    case "reports":
      return <ReportsTab />;
    case "statistics":
      return <StatisticsTab me={me} />;
    case "access":
      return <AccessTab me={me} />;
    case "settings":
      return <SettingsTab />;
    default:
      return null;
  }
}
