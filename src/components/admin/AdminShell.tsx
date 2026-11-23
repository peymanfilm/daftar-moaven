"use client";

// پوستهٔ پنل مدیریت — محافظت مسیر + چیدمان دسکتاپ (Flat، توکن‌محور، RTL)
//
// • بدون ورود یا با نقش غیرمجاز → صفحهٔ ورود پنل
// • ناوبری کناری در RTL با تب‌های مدیریتی
// • حالت تیره/روشن هم‌راستا با تنظیمات دفتر

import { useCallback, useEffect, useState } from "react";
import { RefreshCw, ShieldCheck, X } from "lucide-react";
import { toast } from "sonner";
import { fetchMe, logoutSession, type ServerUser } from "@/lib/endpoints";
import { MENU_ITEMS, canEnterAdminPanel } from "@/lib/menu-registry";
import { AdminTopBar, BrandBlock, NavList, UserFooter } from "./AdminShellChrome";
import { TabBody } from "./AdminShellTabs";
import { EffectiveDialog } from "./tabs/AccessTab";

export { ROLE_LABEL } from "./AdminShellChrome";

/** هدایت به تنها صفحهٔ ورود سامانه — پس از ورود، کاربر مجاز دوباره اینجا برمی‌گردد */
function RedirectToLogin() {
  useEffect(() => {
    window.location.replace("/");
  }, []);
  return (
    <div className="flex min-h-dvh items-center justify-center bg-cbg-deep" dir="rtl">
      <div className="flex flex-col items-center gap-3 text-cmuted">
        <RefreshCw size={26} className="animate-spin" />
        <p className="text-[14px] font-bold">در حال هدایت به صفحهٔ ورود...</p>
      </div>
    </div>
  );
}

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

  // بدون نشست معتبر → هدایت به تنها صفحهٔ ورود سامانه (همان ورود اپ)
  if (!me) return <RedirectToLogin />;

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
