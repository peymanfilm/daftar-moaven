"use client";

// صفحه ۱: ورود و امنیت سازمانی
// ورود با شماره همراه (رمز عبور سازمانی یا کد یکبارمصرف) + ورود سریع با اثر انگشت

import { useState } from "react";
import {
  Fingerprint,
  Eye,
  EyeOff,
  Lock,
  Smartphone,
  ChevronDown,
  LogIn,
  ShieldCheck,
  Loader2,
  KeyRound,
} from "lucide-react";
import { toast } from "sonner";
import { useApp } from "@/lib/store";
import { toEnDigits, toFa } from "@/lib/format";
import { LoginDecor } from "./PhoneFrame";

function Logo({ size = 84 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 128 128" aria-hidden>
      <defs>
        <linearGradient id="lg1" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#5ea2ff" />
          <stop offset="1" stopColor="#1d5fe0" />
        </linearGradient>
        <linearGradient id="lg2" x1="0" y1="1" x2="1" y2="0">
          <stop offset="0" stopColor="#1e63e8" />
          <stop offset="1" stopColor="#79b0ff" />
        </linearGradient>
      </defs>
      <rect x="8" y="8" width="112" height="112" rx="28" fill="url(#lg1)" opacity="0.14" />
      <rect x="38" y="66" width="12" height="26" rx="3" fill="url(#lg1)" />
      <rect x="56" y="54" width="12" height="38" rx="3" fill="url(#lg2)" />
      <rect x="74" y="42" width="12" height="50" rx="3" fill="url(#lg1)" />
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

function IranFlag() {
  return (
    <svg width="20" height="15" viewBox="0 0 20 15" className="rounded-[3px]" aria-hidden>
      <rect width="20" height="5" fill="#239f40" />
      <rect y="5" width="20" height="5" fill="#fff" />
      <rect y="10" width="20" height="5" fill="#da0000" />
    </svg>
  );
}

export function LoginScreen() {
  const login = useApp((s) => s.login);
  const [phone, setPhone] = useState("");
  const [secret, setSecret] = useState("");
  const [mode, setMode] = useState<"password" | "otp">("password");
  const [otpSent, setOtpSent] = useState<number | null>(null);
  const [showSecret, setShowSecret] = useState(false);
  const [bio, setBio] = useState(false);

  const doLogin = (greeting: string) => {
    login();
    toast.success(greeting, { description: "میزکار امروز شما آماده است." });
  };

  const submit = () => {
    const p = toEnDigits(phone).replace(/\D/g, "");
    if (p.length < 10) {
      toast.error("شماره همراه معتبر نیست", { description: "مثال: ۹۱۲ ۳۴۵ ۶۷۸۹" });
      return;
    }
    if (mode === "password") {
      if (secret.trim().length < 4) {
        toast.error("رمز عبور سازمانی حداقل ۴ کاراکتر است");
        return;
      }
      doLogin("ورود با موفقیت انجام شد");
    } else {
      const code = toEnDigits(secret).replace(/\D/g, "");
      if (otpSent && code === String(otpSent)) doLogin("هویت شما تایید شد");
      else toast.error("کد یکبارمصرف صحیح نیست");
    }
  };

  const sendOtp = () => {
    const p = toEnDigits(phone).replace(/\D/g, "");
    if (p.length < 10) {
      toast.error("ابتدا شماره همراه را وارد کنید");
      return;
    }
    const code = Math.floor(10000 + Math.random() * 90000);
    setOtpSent(code);
    setSecret(String(code)); // در نسخه دمو کد به‌صورت خودکار درج می‌شود
    toast.info(`کد تایید پیامک شد: ${toFa(code)}`, {
      description: "در نسخه سازمانی، کد فقط به شماره رئیس ارسال می‌شود.",
    });
  };

  const biometric = () => {
    setBio(true);
    setTimeout(() => {
      setBio(false);
      doLogin("ورود سریع با اثر انگشت انجام شد");
    }, 1500);
  };

  return (
    <div className="relative flex min-h-dvh flex-col overflow-hidden bg-cbg" dir="rtl">
      <LoginDecor />

      {/* هدر برند */}
      <div className="relative z-10 flex flex-col items-center px-6 pt-12 pb-2">
        <div className="ring-pulse rounded-[1.6rem]">
          <Logo />
        </div>
        <h1 className="mt-3 text-[22px] font-extrabold">
          مدیریت زمان <span className="text-cprimary">مدیران</span>
        </h1>
        <p className="mt-1.5 text-[12.5px] text-cmuted">برنامه‌ریزی هوشمند، بهره‌وری بیشتر</p>
      </div>

      {/* کارت ورود */}
      <div className="relative z-10 flex-1 px-5 pt-6">
        <div className="glass-card px-5 py-6">
          <h2 className="text-center text-[16px] font-bold">ورود به سامانه</h2>
          <p className="mt-1.5 text-center text-[11.5px] leading-5 text-cmuted">
            برای ادامه، شماره موبایل و {mode === "password" ? "رمز عبور" : "کد یکبارمصرف"} خود را وارد کنید
          </p>

          {/* شماره همراه */}
          <div className="mt-5">
            <div className="flex items-center gap-2 rounded-2xl border border-cborder bg-ccard2 px-3.5 py-3 transition-colors focus-within:border-cprimary/60">
              <Smartphone size={18} className="shrink-0 text-cmuted" />
              <div dir="ltr" className="flex flex-1 items-center gap-2">
                <span className="num text-[15px] font-semibold text-csoft">+98</span>
                <IranFlag />
                <input
                  inputMode="numeric"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="912 345 6789"
                  className="num w-full bg-transparent text-left text-[15px] font-semibold text-ctext outline-none placeholder:text-cmuted/70"
                  aria-label="شماره همراه"
                />
              </div>
              <ChevronDown size={16} className="shrink-0 text-cmuted" />
            </div>
          </div>

          {/* رمز عبور / کد یکبارمصرف */}
          <div className="mt-3">
            <div className="flex items-center gap-2 rounded-2xl border border-cborder bg-ccard2 px-3.5 py-3 transition-colors focus-within:border-cprimary/60">
              {mode === "password" ? (
                <Lock size={18} className="shrink-0 text-cmuted" />
              ) : (
                <KeyRound size={18} className="shrink-0 text-cmuted" />
              )}
              <input
                type={mode === "password" && !showSecret ? "password" : "text"}
                inputMode={mode === "otp" ? "numeric" : "text"}
                value={secret}
                onChange={(e) => setSecret(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && submit()}
                placeholder={
                  mode === "password" ? "رمز عبور یا کد تایید" : "کد یکبارمصرف پیامک‌شده"
                }
                className="num w-full bg-transparent text-[14px] font-semibold text-ctext outline-none placeholder:text-cmuted/70"
                aria-label={mode === "password" ? "رمز عبور" : "کد یکبارمصرف"}
              />
              {mode === "password" ? (
                <button
                  onClick={() => setShowSecret((v) => !v)}
                  className="shrink-0 text-cmuted transition-colors hover:text-csoft"
                  aria-label="نمایش رمز"
                >
                  {showSecret ? <EyeOff size={17} /> : <Eye size={17} />}
                </button>
              ) : (
                <button
                  onClick={sendOtp}
                  className="num shrink-0 rounded-lg bg-cprimary-soft px-2.5 py-1 text-[11px] font-bold text-cprimary transition-transform active:scale-95"
                >
                  {otpSent ? "ارسال مجدد" : "ارسال کد"}
                </button>
              )}
            </div>
          </div>

          {/* دکمه ورود */}
          <button
            onClick={submit}
            className="mt-5 flex w-full items-center justify-center gap-2.5 rounded-2xl bg-cprimary py-3.5 text-[15px] font-bold text-white shadow-[0_14px_34px_-10px_rgba(47,125,246,.65)] transition-transform active:scale-[0.98]"
          >
            <LogIn size={18} className="order-first" />
            ورود
          </button>

          <div className="my-5 flex items-center gap-3 text-[11px] text-cmuted">
            <span className="h-px flex-1 bg-cborder" />
            یا
            <span className="h-px flex-1 bg-cborder" />
          </div>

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
        </div>

        {/* امنیت */}
        <div className="mt-6 flex items-center justify-center gap-2 pb-8 text-[11px] text-cmuted">
          <ShieldCheck size={15} className="text-csuccess" />
          اطلاعات شما کاملاً امن و محرمانه است
        </div>
      </div>

      {/* پوشش بیومتریک */}
      {bio && (
        <div className="absolute inset-0 z-50 flex flex-col items-center justify-center bg-black/75 backdrop-blur-sm">
          <div className="pulse-dot rounded-full bg-cprimary-soft p-8">
            <Fingerprint size={64} className="text-cprimary" />
          </div>
          <p className="mt-5 flex items-center gap-2 text-sm font-bold text-ctext">
            <Loader2 size={15} className="animate-spin text-cprimary" />
            در حال تایید هویت با اثر انگشت...
          </p>
          <p className="mt-1.5 text-[11px] text-cmuted">دسترسی ویژه: رئیس معاونت</p>
        </div>
      )}
    </div>
  );
}
