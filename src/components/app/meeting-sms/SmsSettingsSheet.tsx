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
//
// بخش‌های نمایشی به کامپوننت‌های خواهر در همین پوشه منتقل شده‌اند
// (SmsSettingsSheetPanel/Gateway/Web/Test — به‌همراه SmsSettingsSheetMeta)
//؛ وضعیت، واکشی و کنش‌های پنل/آزمایش همین‌جا می‌مانند و کنش‌های درگاه دستگاه
// (فعال‌سازی/توقف/بازتولید/غیرفعال‌سازی) به SmsSettingsSheetActions منتقل شده‌اند.

import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Sheet } from "../Pickers";
import {
  fetchSmsSettings,
  sendSmsTest,
  updateSmsPanel,
  type SmsDeviceStatus,
  type SmsPanelView,
  type SmsSettingsStatus,
} from "@/lib/endpoints";
import { errorMessage } from "@/lib/api";
import { SmsGateway, type SmsGatewayRuntime } from "@/lib/native-sms-gateway";
import { isNative } from "@/lib/native";
import { EMPTY_RUNTIME } from "./SmsSettingsSheetMeta";
import { SmsSettingsSheetPanel } from "./SmsSettingsSheetPanel";
import { SmsSettingsSheetGateway } from "./SmsSettingsSheetGateway";
import { SmsSettingsSheetWeb } from "./SmsSettingsSheetWeb";
import { SmsSettingsSheetTest } from "./SmsSettingsSheetTest";
import { smsGatewayActions } from "./SmsSettingsSheetActions";

export function SmsSettingsSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const native = isNative();
  const [status, setStatus] = useState<SmsDeviceStatus | null>(null);
  const [runtime, setRuntime] = useState<SmsGatewayRuntime>(EMPTY_RUNTIME);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<"" | "activate" | "stop" | "regenerate" | "disable" | "savePanel" | "clearPanel" | "test">("");
  const [showToken, setShowToken] = useState(false);
  const mounted = useRef(true);

  // پنل پیامک — فرم مقداردهی اولیه (تنها در بارگذاری اول پر می‌شود تا تایپ کاربر پاک نشود)
  const [panel, setPanel] = useState<SmsPanelView | null>(null);
  const [panelUrl, setPanelUrl] = useState("");
  const [panelKey, setPanelKey] = useState("");
  const [panelSender, setPanelSender] = useState("");
  const formTouched = useRef(false);

  // پیامک آزمایشی
  const [testPhone, setTestPhone] = useState("");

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
      const s: SmsSettingsStatus = await fetchSmsSettings();
      if (!mounted.current) return;
      setPanel(s.panel);
      setStatus(s.device);
      if (!formTouched.current) {
        setPanelUrl(s.panel.url);
        setPanelSender(s.panel.sender);
        setPanelKey("");
      }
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
    formTouched.current = false;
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

  /** ذخیرهٔ پیکربندی پنل پیامک — مقداردهی اولیه از همین برگه */
  const savePanel = async (clear = false) => {
    setBusy(clear ? "clearPanel" : "savePanel");
    try {
      const patch = clear
        ? { smsPanelUrl: null, smsPanelApiKey: null, smsPanelSender: null }
        : {
            smsPanelUrl: panelUrl.trim(),
            ...(panelKey.trim() ? { smsPanelApiKey: panelKey.trim() } : {}),
            smsPanelSender: panelSender.trim(),
          };
      const res = await updateSmsPanel(patch);
      if (!mounted.current) return;
      setPanel(res.panel);
      setStatus((s) => (s ? { ...s, mode: res.mode } : s));
      formTouched.current = false;
      setPanelKey("");
      toast.success(clear ? "پیکربندی پنل پاک شد" : res.mode === "panel" ? "پنل پیامک ذخیره شد — حالت ارسال: پنل سازمانی" : "پنل پیامک ذخیره شد");
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      if (mounted.current) setBusy("");
    }
  };

  const runTest = async () => {
    if (!testPhone.trim()) {
      toast.error("شمارهٔ همراه گیرنده را وارد کنید");
      return;
    }
    setBusy("test");
    try {
      const r = await sendSmsTest(testPhone.trim());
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
      if (mounted.current) setBusy("");
    }
  };

  // کنش‌های درگاه دستگاه — جدا شده به SmsSettingsSheetActions (فقط جابجایی کد)
  const { activateHere, stopHere, regenerate, disableAll } = smsGatewayActions({
    runtime,
    setBusy,
    setStatus,
    setRuntime,
  });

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

          {/* پنل پیامک سازمانی — مقداردهی اولیه از همین برگه */}
          <SmsSettingsSheetPanel
            panel={panel}
            panelUrl={panelUrl}
            panelKey={panelKey}
            panelSender={panelSender}
            busy={busy}
            formTouchedRef={formTouched}
            setPanelUrl={setPanelUrl}
            setPanelKey={setPanelKey}
            setPanelSender={setPanelSender}
            savePanel={savePanel}
          />

          {status?.mode === "panel" ? (
            <p className="rounded-xl bg-ccard2 px-3.5 py-3 text-[12.5px] font-semibold leading-5 text-cmuted">
              ارسال فعلی از طریق پنل پیامک سازمانی انجام می‌شود. برای استفاده از سیم‌کارت شخصی،
              پیکربندی پنل را «پاک کنید» و سپس درگاه را فعال کنید.
            </p>
          ) : native ? (
            <SmsSettingsSheetGateway
              status={status}
              busy={busy}
              runtime={runtime}
              gatewayActive={gatewayActive}
              activateHere={activateHere}
              stopHere={stopHere}
              regenerate={regenerate}
              disableAll={disableAll}
            />
          ) : (
            /* ---------------- وب: توکن + اسکریپت عامل (روش قبلی) ---------------- */
            <SmsSettingsSheetWeb
              status={status}
              busy={busy}
              showToken={showToken}
              setShowToken={setShowToken}
              setBusy={setBusy}
              setStatus={setStatus}
              copyToken={copyToken}
              regenerate={regenerate}
              disableAll={disableAll}
            />
          )}

          {/* پیامک آزمایشی — راستی‌آزمایی تنظیمات */}
          <SmsSettingsSheetTest
            testPhone={testPhone}
            setTestPhone={setTestPhone}
            busy={busy}
            runTest={runTest}
          />
        </div>
      )}
    </Sheet>
  );
}
