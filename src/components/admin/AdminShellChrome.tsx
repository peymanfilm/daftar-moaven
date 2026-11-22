"use client";

// اجزای چیدمان پوستهٔ پنل مدیریت — جدا شده از AdminShell (جابه‌جایی صرف کد)
// شامل نگاشت آیکن رجیستری، برچسب نقش‌ها و بلوک‌های سربرگ/برند/ناوبری/پانویس کاربر

import type { AdminTabKey } from "./AdminShell";
import {
  BarChart3,
  Bell,
  BookUser,
  CalendarDays,
  CalendarRange,
  ClipboardList,
  House,
  LayoutDashboard,
  ListChecks,
  LogOut,
  MapPin,
  Menu,
  Moon,
  Plane,
  Settings2,
  ShieldCheck,
  Sun,
  TrendingUp,
  Users,
} from "lucide-react";
import type { ServerUser } from "@/lib/endpoints";
import { MENU_GROUP_LABEL, menuItemById, visibleMenuItems } from "@/lib/menu-registry";

/** نگاشت کلید آیکون رجیستری به آیکون‌های lucide — ناوبری از رجیستری می‌آید */
const MENU_ICON: Record<string, React.ElementType> = {
  house: House,
  dashboard: LayoutDashboard,
  meetings: CalendarDays,
  calendar: CalendarRange,
  assignments: ClipboardList,
  followups: ListChecks,
  missions: Plane,
  reports: BarChart3,
  statistics: TrendingUp,
  users: Users,
  contacts: BookUser,
  locations: MapPin,
  notifications: Bell,
  settings: Settings2,
  access: ShieldCheck,
  "my-access": ShieldCheck,
};

export const ROLE_LABEL: Record<string, string> = {
  boss: "رئیس",
  director: "مدیرکل",
  expert: "کارشناس",
  secretary: "مسئول دفتر",
};

export function AdminTopBar({
  tab,
  me,
  onOpenNav,
}: {
  tab: AdminTabKey;
  me: ServerUser;
  onOpenNav: () => void;
}) {
  const title = menuItemById(tab === "calendar" ? "meetings" : tab)?.title ?? "";
  return (
    <header className="sticky top-0 z-30 border-b border-cborder bg-ccard/95 backdrop-blur">
      {/* محتوای سربرگ هم‌تراز با کانتینر مرکزی محتوا */}
      <div className="mx-auto flex w-full max-w-[1400px] items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8 2xl:px-12">
        <div className="flex items-center gap-2.5">
        <button
          onClick={onOpenNav}
          className="flex h-9 w-9 items-center justify-center rounded-xl border border-cborder bg-ccard2 text-csoft lg:hidden"
          aria-label="باز کردن منو"
        >
          <Menu size={17} />
        </button>
        <div>
          <h1 className="text-[17px] font-extrabold">{title}</h1>
          <p className="text-[12.5px] text-cmuted">سامانهٔ کارساز — دفتر معاونت</p>
        </div>
      </div>
        <span className="hidden items-center gap-1.5 rounded-full border border-cborder bg-ccard2 px-3 py-1.5 text-[13px] font-bold text-csoft sm:inline-flex">
          {me.name} · {ROLE_LABEL[me.userRole]}
        </span>
      </div>
    </header>
  );
}

export function BrandBlock() {
  return (
    <div className="flex items-center gap-2.5 border-b border-cborder px-4 py-4">
      <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-cborder bg-ccard2 text-cprimary">
        <svg width="20" height="20" viewBox="0 0 128 128" aria-hidden>
          <rect x="38" y="66" width="12" height="26" rx="3" fill="currentColor" opacity=".8" />
          <rect x="56" y="54" width="12" height="38" rx="3" fill="currentColor" />
          <rect x="74" y="42" width="12" height="50" rx="3" fill="currentColor" opacity=".8" />
          <path
            d="M60 62 L76 80 L100 50"
            fill="none"
            stroke="currentColor"
            strokeWidth="9"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </span>
      <div className="min-w-0">
        <p className="truncate text-[15px] font-extrabold">پنل مدیریت</p>
        <p className="line-clamp-2 text-[12px] leading-[1.35] text-cmuted">دفتر معاونت اجرایی</p>
      </div>
    </div>
  );
}

