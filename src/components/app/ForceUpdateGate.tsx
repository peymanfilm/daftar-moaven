"use client";

// گیت به‌روزرسانی اپ موبایل — اجبار به نصب نسخهٔ جدید از داخل خود اپ
//
// فقط روی پلتفرم نیتیو (Capacitor) فعال است و وب کاملاً دست‌نخورده می‌ماند.
// هنگام اجرا و پس از هر بازگشت به اپ (resume)، نسخهٔ نصب‌شده با آخرین انتشار
// دفتر (GET /api/app-version) مقایسه می‌شود:
//  - قدیمی‌تر از حد مجاز → صفحهٔ تمام‌صفحهٔ غیرقابل‌بستن با دکمهٔ دانلود
//  - فقط قدیمی‌تر از نسخهٔ جدید → بنر غیرمسدودکننده با «بعداً» + پیام نان‌ تست
// دانلود از داخل خود اپ انجام می‌شود (پلاگین محلی AppUpdater با نوار پیشرفت)
// و پس از دانلود، نصب‌کنندهٔ اندروید خودکار باز می‌شود؛ اگر مجوز «نصب برنامه‌های
// ناشناس» داده نشده باشد، صفحهٔ تنظیمات همان مجوز باز می‌شود. مسیر پشتیبان:
// بازکردن لینک APK در مرورگر سیستم (الگوی قدیمی).
// پس از نصب نسخهٔ جدید و بازکردن اپ، نسخهٔ نیتیو جدید خوانده می‌شود و گیت
// خودکار رفع می‌شود — هیچ دکمهٔ دورزدن وجود ندارد.
// خطای شبکه بحرانی نیست (fail-open)؛ در resume بعدی دوباره بررسی می‌شود.

import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { ArrowDownToLine, Download, ExternalLink, Loader2, RefreshCw, ShieldAlert, Sparkles, X } from "lucide-react";
import {
  fetchAppRelease,
  getInstalledAppVersion,
  releaseStatusFor,
  type AppReleaseInfo,
} from "@/lib/app-version";
import {
  canInstallInApp,
  installUpdateInApp,
  openInstallPermissionSettings,
  type UpdateProgress,
} from "@/lib/app-update-native";

type Phase = "idle" | "checking" | "blocked" | "available" | "ok";

const mb = (bytes: number) => (bytes / 1048576).toFixed(1);

