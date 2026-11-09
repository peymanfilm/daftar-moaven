"use client";

// برگهٔ تنظیمات پیامک (اپ موبایل) — «درگاه پیامک» داخل خود APK
//
// نسخهٔ ۱.۸: کاربر فقط یک دکمه را لمس می‌کند؛ برنامه خودش توکن دستگاه را
// می‌گیرد، مجوز SMS می‌خواهد و سرویس پیش‌زمینهٔ اندروید را راه می‌اندازد —
// پیامک‌ها با سیم‌کارت همین گوشی ارسال می‌شود، حتی وقتی برنامه بسته است.
// بدون Termux، بدون اسکریپت، بدون هیچ تنظیم دستی.
//
// روی وب (مرورگر دسکتاپ) همان جریان قبلیِ توکن + اسکریپت عامل نمایش داده
// می‌شود، چون مرورگر نمی‌تواند پیامک بفرستد.

import { useCallback, useEffect, useRef, useState } from "react";
import {
  CheckCircle2,
  Copy,
  Download,
  MessageSquareText,
  RefreshCw,
  Smartphone,
  Square,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { Sheet } from "../Pickers";
import {
  fetchSmsDeviceStatus,
  setSmsDevice,
  smsDeviceAgentUrl,
  type SmsDeviceStatus,
} from "@/lib/endpoints";
import { errorMessage } from "@/lib/api";
import { toFa } from "@/lib/format";
import { SmsGateway, type SmsGatewayRuntime } from "@/lib/native-sms-gateway";
import { apiBase } from "@/lib/api-base";
import { isNative } from "@/lib/native";

const EMPTY_RUNTIME: SmsGatewayRuntime = {
  running: false,
  configured: false,
  serverUrl: null,
  sentOk: 0,
  sentFailed: 0,
  lastPollAt: 0,
};

function fmtRelative(iso: string | number | null): string {
  if (!iso) return "—";
  const diff = Date.now() - new Date(iso).getTime();
  const min = Math.floor(diff / 60000);
  if (min < 1) return "همین حالا";
  if (min < 60) return `${toFa(min)} دقیقه پیش`;
  const h = Math.floor(min / 60);
  if (h < 24) return `${toFa(h)} ساعت پیش`;
  return `${toFa(Math.floor(h / 24))} روز پیش`;
}

export function SmsSettingsSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const native = isNative();
  const [status, setStatus] = useState<SmsDeviceStatus | null>(null);
  const [runtime, setRuntime] = useState<SmsGatewayRuntime>(EMPTY_RUNTIME);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<"" | "activate" | "stop" | "regenerate" | "disable">("");
  const [showToken, setShowToken] = useState(false);
  const mounted = useRef(true);

  const refreshRuntime = useCallback(async () => {
    if (!native) return;
    try {
      const r = await SmsGateway.isRunning();
      if (mounted.current) setRuntime(r);
    } catch {
      /* سرویس در دسترس نیست — وضعیت محلی همان خالی می‌ماند */
    }
  }, [native]);

  const load = useCallback(async () => {
    try {
      const s = await fetchSmsDeviceStatus();
      if (mounted.current) setStatus(s);
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      if (mounted.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    setLoading(true);
    setShowToken(false);
    void load();
    // خودترمیم: اگر سرویس درگاه مرده بود، با باز شدن برگه دوباره راه می‌افتد
    if (native) {
      SmsGateway.ensureStarted()
        .then((r) => setRuntime(r))
        .catch(() => {});
    }
    const t = setInterval(() => {
      void load();
      void refreshRuntime();
    }, 10_000);
    return () => clearInterval(t);
  }, [open, load, refreshRuntime, native]);

  /** فعال‌سازی یک‌ضربه‌ای روی همین گوشی — تمام تنظیمات خودکار انجام می‌شود */
  const activateHere = async () => {
    setBusy("activate");
    try {
      // ۱) سرور: فعال‌سازی پل دستگاه + گرفتن توکن
      const s = await setSmsDevice("enable");
      setStatus(s);
      const token = s.deviceToken;
      if (!token) throw new Error("توکن دستگاه دریافت نشد");

      // ۲) مجوز ارسال پیامک (اندروید فقط با رضایت کاربر)
      let sms = (await SmsGateway.checkPermissions()).sms;
      if (sms !== "granted") {
        sms = (await SmsGateway.requestPermissions()).sms;
      }
      if (sms !== "granted") {
        toast.error("اجازهٔ ارسال پیامک داده نشد", {
          description: "از تنظیمات اندروید ← کارساز ← مجوزها، اجازهٔ SMS را فعال کنید.",
        });
        return;
      }

      // ۳) آدرس سرور (داخل APK از زمان بیلد درج شده است)
      const serverUrl = apiBase();
      if (!serverUrl) throw new Error("آدرس سرور در برنامه تنظیم نشده است");

      // ۴) شروع سرویس پیش‌زمینه — از این پس همه‌چیز خودکار است
      const r = await SmsGateway.start({ serverUrl, token });
      setRuntime(r);
      toast.success("درگاه پیامک روی این گوشی فعال شد", {
        description: "پیامک‌ها با سیم‌کارت همین گوشی ارسال می‌شود — حتی وقتی برنامه بسته است.",
      });
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setBusy("");
    }
  };

  /** توقف فقط روی این گوشی — توکن سرور سر جایش می‌ماند */
  const stopHere = async () => {
    setBusy("stop");
    try {
      const r = await SmsGateway.stop({ clear: false });
      setRuntime(r);
      toast.info("ارسال روی این گوشی متوقف شد", {
        description: "پل دستگاه در سرور فعال مانده — با فعال‌سازی دوباره ادامه می‌دهید.",
      });
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setBusy("");
    }
  };

  /** بازتولید توکن — سرویس همین گوشی خودکار با توکن جدید راه می‌افتد */
  const regenerate = async () => {
    if (!window.confirm("توکن جدید ساخته شود؟ دستگاه‌های دیگر با توکن قبلی از کار می‌افتند.")) return;
    setBusy("regenerate");
    try {
      const s = await setSmsDevice("regenerate");
      setStatus(s);
      const token = s.deviceToken;
      const serverUrl = apiBase();
      if (token && serverUrl && runtime.configured) {
        // راه‌اندازی مجدد با توکن تازه — بدون دخالت کاربر
        const r = await SmsGateway.start({ serverUrl, token });
        setRuntime(r);
      }
      toast.success("توکن جدید ساخته شد");
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setBusy("");
    }
  };

  /** غیرفعال‌سازی کامل: پاک کردن پیکربندی گوشی + خاموش کردن پل در سرور */
  const disableAll = async () => {
    if (!window.confirm("پل دستگاه کاملاً غیرفعال شود؟ پیامک‌های در صف تا اتصال دستگاه بعدی می‌مانند.")) return;
    setBusy("disable");
    try {
      try {
        await SmsGateway.stop({ clear: true });
      } catch {
        /* سرویس ممکن است از قبل مرده باشد */
      }
      setRuntime(EMPTY_RUNTIME);
      const s = await setSmsDevice("disable");
      setStatus(s);
      toast.success("پل دستگاه غیرفعال شد");
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setBusy("");
    }
  };

  const copyToken = async () => {
    if (!status?.deviceToken) return;
    try {
      await navigator.clipboard.writeText(status.deviceToken);
      toast.success("توکن کپی شد");
    } catch {
      setShowToken(true);
      toast.error("کپی خودکار ممکن نشد — توکن را دستی کپی کنید");
    }
  };

  const modeLabel =
    status?.mode === "panel"
      ? "پنل پیامک سازمانی"
      : status?.mode === "device"
        ? "پل دستگاه (گوشی شخصی)"
        : "پیکربندی نشده";

  const gatewayActive = native && runtime.configured && runtime.running;

  return (
    <Sheet open={open} onClose={onClose} title="تنظیمات پیامک">
      {loading && !status ? (
        <p className="py-6 text-center text-[13.5px] font-bold text-cmuted">در حال بارگذاری...</p>
      ) : (
        <div className="space-y-3">
          {/* روش فعلی ارسال */}
          <div className="flex items-center justify-between rounded-xl border border-cborder bg-ccard2 px-3.5 py-3">
            <p className="text-[13.5px] font-extrabold">روش فعلی ارسال</p>
            <span
              className={
                "rounded-full px-2 py-0.5 text-[11.5px] font-extrabold " +
                (status?.mode === "device"
                  ? "bg-csuccess/10 text-csuccess"
                  : status?.mode === "panel"
                    ? "bg-cprimary-soft text-cprimary"
                    : "bg-cwarn/10 text-cwarn")
              }
            >
              {modeLabel}
            </span>
          </div>

          {status?.mode === "panel" ? (
            <p className="rounded-xl bg-ccard2 px-3.5 py-3 text-[12.5px] font-semibold leading-5 text-cmuted">
              ارسال از طریق پنل پیامک سازمانی انجام می‌شود. برای استفاده از سیم‌کارت شخصی، متغیرهای
              پنل را از سرور حذف کنید و سپس درگاه را فعال کنید.
            </p>
          ) : native ? (
            /* ---------------- APK: درگاه داخلی با یک لمس ---------------- */
            !status?.deviceEnabled ? (
              <section className="space-y-3 rounded-2xl border border-cborder bg-ccard2 p-4">
                <div className="flex items-center gap-3">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-csuccess/15 text-csuccess">
                    <Smartphone size={20} aria-hidden />
                  </span>
                  <div>
                    <p className="text-[14.5px] font-extrabold">ارسال با سیم‌کارت همین گوشی</p>
                    <p className="mt-0.5 text-[12px] leading-5 text-cmuted">
                      همهٔ تنظیمات خودکار داخل همین برنامه انجام می‌شود — بدون نصب چیز دیگری
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={busy === "activate"}
                  onClick={() => void activateHere()}
                  className="flex min-h-[50px] w-full items-center justify-center gap-2 rounded-xl bg-cprimary text-[15px] font-extrabold text-white transition-transform active:scale-[0.98] disabled:opacity-60"
                >
                  <MessageSquareText size={16} aria-hidden />
                  {busy === "activate" ? "در حال فعال‌سازی..." : "فعال‌سازی روی این گوشی"}
                </button>
                <p className="rounded-xl bg-ccard px-3 py-2.5 text-[11.5px] font-semibold leading-5 text-cmuted">
                  هنگام فعال‌سازی یک بار اجازهٔ ارسال پیامک از شما پرسیده می‌شود. هزینهٔ هر پیامک طبق
                  تعرفهٔ سیم‌کارت شماست و ارسال حتی با بسته بودن برنامه ادامه پیدا می‌کند.
                </p>
              </section>
            ) : (
              <section className="space-y-3 rounded-2xl border border-cborder bg-ccard2 p-4">
                <div className="flex items-center gap-3">
                  <span
                    className={
                      "flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl " +
                      (gatewayActive ? "bg-csuccess/15 text-csuccess" : "bg-cwarn/10 text-cwarn")
                    }
                  >
                    {gatewayActive ? <CheckCircle2 size={20} aria-hidden /> : <Smartphone size={20} aria-hidden />}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-[14.5px] font-extrabold">درگاه روی این گوشی</p>
                    <p
                      className={
                        "mt-0.5 text-[12.5px] font-bold " + (gatewayActive ? "text-csuccess" : "text-cwarn")
                      }
                    >
                      {gatewayActive ? "فعال و در حال بررسی صف" : "متوقف است"}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <div className="rounded-xl border border-cborder bg-ccard px-2.5 py-2 text-center">
                    <p className="text-[10.5px] font-bold text-cmuted">در صف سرور</p>
                    <p className="num mt-0.5 text-[14px] font-extrabold">{toFa(status.pendingCount)}</p>
                  </div>
                  <div className="rounded-xl border border-cborder bg-ccard px-2.5 py-2 text-center">
                    <p className="text-[10.5px] font-bold text-cmuted">ارسال موفق</p>
                    <p className="num mt-0.5 text-[14px] font-extrabold text-csuccess">{toFa(runtime.sentOk)}</p>
                  </div>
                  <div className="rounded-xl border border-cborder bg-ccard px-2.5 py-2 text-center">
                    <p className="text-[10.5px] font-bold text-cmuted">ناموفق</p>
                    <p className="num mt-0.5 text-[14px] font-extrabold text-cdanger">{toFa(runtime.sentFailed)}</p>
                  </div>
                </div>

                <p className="num text-center text-[11.5px] font-bold text-cmuted">
                  آخرین بررسی صف: {runtime.running ? fmtRelative(runtime.lastPollAt || Date.now()) : "—"}
                </p>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={busy === "regenerate"}
                    onClick={() => void regenerate()}
                    className="flex min-h-[46px] items-center justify-center gap-1.5 rounded-xl border border-cborder bg-ccard text-[13px] font-bold text-csoft disabled:opacity-60"
                  >
                    <RefreshCw size={14} aria-hidden />
                    توکن جدید
                  </button>
                  {runtime.running ? (
                    <button
                      type="button"
                      disabled={busy === "stop"}
                      onClick={() => void stopHere()}
                      className="flex min-h-[46px] items-center justify-center gap-1.5 rounded-xl border border-cborder bg-ccard text-[13px] font-bold text-csoft disabled:opacity-60"
                    >
                      <Square size={13} aria-hidden />
                      توقف ارسال
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={busy === "activate"}
                      onClick={() => void activateHere()}
                      className="flex min-h-[46px] items-center justify-center gap-1.5 rounded-xl bg-cprimary text-[13px] font-extrabold text-white disabled:opacity-60"
                    >
                      <Smartphone size={14} aria-hidden />
                      فعال‌سازی دوباره
                    </button>
                  )}
                </div>
                <button
                  type="button"
                  disabled={busy === "disable"}
                  onClick={() => void disableAll()}
                  className="flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl border border-cdanger/40 bg-cdanger/10 text-[13px] font-bold text-cdanger disabled:opacity-60"
                >
                  <Trash2 size={14} aria-hidden />
                  غیرفعال‌سازی کامل پل
                </button>
              </section>
            )
          ) : /* ---------------- وب: توکن + اسکریپت عامل (روش قبلی) ---------------- */
            !status?.deviceEnabled ? (
              <>
                <p className="rounded-xl bg-ccard2 px-3.5 py-3 text-[12.5px] font-semibold leading-5 text-cmuted">
                  ساده‌ترین راه: آخرین نسخهٔ برنامهٔ اندروید (APK) را روی گوشی نصب کنید — فعال‌سازی
                  درگاه با یک لمس از داخل خود برنامه انجام می‌شود. این صفحه برای روش Termux است.
                </p>
                <button
                  type="button"
                  disabled={busy === "activate"}
                  onClick={() => {
                    setBusy("activate");
                    setSmsDevice("enable")
                      .then((s) => {
                        setStatus(s);
                        toast.success("پل دستگاه فعال شد — حالا اسکریپت عامل را روی گوشی نصب کنید");
                      })
                      .catch((e) => toast.error(errorMessage(e)))
                      .finally(() => setBusy(""));
                  }}
                  className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-cprimary text-[15px] font-extrabold text-white active:scale-[0.98]"
                >
                  <Smartphone size={15} aria-hidden />
                  {busy === "activate" ? "در حال فعال‌سازی..." : "فعال‌سازی پل دستگاه"}
                </button>
              </>
            ) : (
              <div className="space-y-2.5">
                <div className="grid grid-cols-2 gap-2">
                  <div className="rounded-xl border border-cborder bg-ccard2 px-3 py-2.5">
                    <p className="text-[11px] font-bold text-cmuted">وضعیت دستگاه</p>
                    <p className={"mt-0.5 text-[13px] font-extrabold " + (status.deviceOnline ? "text-csuccess" : "text-cwarn")}>
                      {status.deviceOnline ? "● متصل" : "آفلاین"}
                    </p>
                  </div>
                  <div className="num rounded-xl border border-cborder bg-ccard2 px-3 py-2.5">
                    <p className="text-[11px] font-bold text-cmuted">در صف ارسال</p>
                    <p className="mt-0.5 text-[13px] font-extrabold">{toFa(status.pendingCount)}</p>
                  </div>
                </div>
                <div className="rounded-xl border border-cborder bg-ccard2 px-3 py-2.5">
                  <p className="text-[11px] font-bold text-cmuted">آخرین ارتباط: {fmtRelative(status.deviceLastSeen)}</p>
                </div>

                <div className="rounded-xl border border-cborder bg-ccard2 px-3 py-2.5">
                  <div className="mb-1 flex items-center justify-between">
                    <p className="text-[11.5px] font-bold text-cmuted">توکن دستگاه</p>
                    <div className="flex gap-1.5">
                      <button
                        type="button"
                        onClick={() => void copyToken()}
                        className="flex items-center gap-1 rounded-lg border border-cborder bg-ccard px-2 py-1 text-[11px] font-bold text-csoft"
                      >
                        <Copy size={11} aria-hidden />
                        کپی
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowToken((v) => !v)}
                        className="rounded-lg border border-cborder bg-ccard px-2 py-1 text-[11px] font-bold text-csoft"
                      >
                        {showToken ? "پنهان" : "نمایش"}
                      </button>
                    </div>
                  </div>
                  <p dir="ltr" className="truncate text-left font-mono text-[11.5px] text-csoft">
                    {showToken ? status.deviceToken : "•".repeat(Math.min(40, status.deviceToken?.length ?? 0))}
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={busy === "regenerate"}
                    onClick={() => void regenerate()}
                    className="flex min-h-[46px] items-center justify-center gap-1.5 rounded-xl border border-cborder bg-ccard2 text-[13.5px] font-bold text-csoft"
                  >
                    <RefreshCw size={14} aria-hidden />
                    بازتولید توکن
                  </button>
                  <button
                    type="button"
                    disabled={busy === "disable"}
                    onClick={() => void disableAll()}
                    className="flex min-h-[46px] items-center justify-center gap-1.5 rounded-xl border border-cdanger/40 bg-cdanger/10 text-[13.5px] font-bold text-cdanger"
                  >
                    <Trash2 size={14} aria-hidden />
                    غیرفعال‌سازی
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => window.open(smsDeviceAgentUrl(), "_blank")}
                  className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border border-cborder bg-ccard2 text-[14px] font-bold text-csoft"
                >
                  <Download size={15} aria-hidden />
                  دانلود اسکریپت عامل گوشی
                </button>

                <ol className="list-inside list-decimal space-y-1 rounded-xl bg-ccard2 px-3.5 py-3 text-[12px] font-semibold leading-6 text-cmuted">
                  <li>Termux و Termux:API را از F-Droid نصب کنید.</li>
                  <li>
                    در Termux: <span dir="ltr" className="font-mono">pkg install -y termux-api jq</span>
                  </li>
                  <li>به Termux:API مجوز SMS بدهید.</li>
                  <li>اسکریپت را دانلود و اجرا کنید: <span dir="ltr" className="font-mono">bash sms-device-agent.sh</span></li>
                </ol>
              </div>
            )}
        </div>
      )}
    </Sheet>
  );
}
