"use client";

// دیالوگ تنظیمات پیامک — مدیریت «پل دستگاه» (ارسال با سیم‌کارت گوشی شخصی، بدون پنل)
//
// سه حالت ارسال:
//   panel  — پنل پیامک سازمانی (SMS_PROVIDER_URL)
//   device — پل دستگاه: گوشی اندروید با اسکریپت عامل، صف سرور را می‌برد و با
//            سیم‌کارت شخصی می‌فرستد؛ هیچ واسطه و هیچ پنلی در کار نیست
//   none   — پیکربندی نشده
//
// این دیالوگ وضعیت اتصال دستگاه، توکن، دانلود اسکریپت عامل و راهنمای نصب را
// نمایش می‌دهد و امکان فعال‌سازی/بازتولید/غیرفعال‌سازی را می‌دهد.

import { useCallback, useEffect, useState } from "react";
import {
  Copy,
  Download,
  HelpCircle,
  RefreshCw,
  Smartphone,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import {
  fetchSmsDeviceStatus,
  setSmsDevice,
  smsDeviceAgentUrl,
  type SmsDeviceStatus,
} from "@/lib/admin-api";
import { errorMessage } from "@/lib/api";
import { toFa } from "@/lib/format";
import { AdminButton, AdminDialog, Badge } from "../ui";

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

export function SmsSettingsDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [status, setStatus] = useState<SmsDeviceStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<"" | "enable" | "regenerate" | "disable">("");
  const [showToken, setShowToken] = useState(false);
  const [showHelp, setShowHelp] = useState(false);

  const load = useCallback(async () => {
    try {
      const s = await fetchSmsDeviceStatus();
      setStatus(s);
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
    // تازه‌سازی وضعیت اتصال هر ۱۰ ثانیه تا دیالوگ باز است
    const t = setInterval(() => void load(), 10_000);
    return () => clearInterval(t);
  }, [open, load]);

  const act = async (action: "enable" | "regenerate" | "disable") => {
    if (action === "disable") {
      const okNow = window.confirm(
        "پل دستگاه غیرفعال شود؟ پیامک‌های در صف تا اتصال مجدد دستگاه در صف می‌مانند.",
      );
      if (!okNow) return;
    }
    if (action === "regenerate" && !window.confirm("توکن جدید ساخته شود؟ دستگاه فعلی با توکن قبلی دیگر کار نمی‌کند و باید اسکریپت را دوباره بگیرید.")) return;
    setBusy(action);
    try {
      const s = await setSmsDevice(action);
      setStatus(s);
      if (action === "enable") toast.success("پل دستگاه فعال شد — حالا اسکریپت عامل را روی گوشی نصب کنید");
      if (action === "regenerate") toast.success("توکن جدید ساخته شد — اسکریپت عامل را دوباره دانلود کنید");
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

  const mode = status?.mode ?? "none";
  const modeBadge =
    mode === "panel" ? (
      <Badge tone="primary">پنل پیامک سازمانی</Badge>
    ) : mode === "device" ? (
      <Badge tone="success">پل دستگاه (گوشی شخصی)</Badge>
    ) : (
      <Badge tone="warn">پیکربندی نشده</Badge>
    );

  return (
    <AdminDialog
      open={open}
      onClose={onClose}
      wide
      title="تنظیمات پیامک"
      subtitle="روش ارسال دعوت‌نامه، یادآوری و اطلاع‌رسانی لغو"
    >
      {loading && !status ? (
        <p className="py-6 text-center text-[13.5px] font-bold text-cmuted">در حال بارگذاری...</p>
      ) : (
        <div className="space-y-3">
          {/* روش فعلی ارسال */}
          <div className="flex items-center justify-between gap-2 rounded-xl border border-cborder bg-ccard2/60 px-3.5 py-3">
            <p className="text-[13.5px] font-extrabold">روش فعلی ارسال</p>
            {modeBadge}
          </div>

          {mode === "panel" && (
            <p className="rounded-xl border border-cborder bg-ccard2/40 px-3.5 py-3 text-[12.5px] font-semibold leading-5 text-cmuted">
              ارسال از طریق پنل پیامک سازمانی انجام می‌شود (SMS_PROVIDER_URL). برای استفاده از
              سیم‌کارت شخصی به‌جای پنل، متغیرهای پنل را از تنظیمات سرور حذف کنید و پل دستگاه را فعال کنید.
            </p>
          )}

          {/* پل دستگاه */}
          <div className="rounded-xl border border-cborder bg-ccard2/60 p-3.5">
            <div className="mb-2.5 flex items-center justify-between gap-2">
              <p className="flex items-center gap-1.5 text-[13.5px] font-extrabold">
                <Smartphone size={15} className="text-cprimary" aria-hidden />
                پل دستگاه — ارسال با گوشی شخصی
              </p>
              {status?.deviceEnabled &&
                (status.deviceOnline ? (
                  <Badge tone="success">● دستگاه متصل</Badge>
                ) : (
                  <Badge tone="warn">آفلاین</Badge>
                ))}
            </div>

            {!status?.deviceEnabled ? (
              <>
                <p className="text-[12.5px] font-semibold leading-5 text-cmuted">
                  پیامک‌ها با سیم‌کارت گوشی اندروید خودتان ارسال می‌شود — بدون خرید پنل پیامکی و
                  بدون هیچ سرویس واسط. هزینهٔ هر پیامک طبق تعرفهٔ سیم‌کارت شماست.
                </p>
                <div className="mt-3 flex justify-end">
                  <AdminButton tone="primary" busy={busy === "enable"} onClick={() => void act("enable")}>
                    <Smartphone size={14} />
                    فعال‌سازی پل دستگاه
                  </AdminButton>
                </div>
              </>
            ) : (
              <div className="space-y-2.5">
                <div className="grid grid-cols-2 gap-2 text-[12.5px] font-semibold">
                  <p className="rounded-lg border border-cborder bg-ccard px-3 py-2">
                    آخرین ارتباط:
                    <span className="mr-1 text-csoft">{fmtRelative(status.deviceLastSeen)}</span>
                  </p>
                  <p className="num rounded-lg border border-cborder bg-ccard px-3 py-2">
                    در صف ارسال:
                    <span className="mr-1 text-csoft">{toFa(status.pendingCount)}</span>
                  </p>
                </div>

                {/* توکن دستگاه */}
                <div className="rounded-lg border border-cborder bg-ccard px-3 py-2.5">
                  <div className="mb-1 flex items-center justify-between gap-2">
                    <p className="text-[12px] font-bold text-cmuted">توکن دستگاه</p>
                    <div className="flex gap-1.5">
                      <button
                        type="button"
                        onClick={() => void copyToken()}
                        className="inline-flex items-center gap-1 rounded-lg border border-cborder bg-ccard2 px-2 py-1 text-[11.5px] font-bold text-csoft transition-colors hover:text-cprimary"
                      >
                        <Copy size={12} aria-hidden />
                        کپی
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowToken((v) => !v)}
                        className="rounded-lg border border-cborder bg-ccard2 px-2 py-1 text-[11.5px] font-bold text-csoft transition-colors hover:text-cprimary"
                      >
                        {showToken ? "پنهان" : "نمایش"}
                      </button>
                    </div>
                  </div>
                  <p dir="ltr" className="truncate text-left font-mono text-[12px] text-csoft">
                    {showToken ? status.deviceToken : "•".repeat(Math.min(40, status.deviceToken?.length ?? 0))}
                  </p>
                </div>

                <div className="flex flex-wrap justify-end gap-2">
                  <AdminButton onClick={() => setShowHelp((v) => !v)}>
                    <HelpCircle size={14} />
                    راهنمای نصب
                  </AdminButton>
                  <AdminButton busy={busy === "regenerate"} onClick={() => void act("regenerate")}>
                    <RefreshCw size={14} />
                    بازتولید توکن
                  </AdminButton>
                  <AdminButton tone="danger" busy={busy === "disable"} onClick={() => void act("disable")}>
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
                      راه آسان (پیشنهادی): آخرین نسخهٔ برنامهٔ اندروید (APK ۱.۸) را نصب کنید — در
                      تنظیمات برنامه فقط «فعال‌سازی روی این گوشی» را لمس کنید. تمام تنظیمات درگاه
                      خودکار انجام می‌شود و نیازی به Termux و اسکریپت نیست.
                    </div>
                    <ol className="list-inside list-decimal space-y-1.5 rounded-lg border border-cborder bg-ccard px-3.5 py-3 text-[12.5px] font-semibold leading-6 text-csoft">
                      <li>Termux را از F-Droid یا GitHub نصب کنید (نسخهٔ Play Store قدیمی است).</li>
                      <li>Termux:API را نیز از همان منبع نصب کنید.</li>
                      <li>
                        در Termux بنویسید: <span dir="ltr" className="font-mono">pkg install -y termux-api jq</span>
                      </li>
                      <li>در تنظیمات اندروید به Termux:API مجوز SMS بدهید و سیم‌کارت پیش‌فرض پیامک را انتخاب کنید.</li>
                      <li>اسکریپت عامل را دانلود و در Termux اجرا کنید: <span dir="ltr" className="font-mono">bash sms-device-agent.sh</span></li>
                      <li>بماند باز، دستگاه در همین صفحه «متصل» نمایش داده می‌شود و پیامک‌ها خودکار با سیم‌کارت شما ارسال می‌شود.</li>
                    </ol>
                  </div>
                )}
              </div>
            )}
          </div>

          <p className="text-[11.5px] font-semibold leading-5 text-cmuted">
            نکتهٔ امنیتی: توکن دستگاه فقط دفتر می‌بیند و هر لحظه قابل بازتولید است. متن پیامک‌ها و
            شماره‌ها فقط بین سرور خودتان و گوشی خودتان رد و بدل می‌شود و هیچ سرویس ثالثی در میان نیست.
          </p>
        </div>
      )}
    </AdminDialog>
  );
}
