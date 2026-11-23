"use client";

// ورود اختصاصی پنل مدیریت — همان احراز هویت سرور، با ظاهر دسکتاپ
// شرط ورود: داشتن حداقل یک مجوز منو (مجوزمحور — فاز ۳)؛ نه شرط رشتهٔ نقش.

import { useState } from "react";
import { Eye, EyeOff, Lock, LogIn, ShieldAlert, User, Loader2 } from "lucide-react";
import { loginWithCredentials, type ServerUser } from "@/lib/endpoints";
import { errorMessage } from "@/lib/api";
import { canEnterAdminPanel } from "@/lib/menu-registry";

export function AdminLogin({ onLoggedIn }: { onLoggedIn: (me: ServerUser) => void }) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showSecret, setShowSecret] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isDev = process.env.NODE_ENV === "development";

  const devLogin = async () => {
    if (!isDev) return;
    setError(null);
    setBusy(true);
    try {
      const me = await loginWithCredentials({ username: "rahimi", password: "1234" });
      if (!canEnterAdminPanel(me.permissions)) {
        setError("به پنل مدیریت دسترسی ندارید — مجوز سازمانی فعالی برای شما ثبت نشده است");
        return;
      }
      onLoggedIn(me);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };
  const submit = async () => {
    setError(null);
    const u = username.trim().toLowerCase();
    if (u.length < 3) {
      setError("نام کاربری را وارد کنید");
      return;
    }
    if (password.length < 4) {
      setError("رمز عبور حداقل ۴ کاراکتر است");
      return;
    }
    setBusy(true);
    try {
      const me = await loginWithCredentials({ username: u, password });
      if (!canEnterAdminPanel(me.permissions)) {
        setError("به پنل مدیریت دسترسی ندارید — مجوز سازمانی فعالی برای شما ثبت نشده است");
        return;
      }
      onLoggedIn(me);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex min-h-dvh items-center justify-center bg-cbg-deep px-4 py-10" dir="rtl">
      <div className="w-full max-w-md">
        {/* هدر برند — همان زبان برند صفحهٔ ورود اپ؛ یک هویت، یک ورود */}
        <div className="mb-6 flex flex-col items-center text-center">
          <div className="brand-mark brand-rise rounded-2xl">
            <span className="flex h-14 w-14 items-center justify-center rounded-2xl border border-cborder bg-ccard text-cprimary">
              <ShieldAlert size={26} />
            </span>
          </div>
          <h1 className="brand-rise brand-rise-1 mt-3 text-[25px] font-black text-ctext">کارساز</h1>
          <p
            dir="ltr"
            className="wordmark brand-rise brand-rise-2 mt-2 text-[12px] font-extrabold uppercase select-none"
            aria-hidden="true"
          >
            KARSAZ
          </p>
          <p className="brand-rise brand-rise-3 mt-1 text-[15px] font-bold text-csoft">
            پنل مدیریت دفتر معاونت
          </p>
          <p className="mt-1.5 text-[14px] leading-5 text-cmuted">
            مدیریت کاربران، رویدادها، تکالیف و تنظیمات سامانه
          </p>
        </div>

        <div className="rounded-2xl border border-cborder bg-ccard px-5 py-6">
          <label htmlFor="admin-username" className="mb-1.5 block text-[13.5px] font-bold text-csoft">
            نام کاربری
          </label>
          <div
            dir="ltr"
            className="flex items-center gap-2 field ctl px-3 py-2.5 focus-within:outline-cprimary/35"
          >
            <User size={17} className="shrink-0 text-cmuted" />
            <input
              id="admin-username"
              name="username"
              dir="ltr"
              autoComplete="username"
              autoCapitalize="none"
              spellCheck={false}
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && void submit()}
              className="w-full min-w-0 bg-transparent text-left text-[15.5px] font-semibold text-ctext outline-none"
              aria-label="نام کاربری"
            />
          </div>

          <label htmlFor="admin-password" className="mt-4 mb-1.5 block text-[13.5px] font-bold text-csoft">
            رمز عبور
          </label>
          <div
            dir="ltr"
            className="flex items-center gap-2 field ctl px-3 py-2.5 focus-within:outline-cprimary/35"
          >
            <Lock size={17} className="shrink-0 text-cmuted" />
            <input
              id="admin-password"
              name="password"
              type={showSecret ? "text" : "password"}
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && void submit()}
              className="w-full min-w-0 bg-transparent text-left text-[15.5px] font-semibold text-ctext outline-none"
              aria-label="رمز عبور"
            />
            <button
              type="button"
              onClick={() => setShowSecret((v) => !v)}
              aria-label={showSecret ? "پنهان کردن رمز" : "نمایش رمز"}
              className="-my-1 -mr-1 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-cmuted transition-colors hover:text-csoft"
            >
              {showSecret ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </div>

          {error && (
            <p
              role="alert"
              className="mt-3 rounded-xl border border-cdanger/40 bg-cdanger/10 px-3 py-2 text-[13.5px] font-bold text-cdanger"
            >
              {error}
            </p>
          )}

          <button
            onClick={() => void submit()}
            disabled={busy}
            className="mt-5 flex w-full items-center justify-center gap-2 btn btn-primary py-3 text-[15.5px] font-bold text-white transition-opacity disabled:opacity-60"
          >
            {busy ? <Loader2 size={17} className="animate-spin" /> : <LogIn size={17} />}
            {busy ? "در حال ورود..." : "ورود به کارساز"}
          </button>

          {isDev && (
            <button
              onClick={() => void devLogin()}
              disabled={busy}
              className="mt-3 flex w-full items-center justify-center gap-2 field py-3 text-[14.5px] font-bold text-csoft transition-colors hover:border-cprimary/60 hover:text-cprimary disabled:opacity-60"
            >
              {busy ? <Loader2 size={16} className="animate-spin" /> : <LogIn size={16} />}
              ورود سریع (توسعه)
            </button>
          )}

          <p className="mt-4 text-center text-[12.5px] leading-5 text-cmuted">
            ورود کاربران بدون مجوز سازمانی از طریق اپلیکیشن موبایل انجام می‌شود؛
            این پنل بر اساس مجوزهای مؤثر هر کاربر باز می‌شود.
          </p>
        </div>
      </div>
    </div>
  );
}
