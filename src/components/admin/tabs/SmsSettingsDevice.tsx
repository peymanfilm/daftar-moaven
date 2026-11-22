"use client";

// بخش «۲) پل دستگاه» کارت تنظیمات پیامک — ارسال با سیم‌کارت گوشی شخصی (اندروید)
// از SmsSettingsCard جدا شده؛ فقط جابه‌جایی کد بدون تغییر رفتار.
// منطق (deviceAct/copyToken) نزد کارت اصلی می‌ماند و با props تزریق می‌شود.

import { type Dispatch, type SetStateAction } from "react";
import { Copy, Download, HelpCircle, RefreshCw, Smartphone, Trash2 } from "lucide-react";
import { smsDeviceAgentUrl, type SmsSettingsStatus } from "@/lib/admin-api";
import { toFa } from "@/lib/format";
import { AdminButton, Badge } from "../ui";

function fmtRelative(iso: string | null): string {
  if (!iso) return "—";
  const diff = Date.now() - new Date(iso).getTime();
  const min = Math.floor(diff / 60000);
  if (min < 1) return "همین حالا";
  if (min < 60) return `${toFa(min)} دقیقه پیش`;
  const h = Math.floor(min / 60);
  if (h < 24) return `${toFa(h)} ساعت پیش`;
  return `${toFa(Math.floor(h / 24))} روز پیش`;
}

