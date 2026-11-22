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
import { CheckCircle2, FlaskConical } from "lucide-react";
import { toast } from "sonner";
import {
  fetchSmsSettings,
  sendSmsTest,
  setSmsDevice,
  updateSmsPanel,
  type SmsSettingsStatus,
} from "@/lib/admin-api";
import { errorMessage } from "@/lib/api";
import { toFa } from "@/lib/format";
import { AdminButton, AdminCard, Badge, CardHeader, Field, inputClass } from "../ui";
import { SmsSettingsPanel } from "./SmsSettingsPanel";
import { SmsSettingsDevice } from "./SmsSettingsDevice";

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
      <SmsSettingsPanel
        panel={status.panel}
        panelUrl={panelUrl}
        setPanelUrl={setPanelUrl}
        panelKey={panelKey}
        setPanelKey={setPanelKey}
        panelSender={panelSender}
        setPanelSender={setPanelSender}
        savingPanel={savingPanel}
        onSave={(clear) => void savePanel(clear)}
      />

      {/* ۲) پل دستگاه */}
      <SmsSettingsDevice
        device={device}
        busyDevice={busyDevice}
        showToken={showToken}
        setShowToken={setShowToken}
        showHelp={showHelp}
        setShowHelp={setShowHelp}
        onDeviceAct={(action) => void deviceAct(action)}
        onCopyToken={() => void copyToken()}
      />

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
