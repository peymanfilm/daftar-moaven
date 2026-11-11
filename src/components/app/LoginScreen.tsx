"use client";

// صفحه ۱: ورود و امنیت سازمانی
// ورود با «نام کاربری» و «رمز عبور سازمانی».
// ورود با کد یکبارمصرف پیامکی برای فازهای بعدی (اتصال پنل پیامک) نگه داشته شده
// است و در UI فعلی نمایش داده نمی‌شود.

import { useState } from "react";
import {
  AlertCircle,
  Fingerprint,
  Eye,
  EyeOff,
  Lock,
  User,
  LogIn,
  ShieldCheck,
  Loader2,
} from "lucide-react";
import { toast } from "sonner";
import { useApp } from "@/lib/store";
import { errorMessage } from "@/lib/api";
import { LoginDecor } from "./PhoneFrame";
import { shouldEnterAdminPanel } from "@/lib/web-entry";

function Logo({ size = 84 }: { size?: number }) {
  // لوگوی تخت — بدون گرادیان (رنگ‌های تخت سازمانی)
  return (
    <svg width={size} height={size} viewBox="0 0 128 128" aria-hidden>
      <rect x="8" y="8" width="112" height="112" rx="28" fill="#0f766e" opacity="0.14" />
      <rect x="38" y="66" width="12" height="26" rx="3" fill="#5ea2ff" />
      <rect x="56" y="54" width="12" height="38" rx="3" fill="#0f766e" />
      <rect x="74" y="42" width="12" height="50" rx="3" fill="#5ea2ff" />
      <path
        d="M60 62 L76 80 L100 50"
        fill="none"
        stroke="#ffffff"
        strokeWidth="9"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M30 44 L46 30 L64 52"
        fill="none"
        stroke="#8fc0ff"
        strokeWidth="7"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function LoginScreen() {
  const login = useApp((s) => s.login);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showSecret, setShowSecret] = useState(false);
  const [busy, setBusy] = useState(false);
  // خطای درون‌فرمی (role="alert") — جایگزین توستِ تنها برای پیام‌های اعتبارسنجی و ورود
  const [error, setError] = useState<string | null>(null);

  const isDev = process.env.NODE_ENV === "development";
  const devQuickLoginEnabled = process.env.NEXT_PUBLIC_DEV_QUICK_LOGIN === "true";
  const devUser = process.env.NEXT_PUBLIC_DEV_USER ?? "";
  const devPass = process.env.NEXT_PUBLIC_DEV_PASS ?? "";

  const devQuickLogin = () => {
    if (!isDev || !devQuickLoginEnabled) return;
    if (!devUser || !devPass) {
      toast.error("توسعه: NEXT_PUBLIC_DEV_USER و NEXT_PUBLIC_DEV_PASS را در .env تنظیم کنید");
      return;
    }
    void doLogin({ username: devUser, password: devPass });
  };
  const submit = () => {
    setError(null);
    const u = username.trim().toLowerCase();
    if (u.length < 3) {
      setError("نام کاربری سازمانی خود را وارد کنید.");
      return;
    }
    if (password.length < 4) {
      setError("رمز عبور سازمانی حداقل ۴ کاراکتر است.");
      return;
    }
    void doLogin({ username: u, password });
  };

  const doLogin = async (input: { username: string; password: string }) => {
    setBusy(true);
    setError(null);
    try {
      await login(input);
      // مدیران در مرورگر دسکتاپ مستقیم وارد پنل مدیریت می‌شوند
      const role = useApp.getState().me?.userRole;
      if (shouldEnterAdminPanel(role)) {
        window.location.replace("/admin");
        return;
      }
      toast.success("ورود با موفقیت انجام شد", { description: "کارساز امروز شما آماده است." });
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const biometric = () => {
    toast.info("ورود بیومتریک هنوز فعال نشده است", {
      description: "پس از استقرار روی اندروید، اثر انگشت فعال می‌شود.",
    });
  };

  return (
    // صفحهٔ ورود: بدون overflow-hidden تا با باز شدن صفحه‌کلید موبایل،
    // ستون محتوا بتواند اسکرول شود و فیلدها/دکمهٔ ورود از دسترس خارج نشوند.
    <div className="relative flex min-h-dvh flex-col bg-cbg" dir="rtl">
      <LoginDecor />

      {/* ستون محتوا: در موبایل با حاشیهٔ امن و در دسکتاپ وسط‌چین */}
      <div className="relative z-10 flex w-full flex-1 flex-col justify-center px-4 py-8 sm:px-6">
        {/* هدر برند */}
        <div className="flex flex-col items-center pb-6">
          <div className="ring-pulse rounded-[1.6rem]">
            <img
              src="/logo.png"
              alt="لوگوی کارساز"
              width={84}
              height={84}
              className="h-[84px] w-[84px] object-contain"
            />
          </div>
          <h1 className="mt-3 text-[25px] font-extrabold text-ctext">کارساز</h1>
          <p className="mt-1.5 text-[14.5px] text-cmuted">برنامه‌ریزی هوشمند، بهره‌وری بیشتر</p>
        </div>

        {/* کارت ورود — حداکثر ۴۲۰px و وسط‌چین */}
        <div className="glass-card mx-auto w-full max-w-[420px] rounded-2xl px-5 py-6">
          <h2 className="text-center text-[17.5px] font-bold">ورود به سامانه</h2>
          <p className="mt-1.5 text-center text-[13.5px] leading-5 text-cmuted">
            برای ادامه، نام کاربری و رمز عبور سازمانی خود را وارد کنید
          </p>

          <form
            className="mt-5"
            onSubmit={(e) => {
              e.preventDefault();
              submit();
            }}
          >
            {/* نام کاربری */}
            <label htmlFor="login-username" className="mb-1.5 block text-[13.5px] font-bold text-csoft">
              نام کاربری
            </label>
            <div
              dir="ltr"
              className="flex items-center gap-2 rounded-xl border border-cborder bg-ccard2 px-3.5 py-3 transition-colors focus-within:border-cprimary focus-within:outline focus-within:outline-2 focus-within:outline-offset-1 focus-within:outline-cprimary/35"
            >
              <User size={18} className="shrink-0 text-cmuted" />
              <input
                id="login-username"
                name="username"
                dir="ltr"
                autoComplete="username"
                autoCapitalize="none"
                spellCheck={false}
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="w-full min-w-0 bg-transparent text-left text-[17px] font-semibold text-ctext outline-none"
                aria-label="نام کاربری"
              />
            </div>

            {/* رمز عبور */}
            <label
              htmlFor="login-password"
              className="mt-4 mb-1.5 block text-[13.5px] font-bold text-csoft"
            >
              رمز عبور
            </label>
            <div
              dir="ltr"
              className="flex items-center gap-2 rounded-xl border border-cborder bg-ccard2 px-3.5 py-3 transition-colors focus-within:border-cprimary focus-within:outline focus-within:outline-2 focus-within:outline-offset-1 focus-within:outline-cprimary/35"
            >
              <Lock size={18} className="shrink-0 text-cmuted" />
              <input
                id="login-password"
                name="password"
                type={showSecret ? "text" : "password"}
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full min-w-0 bg-transparent text-left text-[16px] font-semibold text-ctext outline-none"
                aria-label="رمز عبور"
              />
              <button
                type="button"
                onClick={() => setShowSecret((v) => !v)}
                aria-label={showSecret ? "پنهان کردن رمز" : "نمایش رمز"}
                className="-my-1 -mr-1.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-cmuted transition-colors hover:text-csoft"
              >
                {showSecret ? <EyeOff size={17} /> : <Eye size={17} />}
              </button>
            </div>

            {/* پیام خطا — درون‌فرمی و اعلام‌شده برای صفحه‌خوان */}
            {error && (
              <p
                role="alert"
                className="mt-4 flex items-start gap-1.5 rounded-xl border border-cdanger/40 bg-cdanger/10 px-3 py-2 text-[13.5px] font-bold leading-5 text-cdanger"
              >
                <AlertCircle size={14} className="mt-0.5 shrink-0" />
                <span>{error}</span>
              </p>
            )}

            {/* دکمه ورود */}
            <button
              type="submit"
              disabled={busy}
              className="mt-5 flex w-full items-center justify-center gap-2.5 rounded-xl bg-cprimary py-3.5 text-[17px] font-bold text-white transition-transform active:scale-[0.98] disabled:opacity-60"
            >
              {busy ? (
                <Loader2 size={18} className="order-first animate-spin" />
              ) : (
                <LogIn size={18} className="order-first" />
              )}
              {busy ? "در حال ورود..." : "ورود"}
            </button>
          </form>

          {isDev && devQuickLoginEnabled && (
            <button
              type="button"
              onClick={devQuickLogin}
              disabled={busy}
              className="mt-3 flex w-full items-center justify-center gap-2.5 rounded-xl border border-cborder bg-ccard2 py-3 text-[15px] font-bold text-csoft transition-colors hover:border-cprimary/60 hover:text-cprimary disabled:opacity-60"
            >
              {busy ? <Loader2 size={16} className="animate-spin" /> : <LogIn size={16} />}
              ورود سریع (توسعه)
            </button>
          )}
          <div className="my-5 flex items-center gap-3 text-[13px] text-cmuted">
            <span className="h-px flex-1 bg-cborder" />
            یا
            <span className="h-px flex-1 bg-cborder" />
          </div>

          {/* ورود بیومتریک — منطق دست‌نخورده */}
          <button
            type="button"
            onClick={biometric}
            className="flex w-full items-center justify-center gap-2.5 rounded-xl border-2 border-cprimary/45 bg-cprimary-soft/60 py-3.5 text-[16px] font-bold text-cprimary transition-all active:scale-[0.98] hover:border-cprimary/70"
          >
            <Fingerprint size={20} />
            ورود با اثر انگشت
          </button>
        </div>

        {/* امنیت */}
        <div className="mt-6 flex flex-col items-center gap-1.5 pb-2 text-[13px] text-cmuted">
          <span className="flex items-center gap-2">
            <ShieldCheck size={15} className="text-csuccess" />
            اطلاعات شما کاملاً امن و محرمانه است
          </span>
          <p className="text-center text-[12px] text-cmuted">تولید و توسعه توسط مهندس ابوالفضل مه آبادی</p>
        </div>
      </div>
    </div>
  );
}
