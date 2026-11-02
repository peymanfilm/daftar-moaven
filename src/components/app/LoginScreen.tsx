"use client";

// صفحه ۱: ورود و امنیت سازمانی
// ورود با «نام کاربری» و «رمز عبور سازمانی».
// ورود با کد یکبارمصرف پیامکی برای فازهای بعدی (اتصال پنل پیامک) نگه داشته شده
// است و در UI فعلی نمایش داده نمی‌شود.

import { useState } from "react";
import {
  Eye,
  EyeOff,
  Lock,
  User,
  LogIn,
  ShieldCheck,
<<<<<<< HEAD
  Loader2,
=======
  KeyRound,
>>>>>>> 01eeb77 (مرحله ۱۰: کنترل یکپارچه و رفع اشکالات — اصلاح برند از «کارساز» به «دفتر معاونت»، حذف ورود بیومتریک، به‌روزرسانی PROJECT_STATUS)
} from "lucide-react";
import { toast } from "sonner";
import { useApp } from "@/lib/store";
import { errorMessage } from "@/lib/api";
import { LoginDecor } from "./PhoneFrame";

function Logo({ size = 84 }: { size?: number }) {
  // لوگوی تخت — بدون گرادیان (رنگ‌های تخت سازمانی)
  return (
    <svg width={size} height={size} viewBox="0 0 128 128" aria-hidden>
      <rect x="8" y="8" width="112" height="112" rx="28" fill="#2f7df6" opacity="0.14" />
      <rect x="38" y="66" width="12" height="26" rx="3" fill="#5ea2ff" />
      <rect x="56" y="54" width="12" height="38" rx="3" fill="#2f7df6" />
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
<<<<<<< HEAD
  const [busy, setBusy] = useState(false);
=======
>>>>>>> 01eeb77 (مرحله ۱۰: کنترل یکپارچه و رفع اشکالات — اصلاح برند از «کارساز» به «دفتر معاونت»، حذف ورود بیومتریک، به‌روزرسانی PROJECT_STATUS)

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
    const u = username.trim().toLowerCase();
    if (u.length < 3) {
      toast.error("نام کاربری را وارد کنید", { description: "نام کاربری سازمانی خود را وارد کنید." });
      return;
    }
    if (password.length < 4) {
      toast.error("رمز عبور سازمانی حداقل ۴ کاراکتر است");
      return;
    }
    void doLogin({ username: u, password });
  };

  const doLogin = async (input: { username: string; password: string }) => {
    setBusy(true);
    try {
      await login(input);
      toast.success("ورود با موفقیت انجام شد", { description: "میزکار امروز شما آماده است." });
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setBusy(false);
    }
  };

<<<<<<< HEAD
  const biometric = () => {
    toast.info("ورود بیومتریک هنوز فعال نشده است", {
      description: "پس از استقرار روی اندروید، اثر انگشت فعال می‌شود.",
    });
  };
=======

>>>>>>> 01eeb77 (مرحله ۱۰: کنترل یکپارچه و رفع اشکالات — اصلاح برند از «کارساز» به «دفتر معاونت»، حذف ورود بیومتریک، به‌روزرسانی PROJECT_STATUS)

  return (
    <div className="relative flex min-h-dvh flex-col overflow-hidden bg-cbg" dir="rtl">
      <LoginDecor />

      {/* هدر برند */}
      <div className="relative z-10 flex flex-col items-center px-6 pt-12 pb-2">
        <div className="ring-pulse rounded-[1.6rem]">
          <img src="/logo.png" alt="لوگوی سازمان" width={84} height={84} className="h-[84px] w-[84px] object-contain" />
        </div>
        <h1 className="mt-3 text-[22px] font-extrabold">
<<<<<<< HEAD
          مدیریت زمان <span className="text-cprimary">مدیران</span>
=======
          سامانهٔ <span className="text-cprimary">دفتر معاونت</span>
>>>>>>> 01eeb77 (مرحله ۱۰: کنترل یکپارچه و رفع اشکالات — اصلاح برند از «کارساز» به «دفتر معاونت»، حذف ورود بیومتریک، به‌روزرسانی PROJECT_STATUS)
        </h1>
        <p className="mt-1.5 text-[12.5px] text-cmuted">برنامه‌ریزی هوشمند، بهره‌وری بیشتر</p>
      </div>

      {/* کارت ورود */}
      <div className="relative z-10 flex-1 px-5 pt-6">
        <div className="glass-card px-5 py-6">
          <h2 className="text-center text-[16px] font-bold">ورود به سامانه</h2>
          <p className="mt-1.5 text-center text-[11.5px] leading-5 text-cmuted">
            برای ادامه، نام کاربری و رمز عبور سازمانی خود را وارد کنید
          </p>

          {/* نام کاربری */}
          <div className="mt-5">
            <div className="flex items-center gap-2 rounded-2xl border border-cborder bg-ccard2 px-3.5 py-3 transition-colors focus-within:border-cprimary/60">
              <User size={18} className="shrink-0 text-cmuted" />
              <input
                dir="ltr"
                autoComplete="username"
                autoCapitalize="none"
                spellCheck={false}
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && submit()}
                placeholder="username"
                className="w-full bg-transparent text-left text-[15px] font-semibold text-ctext outline-none placeholder:text-cmuted/70"
                aria-label="نام کاربری"
              />
            </div>
          </div>

          {/* رمز عبور */}
          <div className="mt-3">
            <div className="flex items-center gap-2 rounded-2xl border border-cborder bg-ccard2 px-3.5 py-3 transition-colors focus-within:border-cprimary/60">
              <Lock size={18} className="shrink-0 text-cmuted" />
              <input
                type={showSecret ? "text" : "password"}
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && submit()}
                placeholder="رمز عبور سازمانی"
                className="w-full bg-transparent text-[14px] font-semibold text-ctext outline-none placeholder:text-cmuted/70"
                aria-label="رمز عبور"
              />
              <button
                onClick={() => setShowSecret((v) => !v)}
                className="shrink-0 text-cmuted transition-colors hover:text-csoft"
                aria-label="نمایش رمز"
              >
                {showSecret ? <EyeOff size={17} /> : <Eye size={17} />}
              </button>
            </div>
          </div>

          {/* دکمه ورود */}
          <button
            onClick={submit}
            disabled={busy}
            className="mt-5 flex w-full items-center justify-center gap-2.5 rounded-2xl bg-cprimary py-3.5 text-[15px] font-bold text-white transition-transform active:scale-[0.98] disabled:opacity-60"
          >
            {busy ? <Loader2 size={18} className="order-first animate-spin" /> : <LogIn size={18} className="order-first" />}
            {busy ? "در حال ورود..." : "ورود"}
          </button>

          {isDev && devQuickLoginEnabled && (
            <button
              onClick={devQuickLogin}
              disabled={busy}
              className="mt-3 flex w-full items-center justify-center gap-2.5 rounded-2xl border border-cborder bg-ccard2 py-3 text-[13px] font-bold text-csoft transition-colors hover:border-cprimary/60 hover:text-cprimary disabled:opacity-60"
            >
              {busy ? <Loader2 size={16} className="animate-spin" /> : <LogIn size={16} />}
              ورود سریع (توسعه)
            </button>
          )}
          <div className="my-5 flex items-center gap-3 text-[11px] text-cmuted">
            <span className="h-px flex-1 bg-cborder" />
            یا
            <span className="h-px flex-1 bg-cborder" />
          </div>

