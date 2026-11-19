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
  TrendingUp,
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
import { AssignmentsTab } from "./tabs/AssignmentsTab";
import { FollowUpsTab } from "./tabs/FollowUpsTab";
import { MissionsTab } from "./tabs/MissionsTab";
import { NotificationsTab } from "./tabs/NotificationsTab";
import { LocationsTab } from "./tabs/LocationsTab";
import { ContactsTab } from "./tabs/ContactsTab";
import { SettingsTab } from "./tabs/SettingsTab";
import { ReportsTab } from "./tabs/ReportsTab";
import { StatisticsTab } from "./tabs/StatisticsTab";
import { AccessTab, EffectiveDialog } from "./tabs/AccessTab";
import { AdminCard } from "./ui";
import {
  MENU_GROUP_LABEL,
  MENU_ITEMS,
  canEnterAdminPanel,
  hasAnyPerm,
  menuItemAllowed,
  menuItemById,
  visibleMenuItems,
  type MenuItemDef,
} from "@/lib/menu-registry";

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
  | "statistics"
  | "access";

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

/** فقط تب‌های معتبر رجیستری در URL پذیرفته می‌شوند */
const WEB_TAB_IDS = new Set<string>(
  MENU_ITEMS.filter((i) => i.web?.tab).map((i) => i.web!.tab as string),
);

function readTabFromUrl(): AdminTabKey {
  try {
    const t = new URLSearchParams(window.location.search).get("tab");
    if (t && WEB_TAB_IDS.has(t)) return t as AdminTabKey;
  } catch {
    /* SSR/محیط بدون window */
  }
  return "home";
}

export const ROLE_LABEL: Record<string, string> = {
  boss: "رئیس",
  director: "مدیرکل",
  expert: "کارشناس",
  secretary: "مسئول دفتر",
};

export function AdminShell() {
  const [me, setMe] = useState<ServerUser | null>(null);
  const [checking, setChecking] = useState(true);
  // تب فعال با URL همگام است — لینک مستقیم (?tab=meetings) و دکمهٔ بازگشت کار می‌کنند
  const [tab, setTabState] = useState<AdminTabKey>(() => readTabFromUrl());
  const [navOpen, setNavOpen] = useState(false);
  const [theme, setTheme] = useState<"dark" | "light">("dark");
  const [myAccessOpen, setMyAccessOpen] = useState(false);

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
  // شرط ورود: حداقل یک مجوز منو — مجوزمحور، نه نقش‌محور. fail-closed: بدون
  // مجوز، پنل کامل نشان داده نمی‌شود.
  useEffect(() => {
    let alive = true;
    void (async () => {
      try {
        const user = await fetchMe();
        if (!alive) return;
        if (user && canEnterAdminPanel(user.permissions)) {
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

  // ---- نوسازی مجوزها در نشست باز (فاز ۳) ----
  // پس از تغییر نقش/مجوز توسط معاون یا بازگشت به برنامه، مجوزهای کلاینت تازه
  // می‌شود؛ تب بدون مجوز → پانل «دسترسی ندارید» و دادهٔ حساس با unmount پاک
  // می‌شود. خطای دریافت مجوز → وضعیت فعلی حفظ ولی هیچ مجوزی اضافه نمی‌شود.
  const refreshMe = useCallback(async () => {
    try {
      const user = await fetchMe();
      if (user && canEnterAdminPanel(user.permissions)) setMe(user);
      else setMe(null); // نشست باطل یا مجوزها صفر شده — به ورود/عدم دسترسی امن می‌رود
    } catch {
      /* خطای شبکه: وضعیت فعلی (بسته) حفظ می‌شود — fail-closed */
    }
  }, []);

  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === "visible") void refreshMe();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [refreshMe]);

  const setTab = useCallback(
    (next: AdminTabKey) => {
      setTabState(next);
      void refreshMe();
      try {
        const url = next === "home" ? "/admin" : `/admin?tab=${next}`;
        window.history.pushState({ tab: next }, "", url);
      } catch {
        /* محیط بدون history */
      }
    },
    [refreshMe],
  );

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

  // کاربر واردشده اما بدون هیچ مجوز منو — بسته و امن، بدون حلقهٔ هدایت
  if (!canEnterAdminPanel(me.permissions)) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-cbg-deep px-4" dir="rtl">
        <div className="max-w-md rounded-2xl border border-cborder bg-ccard p-8 text-center">
          <ShieldCheck size={30} className="mx-auto text-cmuted" />
          <p className="mt-3 text-[16px] font-extrabold text-ctext">دسترسی ندارید</p>
          <p className="mt-2 text-[13px] font-semibold leading-6 text-cmuted">
            حساب شما فعال است اما هیچ مجوز سازمانی فعالی برای نقش شما ثبت نشده است.
            برای تعیین نقش با معاون تماس بگیرید.
          </p>
          <button
            onClick={() => void logout()}
            className="mt-4 rounded-xl border border-cdanger/40 bg-cdanger/10 px-4 py-2 text-[13.5px] font-bold text-cdanger"
          >
            خروج از حساب
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-dvh bg-cbg-deep" dir="rtl">
      <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col border-l border-cborder bg-ccard lg:flex">
        <BrandBlock />
        <NavList
          tab={tab}
          onSelect={setTab}
          permissions={me.permissions ?? []}
          onOpenMyAccess={() => setMyAccessOpen(true)}
        />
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
              permissions={me.permissions ?? []}
              onOpenMyAccess={() => setMyAccessOpen(true)}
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
        <main className="slim-scroll flex-1 overflow-y-auto">
          {/* کانتینر مرکزی wide-first — عرض ثابت ۱۴۰۰ و حاشیهٔ متقارن روی مانیتورهای کشیده */}
          <div className="mx-auto w-full max-w-[1400px] p-4 sm:px-6 lg:px-8 2xl:px-12">
            <TabBody tab={tab} me={me} onNavigate={setTab} />
          </div>
        </main>
      </div>

      {/* «دسترسی‌های من» — خروجی مستقیم policy engine سرور */}
      {myAccessOpen && <EffectiveDialog name={me.name} onClose={() => setMyAccessOpen(false)} />}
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

function AdminTopBar({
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