export function SmsSettingsDevice({
  device,
  busyDevice,
  showToken,
  setShowToken,
  showHelp,
  setShowHelp,
  onDeviceAct,
  onCopyToken,
}: {
  device: SmsSettingsStatus["device"];
  busyDevice: "" | "enable" | "regenerate" | "disable";
  showToken: boolean;
  setShowToken: Dispatch<SetStateAction<boolean>>;
  showHelp: boolean;
  setShowHelp: Dispatch<SetStateAction<boolean>>;
  onDeviceAct: (action: "enable" | "regenerate" | "disable") => void;
  onCopyToken: () => void;
}) {
  return (
    <div className="border-b border-cborder px-4 py-4">
      <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
        <p className="flex items-center gap-1.5 text-[13.5px] font-extrabold">
          <Smartphone size={15} className="text-cprimary" aria-hidden />
          پل دستگاه — ارسال با سیم‌کارت گوشی شخصی
        </p>
        {device.deviceEnabled &&
          (device.deviceOnline ? <Badge tone="success">● متصل</Badge> : <Badge tone="warn">آفلاین</Badge>)}
      </div>

      {!device.deviceEnabled ? (
        <>
          <p className="text-[12.5px] font-semibold leading-5 text-cmuted">
            پیامک‌ها با سیم‌کارت گوشی اندروید خودتان ارسال می‌شود — بدون خرید پنل پیامکی و بدون هیچ
            سرویس واسط. هزینهٔ هر پیامک طبق تعرفهٔ سیم‌کارت شماست.
          </p>
          <div className="mt-3 flex justify-end">
            <AdminButton tone="primary" busy={busyDevice === "enable"} onClick={() => void onDeviceAct("enable")}>
              <Smartphone size={14} />
              فعال‌سازی پل دستگاه
            </AdminButton>
          </div>
        </>
      ) : (
        <div className="space-y-2.5">
          <div className="grid grid-cols-2 gap-2 text-[12.5px] font-semibold sm:grid-cols-3">
            <p className="rounded-lg border border-cborder bg-ccard2 px-3 py-2">
              آخرین ارتباط: <span className="text-csoft">{fmtRelative(device.deviceLastSeen)}</span>
            </p>
            <p className="num rounded-lg border border-cborder bg-ccard2 px-3 py-2">
              در صف ارسال: <span className="text-csoft">{toFa(device.pendingCount)}</span>
            </p>
            <p className="rounded-lg border border-cborder bg-ccard2 px-3 py-2 max-sm:col-span-2">
              فعال بودن پل: <span className={device.deviceOnline ? "text-csuccess" : "text-cwarn"}>{device.deviceOnline ? "در حال برداشت صف" : "در انتظار اتصال گوشی"}</span>
            </p>
          </div>

          <div className="rounded-lg border border-cborder bg-ccard2 px-3 py-2.5">
            <div className="mb-1 flex items-center justify-between gap-2">
              <p className="text-[12px] font-bold text-cmuted">توکن دستگاه</p>
              <div className="flex gap-1.5">
                <button
                  type="button"
                  onClick={() => void onCopyToken()}
                  className="inline-flex items-center gap-1 rounded-lg border border-cborder bg-ccard px-2 py-1 text-[11.5px] font-bold text-csoft transition-colors hover:text-cprimary"
                >
                  <Copy size={12} aria-hidden />
                  کپی
                </button>
                <button
                  type="button"
                  onClick={() => setShowToken((v) => !v)}
                  className="rounded-lg border border-cborder bg-ccard px-2 py-1 text-[11.5px] font-bold text-csoft transition-colors hover:text-cprimary"
                >
                  {showToken ? "پنهان" : "نمایش"}
                </button>
              </div>
            </div>
            <p dir="ltr" className="truncate text-left font-mono text-[12px] text-csoft">
              {showToken ? device.deviceToken : "•".repeat(Math.min(40, device.deviceToken?.length ?? 0))}
            </p>
          </div>

          <div className="flex flex-wrap justify-end gap-2">
            <AdminButton onClick={() => setShowHelp((v) => !v)}>
              <HelpCircle size={14} />
              راهنمای فعال‌سازی
            </AdminButton>
            <AdminButton busy={busyDevice === "regenerate"} onClick={() => void onDeviceAct("regenerate")}>
              <RefreshCw size={14} />
              بازتولید توکن
            </AdminButton>
            <AdminButton tone="danger" busy={busyDevice === "disable"} onClick={() => void onDeviceAct("disable")}>
              <Trash2 size={14} />
              غیرفعال‌سازی
            </AdminButton>
            <AdminButton tone="primary" onClick={() => window.open(smsDeviceAgentUrl(), "_blank")}>
              <Download size={14} />
              دانلود اسکریپت عامل
            </AdminButton>
          </div>

          {showHelp && (
            <div className="space-y-2.5">
              <div className="rounded-lg border border-csuccess/40 bg-csuccess/10 px-3.5 py-3 text-[12.5px] font-bold leading-6 text-csuccess">
                راه آسان (پیشنهادی): آخرین نسخهٔ برنامهٔ اندروید (APK) را نصب کنید — در تنظیمات
                برنامه فقط «فعال‌سازی روی این گوشی» را لمس کنید. تمام تنظیمات درگاه خودکار انجام
                می‌شود و نیازی به Termux و اسکریپت نیست.
              </div>
              <ol className="list-inside list-decimal space-y-1 rounded-lg border border-cborder bg-ccard2 px-3.5 py-3 text-[12.5px] font-semibold leading-6 text-csoft">
                <li>Termux را از F-Droid یا GitHub نصب کنید (نسخهٔ Play Store قدیمی است).</li>
                <li>Termux:API را نیز از همان منبع نصب کنید.</li>
                <li>
                  در Termux بنویسید: <span dir="ltr" className="font-mono">pkg install -y termux-api jq</span>
                </li>
                <li>در تنظیمات اندروید به Termux:API مجوز SMS بدهید و سیم‌کارت پیش‌فرض پیامک را انتخاب کنید.</li>
                <li>
                  اسکریپت عامل را دانلود و اجرا کنید: <span dir="ltr" className="font-mono">bash sms-device-agent.sh</span>
                </li>
                <li>دستگاه در همین کارت «متصل» نمایش داده می‌شود و پیامک‌ها خودکار ارسال می‌شود.</li>
              </ol>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