<<<<<<< HEAD
          {/* ورود بیومتریک */}
          <button
            onClick={biometric}
            className="flex w-full items-center justify-center gap-2.5 rounded-2xl border-2 border-cprimary/45 bg-cprimary-soft/60 py-3.5 text-[14px] font-bold text-cprimary transition-all active:scale-[0.98] hover:border-cprimary/70"
          >
            <Fingerprint size={20} />
            ورود با اثر انگشت
          </button>
          <p className="mt-3 text-center text-[10.5px] leading-4 text-cmuted">
            جهت باز شدن آنی برنامه، ورود بیومتریک فقط برای رئیس فعال است.
          </p>

=======
          {/* تغییر روش ورود */}
          <button
            onClick={() => {
              setMode(mode === "password" ? "otp" : "password");
              setSecret("");
              setOtpSent(null);
            }}
            className="mt-4 w-full text-center text-[11.5px] font-semibold text-cprimary/90 transition-colors hover:text-cprimary"
          >
            {mode === "password"
              ? "ورود با کد یکبارمصرف پیامکی"
              : "ورود با رمز عبور سازمانی"}
          </button>
>>>>>>> 01eeb77 (مرحله ۱۰: کنترل یکپارچه و رفع اشکالات — اصلاح برند از «کارساز» به «دفتر معاونت»، حذف ورود بیومتریک، به‌روزرسانی PROJECT_STATUS)
        </div>

        {/* امنیت */}
        <div className="mt-6 flex items-center justify-center gap-2 pb-8 text-[11px] text-cmuted">
          <ShieldCheck size={15} className="text-csuccess" />
          اطلاعات شما کاملاً امن و محرمانه است
        <p className="mt-2 text-center text-[10px] text-cmuted">تولید و توسعه توسط مهندس ابوالفضل مه آبادی</p>
        </div>
      </div>

    </div>
  );
}