export function ForceUpdateGate() {
  const [phase, setPhase] = useState<Phase>("idle");
  const [release, setRelease] = useState<AppReleaseInfo | null>(null);
  const [installed, setInstalled] = useState<string | null>(null);
  const [recheck, setRecheck] = useState(false);
  const [softDismissed, setSoftDismissed] = useState(false);
  const installedRef = useRef<string | null>(null);
  const prevPhaseRef = useRef<Phase>("idle");

  // وضعیت دانلود/نصب درون‌اپ — بین بنر نرم و گیت اجباری مشترک است
  const [dl, setDl] = useState<{
    active: boolean;
    percent: number;
    received: number;
    total: number;
    opened: boolean;
    permNeeded: boolean;
    error: string | null;
  }>({ active: false, percent: 0, received: 0, total: 0, opened: false, permNeeded: false, error: null });
  const releaseRef = useRef<AppReleaseInfo | null>(null);
  releaseRef.current = release;

  /** بررسی نسخه — silent یعنی پس‌زمینه‌ای (resume) بدون چرخاندن چرخنده */
  const check = useCallback(async (silent: boolean) => {
    if (!silent) setPhase("checking");
    setRecheck(true);
    const inst = await getInstalledAppVersion();
    setInstalled(inst);
    installedRef.current = inst;
    // وب: گیت مال اپ موبایل است — هیچ‌چیز نشان داده نمی‌شود
    if (!inst) {
      setPhase("ok");
      setRecheck(false);
      return;
    }
    const rel = await fetchAppRelease();
    setRelease(rel);
    // سرور در دسترس نیست: قفل نکن — بررسی بعدی پس از resume
    if (!rel) {
      setPhase("ok");
      setRecheck(false);
      return;
    }
    const st = releaseStatusFor(inst, rel);
    // انتشار جدیدتر از دفعهٔ قبل: بنر نرم دوباره دیده شود
    if (st === "available") setSoftDismissed(false);
    setPhase(st);
    setRecheck(false);
    // پیام «نسخهٔ جدید اومده» — فقط در گذار به وضعیت available، نه در هر resume
    if (st === "available" && prevPhaseRef.current !== "available") {
      toast.info(`نسخهٔ جدید اومده — ${rel.version}`, {
        description: rel.notes ? rel.notes.split("\n")[0] : "برای دریافت از بنر بالای صفحه استفاده کنید",
        duration: 8000,
      });
    }
    prevPhaseRef.current = st;
  }, []);

  // بررسی هنگام اجرا
  useEffect(() => {
    void check(false);
  }, [check]);

  // بررسی پس از هر بازگشت به اپ — بعد از نصب APK جدید گیت خودکار رفع می‌شود
  useEffect(() => {
    if (!installed) return;
    let unbind: (() => void) | undefined;
    let cancelled = false;
    void (async () => {
      try {
        const { App } = await import("@capacitor/app");
        const handle = await App.addListener("appStateChange", (s) => {
          if (s.isActive) void check(true);
        });
        if (cancelled) void handle.remove();
        else unbind = () => void handle.remove();
      } catch {
        /* نیتیو نیست — گیت در وب فعال نمی‌شود */
      }
    })();
    return () => {
      cancelled = true;
      unbind?.();
    };
  }, [check, installed]);

  /** دانلود و نصب از داخل خود اپ — با نوار پیشرفت؛ پشتیبان: مرورگر سیستم */
  const startInstall = useCallback(async () => {
    const url = releaseRef.current?.apkUrl;
    if (!url || dl.active) return;
    setDl({ active: true, percent: 0, received: 0, total: 0, opened: false, permNeeded: false, error: null });
    try {
      const result = await installUpdateInApp(url, (p: UpdateProgress) => {
        setDl((prev) => ({ ...prev, percent: p.percent, received: p.received, total: p.total }));
      });
      if (result === "permission-needed") {
        setDl({ active: false, percent: 0, received: 0, total: 0, opened: false, permNeeded: true, error: null });
        await openInstallPermissionSettings();
        toast.info("اجازهٔ نصب را بدهید و دوباره «دریافت» را بزنید");
        return;
      }
      setDl((prev) => ({ ...prev, active: false, percent: 100, opened: true }));
      toast.success("نصب‌کنندهٔ اندروید باز شد — نصب را تأیید کنید");
    } catch (err) {
      const message = err instanceof Error ? err.message : "دانلود ناموفق بود";
      setDl({ active: false, percent: 0, received: 0, total: 0, opened: false, permNeeded: false, error: message });
      toast.error(message);
    }
  }, [dl.active]);

  /** پشتیبان: باز کردن لینک APK در مرورگر سیستم */
  const openDownload = () => {
    if (release?.apkUrl) window.open(release.apkUrl, "_blank");
  };

  // وب یا هنوز مشخص نشده یا نسخه به‌روز است — هیچ چیزی رندر نمی‌شود
  if (phase === "idle" || phase === "checking" || phase === "ok") return null;
  if (phase === "available" && softDismissed) return null;

  /** نوار پیشرفت مشترک دانلود درون‌اپ */
  const progressView = (
    <div className="min-w-0 flex-1">
      <p className="text-[13px] font-extrabold text-ctext">
        دانلود نسخهٔ {release?.version} — <span className="num">{dl.percent}</span>٪
      </p>
      <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-ccard2">
        <div
          className="h-full rounded-full bg-cprimary transition-[width] duration-300"
          style={{ width: `${Math.max(4, dl.percent)}%` }}
        />
      </div>
      <p className="num mt-1 text-[11px] text-cmuted">
        {dl.total > 0 ? `${mb(dl.received)} از ${mb(dl.total)} مگابایت` : "در حال اتصال…"}
      </p>
    </div>
  );

  /** دکمهٔ اصلی دانلود — درون‌اپ با پیشرفت، یا پشتیبان مرورگر در وب */
  const actionButton = canInstallInApp() ? (
    dl.opened ? (
      <span className="flex h-8 shrink-0 items-center gap-1 rounded-xl border border-csuccess/50 bg-csuccess/10 px-3 text-[12px] font-bold text-csuccess">
        نصب‌کننده باز شد
      </span>
    ) : (
      <button
        type="button"
        onClick={() => void startInstall()}
        disabled={dl.active}
        className="flex h-8 shrink-0 items-center gap-1 rounded-xl bg-cprimary px-3 text-[12.5px] font-bold text-white transition-transform active:scale-95 disabled:opacity-70"
      >
        {dl.active ? <Loader2 size={13} className="animate-spin" aria-hidden /> : <Download size={13} aria-hidden />}
        دریافت
      </button>
    )
  ) : (
    <button
      type="button"
      onClick={openDownload}
      className="flex h-8 shrink-0 items-center gap-1 rounded-xl bg-cprimary px-3 text-[12.5px] font-bold text-white transition-transform active:scale-95"
    >
      <Download size={13} aria-hidden />
      دریافت
    </button>
  );

  // ---------------- بنر نرم: به‌روزرسانی در دسترس (غیرمسدودکننده) ----------------
  if (phase === "available") {
    return (
      <div
        role="status"
        className="fixed inset-x-0 top-0 z-[9998] border-b border-cborder bg-ccard2 px-4 py-2.5"
      >
        <div className="flex items-center gap-2">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-cprimary-soft text-cprimary" aria-hidden>
            <Sparkles size={15} />
          </span>
          {dl.active ? (
            progressView
          ) : (
            <div className="min-w-0 flex-1">
              <p className="text-[13px] font-extrabold text-ctext">به‌روزرسانی در دسترس — نسخهٔ {release?.version}</p>
              <p className="truncate text-[11.5px] text-cmuted">
                {dl.error ? dl.error : `نسخهٔ نصب‌شده: ${installed} ${release?.notes ? `— ${release.notes.split("\n")[0]}` : ""}`}
              </p>
            </div>
          )}
          {!dl.active && actionButton}
          <button
            type="button"
            onClick={() => setSoftDismissed(true)}
            aria-label="بستن اعلان به‌روزرسانی"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-cmuted transition-colors hover:text-ctext"
          >
            <X size={15} aria-hidden />
          </button>
        </div>
      </div>
    );
  }

  // ---------------- گیت اجباری: صفحهٔ تمام‌صفحهٔ غیرقابل‌بستن ----------------
  return (
    <div
      role="alertdialog"
      aria-modal="true"
      aria-label="به‌روزرسانی اجباری برنامه"
      className="fixed inset-0 z-[9999] flex items-center justify-center bg-cbg-deep px-6"
    >
      <div className="w-full max-w-sm rounded-3xl border border-cborder bg-ccard p-6">
        {/* سرصفحه — آیکون برند + عنوان */}
        <div className="flex flex-col items-center text-center">
          <span
            className="flex h-16 w-16 items-center justify-center rounded-2xl bg-cdanger/12 text-cdanger"
            aria-hidden
          >
            <ShieldAlert size={30} />
          </span>
          <h2 className="mt-4 text-[18px] font-extrabold text-ctext">نسخهٔ جدید منتشر شده است</h2>
          <p className="mt-1.5 text-[12.5px] leading-5 text-cmuted">
            برای ادامهٔ کار با سامانه، ابتدا نسخهٔ جدید برنامه را نصب کنید.
          </p>
        </div>

        {/* مقایسهٔ نسخه‌ها */}
        <div className="mt-5 grid grid-cols-2 gap-2">
          <div className="rounded-2xl border border-cborder bg-ccard2 px-3 py-3 text-center">
            <p className="text-[11px] font-bold text-cmuted">نسخهٔ نصب‌شده</p>
            <p className="num mt-1 text-[17px] font-extrabold text-cmuted">{installed}</p>
          </div>
          <div className="rounded-2xl border border-cprimary/40 bg-cprimary-soft px-3 py-3 text-center">
            <p className="text-[11px] font-bold text-cprimary">نسخهٔ جدید</p>
            <p className="num mt-1 text-[17px] font-extrabold text-cprimary">{release?.version}</p>
          </div>
        </div>

        {/* شرح تغییرات */}
        {release?.notes && (
          <div className="mt-3 max-h-32 overflow-y-auto rounded-2xl border border-cborder bg-ccard2 px-3.5 py-2.5">
            <p className="text-[11px] font-bold text-cmuted">شرح تغییرات</p>
            <p className="mt-1 whitespace-pre-line text-[12.5px] leading-5 text-ctext">{release.notes}</p>
          </div>
        )}

        {/* دانلود درون‌اپ — نوار پیشرفت یا دکمهٔ شروع */}
        <div className="mt-5 space-y-2">
          {dl.active ? (
            <div className="rounded-2xl border border-cprimary/40 bg-cprimary-soft px-4 py-3.5">
              <p className="text-[13px] font-extrabold text-ctext">
                در حال دانلود — <span className="num">{dl.percent}</span>٪
              </p>
              <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-ccard">
                <div
                  className="h-full rounded-full bg-cprimary transition-[width] duration-300"
                  style={{ width: `${Math.max(4, dl.percent)}%` }}
                />
              </div>
              <p className="num mt-1.5 text-[11px] text-cmuted">
                {dl.total > 0 ? `${mb(dl.received)} از ${mb(dl.total)} مگابایت` : "در حال اتصال…"}
              </p>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => void startInstall()}
              className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl bg-cprimary text-[14.5px] font-extrabold text-white transition-transform active:scale-95"
            >
              <ArrowDownToLine size={17} aria-hidden />
              دانلود و نصب از خود برنامه
            </button>
          )}
          {dl.opened && (
            <p className="rounded-2xl border border-csuccess/40 bg-csuccess/[0.07] px-3.5 py-2.5 text-center text-[12px] font-bold leading-5 text-csuccess">
              نصب‌کنندهٔ اندروید باز شد — تأیید را بزنید و پس از نصب، برنامه را دوباره باز کنید.
            </p>
          )}
          {dl.permNeeded && (
            <p className="rounded-2xl border border-cwarn/40 bg-cwarn/[0.07] px-3.5 py-2.5 text-center text-[12px] font-bold leading-5 text-cwarn">
              مجوز «نصب برنامه‌های ناشناس» لازم است — صفحهٔ تنظیمات باز شد؛ اجازه را بدهید و دوباره تلاش کنید.
            </p>
          )}
          {dl.error && (
            <p className="rounded-2xl border border-cdanger/40 bg-cdanger/[0.07] px-3.5 py-2.5 text-center text-[12px] font-bold leading-5 text-cdanger">
              {dl.error} — می‌توانید دوباره تلاش کنید یا از مرورگر دانلود کنید.
            </p>
          )}

          {/* پشتیبان: دانلود با مرورگر سیستم */}
          <button
            type="button"
            onClick={openDownload}
            className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-2xl border border-cborder bg-ccard2 text-[12.5px] font-bold text-cmuted transition-colors hover:text-ctext"
          >
            <ExternalLink size={14} aria-hidden />
            یا دانلود با مرورگر سیستم
          </button>

          <button
            type="button"
            onClick={() => void check(false)}
            disabled={recheck}
            className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-2xl border border-cborder bg-ccard2 text-[13.5px] font-bold text-csoft transition-transform active:scale-95 disabled:opacity-60"
          >
            <RefreshCw size={15} className={recheck ? "animate-spin" : ""} aria-hidden />
            نصب کردم — بررسی دوباره
          </button>
        </div>

        <p className="mt-4 text-center text-[11px] leading-5 text-cmuted">
          تا نصب نسخهٔ جدید، استفاده از سامانه ممکن نیست. پس از نصب، برنامه را باز کنید؛
          این صفحه به‌صورت خودکار رفع می‌شود.
        </p>
      </div>
    </div>
  );
}