export function NavList({
  tab,
  onSelect,
  permissions,
  onOpenMyAccess,
}: {
  tab: AdminTabKey;
  onSelect: (t: AdminTabKey) => void;
  permissions: string[];
  onOpenMyAccess: () => void;
}) {
  // منوی داینامیک — فقط آیتم‌های «مجاز و پیاده‌سازی‌شده» از رجیستری مرکزی؛
  // گروه خالی (بدون فرزند مجاز) مخفی می‌شود و ترتیب ثابت رجیستری حفظ است.
  const items = visibleMenuItems(permissions, "web").filter((item) => item.id !== "calendar");
  const groups = ["ops", "org", "sys"] as const;
  return (
    <nav className="slim-scroll min-h-0 flex-1 overflow-y-auto px-3 py-3" aria-label="ناوبری پنل">
      {groups.map((g) => {
        const groupItems = items.filter((i) => i.group === g && i.web?.tab);
        if (groupItems.length === 0) return null;
        return (
          <div key={g} className="mb-3 last:mb-0">
            <p className="mb-1 px-2 text-[11.5px] font-bold tracking-wide text-cmuted">{MENU_GROUP_LABEL[g]}</p>
            <div className="space-y-0.5">
              {groupItems.map((item) => {
                const Icon = MENU_ICON[item.icon] ?? House;
                const active = tab === item.web?.tab || (tab === "calendar" && item.id === "meetings");
                return (
                  <button
                    key={item.id}
                    onClick={() => onSelect(item.web!.tab as AdminTabKey)}
                    aria-current={active ? "page" : undefined}
                    className={`relative flex min-h-[38px] w-full cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2 text-[14px] font-bold transition-colors ${
                      active ? "bg-cprimary-soft text-cprimary" : "text-csoft hover:bg-ccard2 hover:text-ctext"
                    }`}
                  >
                    {active && <span className="absolute inset-y-1 right-0 w-[2px] rounded-full bg-cprimary" aria-hidden />}
                    <Icon size={16} strokeWidth={active ? 2.2 : 1.8} aria-hidden />
                    <span className="truncate">{item.title}</span>
                  </button>
                );
              })}
            </div>
          </div>
        );
      })}
      {/* «دسترسی‌های من» — صفحهٔ پایهٔ همهٔ کاربران احرازشده */}
      <div className="mt-2 border-t border-cborder pt-2">
        <button
          onClick={onOpenMyAccess}
          className="flex min-h-[38px] w-full cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2 text-[14px] font-bold text-csoft transition-colors hover:bg-ccard2 hover:text-ctext"
        >
          <ShieldCheck size={16} strokeWidth={1.8} aria-hidden />
          <span className="truncate">دسترسی‌های من</span>
        </button>
      </div>
    </nav>
  );
}

export function UserFooter({
  me,
  theme,
  onToggleTheme,
  onLogout,
}: {
  me: ServerUser;
  theme: "dark" | "light";
  onToggleTheme: () => void;
  onLogout: () => void;
}) {
  return (
    <div className="shrink-0 space-y-2 border-t border-cborder p-3">
      <div className="rounded-xl border border-cborder bg-ccard2 px-3 py-2.5">
        <p className="truncate text-[14px] font-extrabold">{me.name}</p>
        <p className="truncate text-[12px] text-cmuted">
          {me.roleTitle} · {ROLE_LABEL[me.userRole]}
        </p>
      </div>
      <div className="flex gap-2">
        <button
          onClick={onToggleTheme}
          className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-cborder bg-ccard2 px-3 py-2 text-[13.5px] font-bold text-csoft transition-colors hover:text-cprimary"
        >
          {theme === "dark" ? <Sun size={15} /> : <Moon size={15} />}
          {theme === "dark" ? "روشن" : "تیره"}
        </button>
        <button
          onClick={onLogout}
          className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-cdanger/40 bg-cdanger/10 px-3 py-2 text-[13.5px] font-bold text-cdanger transition-colors hover:bg-cdanger/15"
        >
          <LogOut size={15} />
          خروج
        </button>
      </div>
    </div>
  );
}
