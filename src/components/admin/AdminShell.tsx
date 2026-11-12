"use client";

// پوستهٔ پنل مدیریت — محافظت مسیر + چیدمان دسکتاپ (Flat، توکن‌محور، RTL)
//
// • بدون ورود یا با نقش غیرمجاز → صفحهٔ ورود پنل
// • ناوبری کناری در RTL با تب‌های مدیریتی
// • حالت تیره/روشن هم‌راستا با تنظیمات دفتر

import { useCallback, useEffect, useState } from "react";
import {
  House,
  LayoutDashboard,
  Users,
  BookUser,
  CalendarDays,
  CalendarRange,
  ClipboardList,
  ListChecks,
  Plane,
  Bell,
  MapPin,
  Settings2,
  BarChart3,
  ShieldCheck,
  LogOut,
  RefreshCw,
  Sun,
  Moon,
  Menu,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { fetchMe, logoutSession, type ServerUser } from "@/lib/endpoints";
import { AdminLogin } from "./AdminLogin";
import { HomeTab } from "./tabs/HomeTab";
import { DashboardTab } from "./tabs/DashboardTab";
import { UsersTab } from "./tabs/UsersTab";
import { MeetingsTab } from "./tabs/MeetingsTab";
import { CalendarTab } from "./tabs/CalendarTab";
import { AssignmentsTab } from "./tabs/AssignmentsTab";
import { FollowUpsTab } from "./tabs/FollowUpsTab";
import { MissionsTab } from "./tabs/MissionsTab";
import { NotificationsTab } from "./tabs/NotificationsTab";
import { LocationsTab } from "./tabs/LocationsTab";
import { ContactsTab } from "./tabs/ContactsTab";
import { SettingsTab } from "./tabs/SettingsTab";
import { ReportsTab } from "./tabs/ReportsTab";
import { AccessTab } from "./tabs/AccessTab";

export type AdminTabKey =
  | "home"
  | "dashboard"
  | "users"
  | "contacts"
  | "meetings"
  | "calendar"
  | "assignments"
  | "followups"
  | "missions"
  | "notifications"
  | "locations"
  | "settings"
  | "reports"
  | "access";

type NavItem = { key: AdminTabKey; label: string; icon: React.ElementType };
type NavGroup = { title: string; items: NavItem[] };

const NAV_GROUPS: NavGroup[] = [
  {
    title: "عملیات",
    items: [
      { key: "home", label: "صفحه اصلی", icon: House },
      { key: "dashboard", label: "داشبورد", icon: LayoutDashboard },
      { key: "meetings", label: "رویدادها", icon: CalendarDays },
      { key: "calendar", label: "تقویم", icon: CalendarRange },
      { key: "assignments", label: "تکالیف", icon: ClipboardList },
      { key: "followups", label: "پیگیری‌ها", icon: ListChecks },
      { key: "missions", label: "ماموریت‌ها", icon: Plane },
    ],
  },
  {
    title: "سازمان",
    items: [
      { key: "users", label: "کاربران", icon: Users },
      { key: "contacts", label: "مخاطبین", icon: BookUser },
      { key: "locations", label: "مکان‌ها و اتاق‌ها", icon: MapPin },
    ],
  },
  {
    title: "سامانه",
    items: [
      { key: "notifications", label: "اعلان‌ها", icon: Bell },
      { key: "settings", label: "تنظیمات", icon: Settings2 },
      // فقط برای معاون رندر می‌شود (فیلتر در NavList) — منوی داینامیک کامل در مرحلهٔ بعد
      { key: "access", label: "کنترل دسترسی", icon: ShieldCheck },
    ],
  },
];

const NAV: NavItem[] = NAV_GROUPS.flatMap((g) => g.items);

export const ROLE_LABEL: Record<string, string> = {
  boss: "رئیس",
  director: "مدیرکل",
  expert: "کارشناس",
  secretary: "مسئول دفتر",
};

const TAB_KEYS = new Set<string>(NAV.flatMap((n) => [n.key]));

function readTabFromUrl(): AdminTabKey {
  try {
    const t = new URLSearchParams(window.location.search).get("tab");
    if (t && TAB_KEYS.has(t)) return t as AdminTabKey;
  } catch {
    /* SSR/محیط بدون window */
  }
  return "home";
}

export function AdminShell() {
  const [me, setMe] = useState<ServerUser | null>(null);
  const [checking, setChecking] = useState(true);
  // تب فعال با URL همگام است — لینک مستقیم (?tab=meetings) و دکمهٔ بازگشت کار می‌کنند
  const [tab, setTabState] = useState<AdminTabKey>(() => readTabFromUrl());
  const [navOpen, setNavOpen] = useState(false);
  const [theme, setTheme] = useState<"dark" | "light">("dark");

  const setTab = useCallback((next: AdminTabKey) => {
    setTabState(next);
    try {
      const url = next === "home" ? "/admin" : `/admin?tab=${next}`;
      window.history.pushState({ tab: next }, "", url);
    } catch {
      /* محیط بدون history */
    }
  }, []);

  // دکمهٔ بازگشت مرورگر/اندروید — تب قبلی بازیابی شود
  useEffect(() => {
    const onPop = (e: PopStateEvent) => {
      const t = readTabFromUrl();
      setTabState(t);
      void e;
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  // ---- بازیابی نشست موجود (ورود اپ موبایل معتبر است) ----
  useEffect(() => {
    let alive = true;
    void (async () => {
      try {
        const user = await fetchMe();
        if (!alive) return;
        if (user && (user.userRole === "boss" || user.userRole === "secretary")) {
          setMe(user);
        }
      } catch {
        /* بدون نشست — صفحهٔ ورود نمایش داده می‌شود */
      } finally {
        if (alive) setChecking(false);
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  // ---- اعمال تم روی ریشهٔ سند (پنل هم RTL و هم‌تم اپ است) ----
  useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark");
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", theme === "dark" ? "#0a0b0c" : "#f5f5f4");
  }, [theme]);

  const logout = useCallback(async () => {
    try {
      await logoutSession();
    } catch {
      /* حتی با خطای سرور، حالت محلی پاک می‌شود */
    }
    setMe(null);
    toast.success("از پنل خارج شدید");
  }, []);

  if (checking) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-cbg-deep" dir="rtl">
        <div className="flex flex-col items-center gap-3 text-cmuted">
          <RefreshCw size={26} className="animate-spin" />
          <p className="text-[14px] font-bold">در حال بررسی دسترسی...</p>
        </div>
      </div>
    );
  }

  if (!me) return <AdminLogin onLoggedIn={setMe} />;

  return (
    <div className="flex min-h-dvh bg-cbg-deep" dir="rtl">
      <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col border-l border-cborder bg-ccard lg:flex">
        <BrandBlock />
        <NavList tab={tab} onSelect={setTab} isBoss={me.userRole === "boss"} />
        <UserFooter
          me={me}
          theme={theme}
          onToggleTheme={() => setTheme((t) => (t === "dark" ? "light" : "dark"))}
          onLogout={logout}
        />
      </aside>

      {navOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-black/60" onClick={() => setNavOpen(false)} />
          <aside className="absolute right-0 top-0 flex h-full w-64 flex-col border-l border-cborder bg-ccard">
            <div className="flex items-center justify-between border-b border-cborder px-4 py-3">
              <span className="text-[15px] font-extrabold">پنل مدیریت</span>
              <button
                onClick={() => setNavOpen(false)}
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-cborder bg-ccard2 text-cmuted"
                aria-label="بستن منو"
              >
                <X size={15} />
              </button>
            </div>
            <NavList
              tab={tab}
              isBoss={me.userRole === "boss"}
              onSelect={(t) => {
                setTab(t);
                setNavOpen(false);
              }}
            />
            <UserFooter
              me={me}
              theme={theme}
              onToggleTheme={() => setTheme((t) => (t === "dark" ? "light" : "dark"))}
              onLogout={logout}
            />
          </aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <AdminTopBar tab={tab} me={me} onOpenNav={() => setNavOpen(true)} />
        <main className="slim-scroll flex-1 overflow-y-auto p-4">
          <TabBody tab={tab} me={me} onNavigate={setTab} />
        </main>
      </div>
    </div>
  );
}

function TabBody({
  tab,
  me,
  onNavigate,
}: {
  tab: AdminTabKey;
  me: ServerUser;
  onNavigate: (t: AdminTabKey) => void;
}) {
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
      return <MeetingsTab />;
    case "calendar":
      return <CalendarTab />;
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
    case "access":
      return <AccessTab me={me} />;
    case "settings":
      return <SettingsTab />;
    default:
      return null;
  }
}

function AdminTopBar({
  tab,
  me,
  onOpenNav,
}: {
  tab: AdminTabKey;
  me: ServerUser;
  onOpenNav: () => void;
}) {
  const title = NAV.find((n) => n.key === tab)?.label ?? "";
  return (
    <header className="sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-cborder bg-ccard/95 px-4 py-3 backdrop-blur">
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
    </header>
  );
}

function BrandBlock() {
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

function NavList({
  tab,
  onSelect,
  isBoss,
}: {
  tab: AdminTabKey;
  onSelect: (t: AdminTabKey) => void;
  isBoss: boolean;
}) {
  // تب «کنترل دسترسی» فقط برای معاون — منوی داینامیک کامل بر اساس مجوزها در مرحلهٔ بعد
  const groups = isBoss ? NAV_GROUPS : NAV_GROUPS.map((g) => ({ ...g, items: g.items.filter((i) => i.key !== "access") }));
  return (
    <nav className="slim-scroll min-h-0 flex-1 overflow-y-auto px-3 py-3" aria-label="ناوبری پنل">
      {groups.map((group) => (
        <div key={group.title} className="mb-3 last:mb-0">
          <p className="mb-1 px-2 text-[11.5px] font-bold tracking-wide text-cmuted">{group.title}</p>
          <div className="space-y-0.5">
            {group.items.map((item) => {
              const Icon = item.icon;
              const active = tab === item.key;
              return (
                <button
                  key={item.key}
                  onClick={() => onSelect(item.key)}
                  aria-current={active ? "page" : undefined}
                  className={`relative flex min-h-[38px] w-full cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2 text-[14px] font-bold transition-colors ${
                    active ? "bg-cprimary-soft text-cprimary" : "text-csoft hover:bg-ccard2 hover:text-ctext"
                  }`}
                >
                  {active && <span className="absolute inset-y-1 right-0 w-[2px] rounded-full bg-cprimary" aria-hidden />}
                  <Icon size={16} strokeWidth={active ? 2.2 : 1.8} aria-hidden />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      ))}
    </nav>
  );
}

function UserFooter({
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
