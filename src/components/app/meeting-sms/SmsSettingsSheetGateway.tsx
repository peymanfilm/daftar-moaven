"use client";

// بخش درگاه داخلی APK در برگهٔ تنظیمات پیامک — فعال‌سازی با یک لمس و
// وضعیت سرویس پیش‌زمینه (شمارنده‌های صف، توقف، توکن جدید، غیرفعال‌سازی کامل).
// از SmsSettingsSheet به‌صورت مکانیکی منتقل شده است (شناسه‌ها دست‌نخورده).

import { CheckCircle2, MessageSquareText, RefreshCw, Smartphone, Square, Trash2 } from "lucide-react";
import type { SmsDeviceStatus } from "@/lib/endpoints";
import type { SmsGatewayRuntime } from "@/lib/native-sms-gateway";
import { toFa } from "@/lib/format";
import { fmtRelative, type SmsBusy } from "./SmsSettingsSheetMeta";

export function SmsSettingsSheetGateway({
  status,
  busy,
  runtime,
  gatewayActive,
  activateHere,
  stopHere,
  regenerate,
  disableAll,
}: {
  status: SmsDeviceStatus | null;
  busy: SmsBusy;
  runtime: SmsGatewayRuntime;
  gatewayActive: boolean;
  activateHere: () => Promise<void>;
  stopHere: () => Promise<void>;
  regenerate: () => Promise<void>;
  disableAll: () => Promise<void>;
}) {
  return (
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
  );
}
