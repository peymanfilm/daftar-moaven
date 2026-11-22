"use client";

// بخش وب برگهٔ تنظیمات پیامک (روش قبلی مرورگر دسکتاپ) — فعال‌سازی پل دستگاه
// و نمایش توکن به‌همراه دستورالعمل اسکریپت عامل Termux.
// از SmsSettingsSheet به‌صورت مکانیکی منتقل شده است (شناسه‌ها دست‌نخورده).

import { Copy, Download, RefreshCw, Smartphone, Trash2 } from "lucide-react";
import type { Dispatch, SetStateAction } from "react";
import { setSmsDevice, smsDeviceAgentUrl, type SmsDeviceStatus } from "@/lib/endpoints";
import { toast } from "sonner";
import { errorMessage } from "@/lib/api";
import { toFa } from "@/lib/format";
import { fmtRelative, type SmsBusy } from "./SmsSettingsSheetMeta";

export function SmsSettingsSheetWeb({
  status,
  busy,
  showToken,
  setShowToken,
  setBusy,
  setStatus,
  copyToken,
  regenerate,
  disableAll,
}: {
  status: SmsDeviceStatus | null;
  busy: SmsBusy;
  showToken: boolean;
  setShowToken: Dispatch<SetStateAction<boolean>>;
  setBusy: Dispatch<SetStateAction<SmsBusy>>;
  setStatus: Dispatch<SetStateAction<SmsDeviceStatus | null>>;
  copyToken: () => Promise<void>;
  regenerate: () => Promise<void>;
  disableAll: () => Promise<void>;
}) {
  return (
            /* ---------------- وب: توکن + اسکریپت عامل (روش قبلی) ---------------- */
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
            )
  );
}
