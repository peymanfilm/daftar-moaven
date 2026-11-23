"use client";

// صفحهٔ ورود — تنها صفحهٔ ورود سامانه (هم اپ، هم پنل مدیریت)
// ورود با «نام کاربری» و «رمز عبور سازمانی».
// ورود با کد یکبارمصرف پیامکی برای فازهای بعدی (اتصال پنل پیامک) نگه داشته شده
// است و در UI فعلی نمایش داده نمی‌شود.

import { useState } from "react";
import {
 AlertCircle,
 Eye,
 EyeOff,
 Lock,
 User,
 LogIn,
 CalendarCheck2,
 UsersRound,
 ListChecks,
 Loader2,
} from "lucide-react";
import { toast } from "sonner";
import { useApp } from "@/lib/store";
import { errorMessage } from "@/lib/api";
import { shouldEnterAdminPanel } from "@/lib/web-entry";


export function LoginScreen() {
  const login = useApp((s) => s.login);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showSecret, setShowSecret] = useState(false);
  const [busy, setBusy] = useState(false);
  // خطای اعتبارسنجی هر فیلد — نزدیک خود فیلد نمایش داده می‌شود
  const [fieldErrors, setFieldErrors] = useState<{ username?: string; password?: string }>({});
  // خطای سرور (ورود) — درون‌فرمی و اعلام‌شده برای صفحه‌خوان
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
    const errs: typeof fieldErrors = {};
    if (u.length < 3) errs.username = "نام کاربری سازمانی خود را وارد کنید.";
    if (password.length < 4) errs.password = "رمز عبور حداقل ۴ کاراکتر است.";
    setFieldErrors(errs);
    if (errs.username || errs.password) return;
    void doLogin({ username: u, password });
  };

  const doLogin = async (input: { username: string; password: string }) => {
    setBusy(true);
    setError(null);
    try {
      await login(input);
      // دارندهٔ مجوز منو در مرورگر دسکتاپ مستقیم وارد پنل مدیریت می‌شود
      if (shouldEnterAdminPanel(useApp.getState().me)) {
        window.location.replace("/admin");
        return;
      }
      toast.success("ورود با موفقیت انجام شد");
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    // صفحهٔ ورود: بدون overflow-hidden تا با باز شدن صفحه‌کلید موبایل،
    // ستون محتوا بتواند اسکرول شود و فیلدها/دکمهٔ ورود از دسترس خارج نشوند.
    <div className="flex min-h-dvh bg-cbg" dir="rtl">
      {/* ستون فرم — همیشه اول در DOM: در موبایل فرم بدون عبور از محتوای تزئینی در دسترس است */}
      <div className="flex w-full flex-1 flex-col justify-center px-4 py-8 sm:px-6 lg:mx-auto lg:max-w-[520px]">
        {/* هدر برند — فشرده؛ تمرکز صفحه روی فرم است */}
        <div className="flex items-center gap-3.5 pb-8 pt-2">
          <div className="brand-mark shrink-0 rounded-[1.1rem]">
            <img
              src="/logo.png"
              alt="لوگوی کارساز"
              width={52}
              height={52}
              className="h-[52px] w-[52px] rounded-[1.1rem] object-contain"
            />
          </div>
          <div className="min-w-0">
            <h1 className="text-[20px] font-black leading-tight text-ctext">کارساز</h1>
            <p className="mt-0.5 text-[13px] leading-5 text-cmuted">
              برنامه‌ریزی هوشمند، بهره‌وری بیشتر
            </p>
          </div>
        </div>

        {/* کارت فرم — نقطهٔ تمرکز صفحه */}
        <div className="glass-card mx-auto w-full max-w-[420px] rounded-3xl border px-5 py-7 sm:px-7">
          <h2 className="text-[19px] font-black text-ctext">ورود به کارساز</h2>
          <p className="mt-1.5 text-[13.5px] leading-5 text-cmuted">
            نام کاربری و رمز عبور سازمانی خود را وارد کنید
          </p>

          <form
            className="mt-6"
            noValidate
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
              className={`field ctl flex items-center gap-2.5 px-3.5 py-3 ${
                fieldErrors.username ? "!border-cdanger" : ""
              }`}
            >
              <User size={18} className="shrink-0 text-cmuted" aria-hidden="true" />
              <input
                id="login-username"
                name="username"
                dir="ltr"
                autoComplete="username"
                autoCapitalize="none"
                spellCheck={false}
                value={username}
                onChange={(e) => {
                  setUsername(e.target.value);
                  if (fieldErrors.username) setFieldErrors((f) => ({ ...f, username: undefined }));
                }}
                aria-invalid={fieldErrors.username ? true : undefined}
                aria-describedby={fieldErrors.username ? "login-username-error" : undefined}
                className="w-full min-w-0 bg-transparent text-left text-[17px] font-semibold text-ctext outline-none"
              />
            </div>
            {fieldErrors.username && (
              <p
                id="login-username-error"
                role="alert"
                className="mt-1.5 flex items-start gap-1.5 text-[12.5px] font-bold leading-5 text-cdanger"
              >
                <AlertCircle size={14} className="mt-0.5 shrink-0" aria-hidden="true" />
                <span>{fieldErrors.username}</span>
              </p>
            )}

            {/* رمز عبور */}
            <label
              htmlFor="login-password"
              className="mt-4 mb-1.5 block text-[13.5px] font-bold text-csoft"
            >
              رمز عبور
            </label>
            <div
              dir="ltr"
              className={`field ctl flex items-center gap-2.5 px-3.5 py-3 ${
                fieldErrors.password ? "!border-cdanger" : ""
              }`}
            >
              <Lock size={18} className="shrink-0 text-cmuted" aria-hidden="true" />
              <input
                id="login-password"
                name="password"
                type={showSecret ? "text" : "password"}
                autoComplete="current-password"
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (fieldErrors.password) setFieldErrors((f) => ({ ...f, password: undefined }));
                }}
                aria-invalid={fieldErrors.password ? true : undefined}
                aria-describedby={fieldErrors.password ? "login-password-error" : undefined}
                className="w-full min-w-0 bg-transparent text-left text-[16px] font-semibold text-ctext outline-none"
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
            {fieldErrors.password && (
              <p
                id="login-password-error"
                role="alert"
                className="mt-1.5 flex items-start gap-1.5 text-[12.5px] font-bold leading-5 text-cdanger"
              >
                <AlertCircle size={14} className="mt-0.5 shrink-0" aria-hidden="true" />
                <span>{fieldErrors.password}</span>
              </p>
            )}

            {/* خطای سرور — درون‌فرمی، با آیکون و پس‌زمینه (تکیه فقط بر رنگ قرمز نیست) */}
            {error && (
              <p
                role="alert"
                className="mt-4 flex items-start gap-2 rounded-xl border border-cdanger/40 bg-cdanger/10 px-3 py-2.5 text-[13.5px] font-bold leading-5 text-cdanger"
              >
                <AlertCircle size={15} className="mt-0.5 shrink-0" aria-hidden="true" />
                <span>{error}</span>
              </p>
            )}

            {/* دکمهٔ اصلی ورود */}
            <button
              type="submit"
              disabled={busy}
              className="btn btn-primary btn-lg ctl mt-6 w-full"
            >
              {busy ? (
                <Loader2 size={18} className="order-first animate-spin" aria-hidden="true" />
              ) : (
                <LogIn size={18} className="order-first" aria-hidden="true" />
              )}
              {busy ? "در حال ورود..." : "ورود"}
            </button>

            {isDev && devQuickLoginEnabled && (
              <button
                type="button"
                onClick={devQuickLogin}
                disabled={busy}
                className="mt-3 flex w-full items-center justify-center gap-2.5 field py-3 text-[14px] font-bold text-cmuted transition-colors hover:border-cprimary/60 hover:text-cprimary disabled:opacity-60"
              >
                {busy ? <Loader2 size={15} className="animate-spin" /> : <LogIn size={15} />}
                ورود سریع (توسعه)
              </button>
            )}
          </form>
        </div>

        <p className="mt-6 pb-2 text-center text-[12px] leading-5 text-cmuted">
          تولید و توسعه توسط مهندس ابوالفضل مه آبادی
        </p>
      </div>

      {/* ستون گرافیکی — فقط دسکتاپ؛ عنصر تختِ مرتبط با محصول (برنامه‌ریزی رویداد) */}
      <div
        className="relative hidden w-[46%] max-w-[640px] items-center justify-center border-r border-cborder bg-cbg-deep lg:flex"
        aria-hidden="true"
      >
        <div className="w-full max-w-[420px] px-10">
          {/* نمودار تختِ برنامهٔ هفته — اشارهٔ مستقیم به کار محصول */}
          <div className="glass-card rounded-3xl p-6">
            <div className="flex items-center justify-between">
              <span className="text-[14px] font-black text-ctext">برنامهٔ این هفته</span>
              <span className="num rounded-lg border border-cborder bg-ccard2 px-2 py-1 text-[11px] font-bold text-cmuted">
                ۵ رویداد
              </span>
            </div>
            <div className="mt-5 flex flex-col gap-3">
              <div className="flex items-center gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-cborder bg-ccard2 text-cprimary">
                  <CalendarCheck2 size={17} />
                </span>
                <span className="flex-1 rounded-lg bg-cprimary-soft px-3 py-2 text-[12.5px] font-bold text-csoft">
                  جلسهٔ هم‌اندیشی معاونت
                </span>
              </div>
              <div className="flex items-center gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-cborder bg-ccard2 text-cprimary">
                  <UsersRound size={17} />
                </span>
                <span className="flex-1 rounded-lg border border-cborder bg-ccard2 px-3 py-2 text-[12.5px] font-bold text-csoft">
                  میز خدمت ارباب‌رجوع
                </span>
              </div>
              <div className="flex items-center gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-cborder bg-ccard2 text-cprimary">
                  <ListChecks size={17} />
                </span>
                <span className="flex-1 rounded-lg border border-cborder bg-ccard2 px-3 py-2 text-[12.5px] font-bold text-csoft">
                  پیگیری تکالیف مصوب
                </span>
              </div>
            </div>
          </div>
          <p className="mt-6 text-center text-[14px] font-bold leading-7 text-csoft">
            رویدادها، تکالیف و پیگیری‌ها
            <br />
            در یک دفترِ واحد
          </p>
        </div>
      </div>
    </div>
  );
}
