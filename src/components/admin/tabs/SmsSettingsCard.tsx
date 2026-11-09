"use client";

// کارت تنظیمات پیامک — در تب «تنظیمات» پنل مدیریت
//
// همهٔ مقداردهی‌های اولیهٔ پیامک (که در ثبت رویداد و دعوت‌نامه استفاده می‌شود)
// از همین کارت انجام می‌شود:
//   ۱) پنل پیامک سازمانی — آدرس REST، کلید API و خط ارسال (ذخیره در دیتابیس)
//   ۲) پل دستگاه — گوشی اندروید با درگاه داخلی APK (فعال‌سازی یک‌ضربه‌ای)
//   ۳) پیامک آزمایشی — راستی‌آزمایی صادقانهٔ تنظیمات
//
// کلید API فقط ماسک نمایش داده می‌شود و هرگز کامل به مرورگر برنمی‌گردد.

import { useCallback, useEffect, useRef, useState } from "react";
import {
  CheckCircle2,
  Copy,
  Download,
  Eraser,
  FlaskConical,
  HelpCircle,
  KeyRound,
  RefreshCw,
  Save,
  Smartphone,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import {
  fetchSmsSettings,
  sendSmsTest,
  setSmsDevice,
  smsDeviceAgentUrl,
  updateSmsPanel,
  type SmsSettingsStatus,
} from "@/lib/admin-api";
import { errorMessage } from "@/lib/api";
import { toFa } from "@/lib/format";
import { AdminButton, AdminCard, AdminInput, Badge, CardHeader, Field, inputClass } from "../ui";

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

function modeBadge(mode: SmsSettingsStatus["mode"]) {
  if (mode === "panel") return <Badge tone="primary">پنل پیامک سازمانی</Badge>;
  if (mode === "device") return <Badge tone="success">پل دستگاه (گوشی شخصی)</Badge>;
  return <Badge tone="warn">پیکربندی نشده</Badge>;
}

export function SmsSettingsCard() {
  const [status, setStatus] = useState<SmsSettingsStatus | null>(null);
  const [loading, setLoading] = useState(true);

  // فرم پنل
  const [panelUrl, setPanelUrl] = useState("");
  const [panelKey, setPanelKey] = useState("");
  const [panelSender, setPanelSender] = useState("");
  const [savingPanel, setSavingPanel] = useState(false);

  // پل دستگاه
  const [busyDevice, setBusyDevice] = useState<"" | "enable" | "regenerate" | "disable">("");
  const [showToken, setShowToken] = useState(false);
  const [showHelp, setShowHelp] = useState(false);

  // پیامک آزمایشی
  const [testPhone, setTestPhone] = useState("");
  const [testing, setTesting] = useState(false);

  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const load = useCallback(async () => {
    try {
      const s = await fetchSmsSettings();
      if (!mounted.current) return;
      setStatus(s);
      setPanelUrl(s.panel.url);
      setPanelSender(s.panel.sender);
      // کلید فقط ماسک می‌آید — فیلد ورودی خالی می‌ماند مگر کاربر کلید جدید بنویسد
      setPanelKey("");
    } catch (error) {
      if (mounted.current) toast.error(errorMessage(error));
    } finally {
      if (mounted.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
    const t = setInterval(() => void load(), 10_000);
    return () => clearInterval(t);
  }, [load]);

  const savePanel = async (clear = false) => {
    setSavingPanel(true);
    try {
      const patch = clear
        ? { smsPanelUrl: null, smsPanelApiKey: null, smsPanelSender: null }
        : {
            smsPanelUrl: panelUrl.trim(),
            // کلید خالی = بدون تغییر کلید ذخیره‌شده قبلی
            ...(panelKey.trim() ? { smsPanelApiKey: panelKey.trim() } : {}),
            smsPanelSender: panelSender.trim(),
          };
      const res = await updateSmsPanel(patch);
      if (!mounted.current) return;
      setStatus((s) => (s ? { ...s, mode: res.mode, panel: res.panel } : s));
      setPanelKey("");
      toast.success(
        clear
          ? "پیکربندی پنل پاک شد"
          : res.mode === "panel"
            ? "پنل پیامک ذخیره شد — حالت ارسال: پنل سازمانی"
            : "پنل پیامک ذخیره شد",
      );
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      if (mounted.current) setSavingPanel(false);
    }
  };

  const deviceAct = async (action: "enable" | "regenerate" | "disable") => {
    if (action === "disable" && !window.confirm(
      "پل دستگاه غیرفعال شود؟ پیامک‌های در صف تا اتصال مجدد دستگاه در صف می‌مانند.",
    )) return;
    if (action === "regenerate" && !window.confirm(
      "توکن جدید ساخته شود؟ دستگاه فعلی باید دوباره فعال شود.",
    )) return;
    setBusyDevice(action);
    try {
      const d = await setSmsDevice(action);
      if (!mounted.current) return;
      setStatus((s) => (s ? { ...s, device: d, mode: d.mode, smsConfigured: d.smsConfigured } : s));
      if (action === "enable") toast.success("پل دستگاه فعال شد — حالا در برنامهٔ گوشی «فعال‌سازی روی این گوشی» را لمس کنید");
      if (action === "regenerate") toast.success("توکن جدید ساخته شد — گوشی را دوباره فعال کنید");
      if (action === "disable") toast.success("پل دستگاه غیرفعال شد");
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      if (mounted.current) setBusyDevice("");
    }
  };

  const copyToken = async () => {
    const token = status?.device.deviceToken;
    if (!token) return;
    try {
      await navigator.clipboard.writeText(token);
      toast.success("توکن کپی شد");
    } catch {
      setShowToken(true);
      toast.error("کپی خودکار ممکن نشد — توکن را دستی کپی کنید");
    }
  };

  const runTest = async () => {
    if (!testPhone.trim()) {
      toast.error("شمارهٔ همراه گیرنده را وارد کنید");
      return;
    }
    setTesting(true);
    try {
      const r = await sendSmsTest(testPhone.trim());
      if (!mounted.current) return;
      if (r.mode === "device") {
        toast.success("پیام آزمایشی در صف ثبت شد", { description: r.message });
        void load();
      } else if (r.ok) {
        toast.success("پیامک آزمایشی ارسال شد ✓", { description: `وضعیت: ${r.status}` });
      } else {
        toast.error("ارسال آزمایشی ناموفق بود", { description: r.error });
      }
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      if (mounted.current) setTesting(false);
    }
  };

  if (loading && !status) {
    return (
      <AdminCard>
        <CardHeader title="پیامک سامانه" subtitle="در حال بارگذاری وضعیت..." />
        <p className="px-4 py-6 text-center text-[13.5px] font-bold text-cmuted">...</p>
      </AdminCard>
    );
  }
  if (!status) return null;

  const device = status.device;

  return (
    <AdminCard>
      <CardHeader
        title="پیامک سامانه"
        subtitle="مقداردهی اولیهٔ دعوت‌نامه، یادآوری و اطلاع‌رسانی رویدادها"
      />

      {/* نمای کلی */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-cborder px-4 py-3">
        <div className="flex items-center gap-2">
          <span className="text-[13.5px] font-extrabold">روش فعلی ارسال:</span>
          {modeBadge(status.mode)}
          {status.mode === "device" && (
            device.deviceOnline ? <Badge tone="success">● دستگاه متصل</Badge> : <Badge tone="warn">دستگاه آفلاین</Badge>
          )}
        </div>
        <div className="num flex gap-2 text-[12px] font-bold text-cmuted">
          <span>امروز: {toFa(status.today.total)} پیامک</span>
          <span className="text-csuccess">موفق {toFa(status.today.sent)}</span>
          {status.today.failed > 0 && <span className="text-cdanger">ناموفق {toFa(status.today.failed)}</span>}
        </div>
      </div>

      {/* ۱) پنل پیامک سازمانی */}
      <div className="border-b border-cborder px-4 py-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <p className="flex items-center gap-1.5 text-[13.5px] font-extrabold">
            <KeyRound size={15} className="text-cprimary" aria-hidden />
            پنل پیامک سازمانی
          </p>
          {status.panel.source === "db" && <Badge tone="primary">از تنظیمات (ذخیره‌شده)</Badge>}
          {status.panel.source === "env" && <Badge tone="neutral">از متغیر محیطی سرور</Badge>}
        </div>
        <p className="mb-3 text-[12.5px] font-semibold leading-5 text-cmuted">
          اگر پنل پیامکی خریداری کرده‌اید، آدرس سرویس و کلید را همین‌جا ذخیره کنید — دیگر نیازی به
          تغییر تنظیمات سرور نیست. کلید فعلی{" "}
          {status.panel.apiKeySet ? (
            <span className="text-csuccess">ذخیره شده ({status.panel.apiKeyMasked})</span>
          ) : (
            <span className="text-cmuted">ذخیره نشده</span>
          )}
          .
        </p>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="آدرس سرویس ارسال (URL)" className="sm:col-span-2">
            <AdminInput
              dir="ltr"
              inputMode="url"
              placeholder="https://api.example.com/sms/send"
              value={panelUrl}
              onChange={(e) => setPanelUrl(e.target.value)}
            />
          </Field>
          <Field
            label="کلید API"
            hint={status.panel.apiKeySet ? "خالی بماند = کلید فعلی حفظ می‌شود" : "توکن احراز هویت پنل"}
          >
            <AdminInput
              dir="ltr"
              type="password"
              autoComplete="off"
              placeholder={status.panel.apiKeySet ? status.panel.apiKeyMasked : "کلید API"}
              value={panelKey}
              onChange={(e) => setPanelKey(e.target.value)}
            />
          </Field>
          <Field label="خط ارسال (اختیاری)">
            <AdminInput
              dir="ltr"
              inputMode="numeric"
              placeholder="+98... یا 1000..."
              value={panelSender}
              onChange={(e) => setPanelSender(e.target.value)}
            />
          </Field>
        </div>
        <div className="mt-3 flex flex-wrap justify-end gap-2">
          {status.panel.source === "db" && (
            <AdminButton busy={savingPanel} onClick={() => void savePanel(true)}>
              <Eraser size={14} />
              پاک کردن پیکربندی
            </AdminButton>
          )}
          <AdminButton tone="primary" busy={savingPanel} disabled={!panelUrl.trim()} onClick={() => void savePanel(false)}>
            <Save size={14} />
            ذخیرهٔ پنل پیامک
          </AdminButton>
        </div>
      </div>

      {/* ۲) پل دستگاه */}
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
              <AdminButton tone="primary" busy={busyDevice === "enable"} onClick={() => void deviceAct("enable")}>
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
                    onClick={() => void copyToken()}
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
              <AdminButton busy={busyDevice === "regenerate"} onClick={() => void deviceAct("regenerate")}>
                <RefreshCw size={14} />
                بازتولید توکن
              </AdminButton>
              <AdminButton tone="danger" busy={busyDevice === "disable"} onClick={() => void deviceAct("disable")}>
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

      {/* ۳) پیامک آزمایشی */}
      <div className="px-4 py-4">
        <p className="mb-1 flex items-center gap-1.5 text-[13.5px] font-extrabold">
          <FlaskConical size={15} className="text-cprimary" aria-hidden />
          پیامک آزمایشی
        </p>
        <p className="mb-3 text-[12.5px] font-semibold leading-5 text-cmuted">
          با یک شمارهٔ واقعی تنظیمات را بیازمایید — نتیجهٔ ارسال همان‌جا صادقانه نمایش داده می‌شود
          (در حالت پل دستگاه، پیام در صف ثبت و با گوشی متصل ارسال می‌شود).
        </p>
        <div className="flex flex-wrap items-end gap-2">
          <Field label="شمارهٔ همراه گیرنده" className="min-w-[210px] flex-1">
            <input
              dir="ltr"
              inputMode="tel"
              placeholder="09123456789"
              value={testPhone}
              onChange={(e) => setTestPhone(e.target.value)}
              className={`${inputClass} num text-left`}
            />
          </Field>
          <AdminButton tone="primary" busy={testing} disabled={!testPhone.trim()} onClick={() => void runTest()}>
            <CheckCircle2 size={14} />
            ارسال آزمایشی
          </AdminButton>
        </div>
      </div>
    </AdminCard>
  );
}
