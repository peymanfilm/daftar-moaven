"use client";

// ورود اختصاصی پنل مدیریت — همان احراز هویت سرور، با ظاهر دسکتاپ
// فقط نقش‌های «رئیس» و «مسئول دفتر» اجازهٔ ورود به پنل دارند.

import { useState } from "react";
import { Eye, EyeOff, Lock, LogIn, ShieldAlert, User, Loader2 } from "lucide-react";
import { loginWithCredentials, type ServerUser } from "@/lib/endpoints";
import { errorMessage } from "@/lib/api";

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
      if (me.userRole !== "boss" && me.userRole !== "secretary") {
        setError("این پنل فقط برای «رئیس» و «مسئول دفتر» است");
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
      if (me.userRole !== "boss" && me.userRole !== "secretary") {
        setError("این پنل فقط برای «رئیس» و «مسئول دفتر» است");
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
        <div className="mb-6 flex flex-col items-center text-center">
          <span className="flex h-14 w-14 items-center justify-center rounded-2xl border border-cborder bg-ccard text-cprimary">
            <ShieldAlert size={26} />
          </span>
          <h1 className="mt-3 text-[20px] font-extrabold">پنل مدیریت دفتر معاونت</h1>
          <p className="mt-1.5 text-[12px] text-cmuted">
            مدیریت کاربران، جلسات، تکالیف و تنظیمات سامانه
          </p>
        </div>

        <div className="rounded-2xl border border-cborder bg-ccard px-5 py-6">
          <label className="mb-1.5 block text-[11.5px] font-bold text-csoft">نام کاربری</label>
          <div className="flex items-center gap-2 rounded-xl border border-cborder bg-ccard2 px-3 py-2.5 transition-colors focus-within:border-cprimary/60">
            <User size={17} className="shrink-0 text-cmuted" />
            <input
              dir="ltr"
              autoComplete="username"
              autoCapitalize="none"
              spellCheck={false}
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && void submit()}
              placeholder="username"
              className="w-full bg-transparent text-left text-[13.5px] font-semibold text-ctext outline-none placeholder:text-cmuted/70"
              aria-label="نام کاربری"
            />
          </div>

          <label className="mt-4 mb-1.5 block text-[11.5px] font-bold text-csoft">رمز عبور</label>
          <div className="flex items-center gap-2 rounded-xl border border-cborder bg-ccard2 px-3 py-2.5 transition-colors focus-within:border-cprimary/60">
            <Lock size={17} className="shrink-0 text-cmuted" />
            <input
              type={showSecret ? "text" : "password"}
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && void submit()}
              placeholder="رمز عبور سازمانی"
              className="w-full bg-transparent text-[13.5px] font-semibold text-ctext outline-none placeholder:text-cmuted/70"
              aria-label="رمز عبور"
            />
            <button
              onClick={() => setShowSecret((v) => !v)}
              className="shrink-0 text-cmuted transition-colors hover:text-csoft"
              aria-label="نمایش رمز"
            >
              {showSecret ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </div>

          {error && (
            <p className="mt-3 rounded-xl border border-cdanger/40 bg-cdanger/10 px-3 py-2 text-[11.5px] font-bold text-cdanger">
              {error}
            </p>
          )}

          <button
            onClick={() => void submit()}
            disabled={busy}
            className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-cprimary py-3 text-[13.5px] font-bold text-white transition-opacity disabled:opacity-60"
          >
            {busy ? <Loader2 size={17} className="animate-spin" /> : <LogIn size={17} />}
            {busy ? "در حال ورود..." : "ورود به پنل"}
          </button>

          {isDev && (
            <button
              onClick={() => void devLogin()}
              disabled={busy}
              className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl border border-cborder bg-ccard2 py-3 text-[12.5px] font-bold text-csoft transition-colors hover:border-cprimary/60 hover:text-cprimary disabled:opacity-60"
            >
              {busy ? <Loader2 size={16} className="animate-spin" /> : <LogIn size={16} />}
              ورود سریع (توسعه)
            </button>
          )}

          <p className="mt-4 text-center text-[10.5px] leading-5 text-cmuted">
            ورود کاربران عادی از طریق اپلیکیشن موبایل انجام می‌شود. این پنل فقط برای
            نقش‌های «رئیس» و «مسئول دفتر» است.
          </p>
        </div>
      </div>
    </div>
  );
}
