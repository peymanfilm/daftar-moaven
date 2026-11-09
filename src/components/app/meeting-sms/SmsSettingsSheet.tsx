"use client";

// برگهٔ تنظیمات پیامک (اپ موبایل) — مدیریت «پل دستگاه»
// ارسال پیامک با سیم‌کارت گوشی شخصی، بدون خرید هیچ پنل پیامکی

import { useCallback, useEffect, useState } from "react";
import { Copy, Download, RefreshCw, Smartphone, Trash2 } from "lucide-react";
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

export function SmsSettingsSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [status, setStatus] = useState<SmsDeviceStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<"" | "enable" | "regenerate" | "disable">("");
  const [showToken, setShowToken] = useState(false);

  const load = useCallback(async () => {
    try {
      setStatus(await fetchSmsDeviceStatus());
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!open) return;
    setLoading(true);
    setShowToken(false);
    void load();
    const t = setInterval(() => void load(), 10_000);
    return () => clearInterval(t);
  }, [open, load]);

  const act = async (action: "enable" | "regenerate" | "disable") => {
    if (action === "disable" && !window.confirm("پل دستگاه غیرفعال شود؟")) return;
    if (action === "regenerate" && !window.confirm("توکن جدید ساخته شود؟ اسکریپت عامل باید دوباره گرفته شود.")) return;
    setBusy(action);
    try {
      const s = await setSmsDevice(action);
      setStatus(s);
      if (action === "enable") toast.success("پل دستگاه فعال شد — اسکریپت عامل را روی گوشی نصب کنید");
      if (action === "regenerate") toast.success("توکن جدید ساخته شد");
      if (action === "disable") toast.success("پل دستگاه غیرفعال شد");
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

  return (
    <Sheet open={open} onClose={onClose} title="تنظیمات پیامک">
      {loading && !status ? (
        <p className="py-6 text-center text-[13.5px] font-bold text-cmuted">در حال بارگذاری...</p>
      ) : (
        <div className="space-y-3">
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
              ارسال از طریق پنل پیامک سازمانی انجام می‌شود. برای استفاده از سیم‌کارت شخصی، پل دستگاه
              را از نسخهٔ وب فعال کنید یا متغیرهای پنل را از سرور حذف کنید.
            </p>
          ) : !status?.deviceEnabled ? (
            <>
              <p className="rounded-xl bg-ccard2 px-3.5 py-3 text-[12.5px] font-semibold leading-5 text-cmuted">
                پیامک‌ها با سیم‌کارت گوشی اندروید خودتان ارسال می‌شود — بدون خرید پنل پیامکی و بدون
                هیچ سرویس واسط. هزینهٔ هر پیامک طبق تعرفهٔ سیم‌کارت شماست.
              </p>
              <button
                type="button"
                disabled={busy === "enable"}
                onClick={() => void act("enable")}
                className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-cprimary text-[15px] font-extrabold text-white active:scale-[0.98]"
              >
                <Smartphone size={15} aria-hidden />
                فعال‌سازی پل دستگاه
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
                  onClick={() => void act("regenerate")}
                  className="flex min-h-[46px] items-center justify-center gap-1.5 rounded-xl border border-cborder bg-ccard2 text-[13.5px] font-bold text-csoft"
                >
                  <RefreshCw size={14} aria-hidden />
                  بازتولید توکن
                </button>
                <button
                  type="button"
                  disabled={busy === "disable"}
                  onClick={() => void act("disable")}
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
