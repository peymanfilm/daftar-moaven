"use client";

// گیت به‌روزرسانی اپ موبایل — اجبار به نصب نسخهٔ جدید از داخل خود اپ
//
// فقط روی پلتفرم نیتیو (Capacitor) فعال است و وب کاملاً دست‌نخورده می‌ماند.
// هنگام اجرا و پس از هر بازگشت به اپ (resume)، نسخهٔ نصب‌شده با آخرین انتشار
// دفتر (GET /api/app-version) مقایسه می‌شود:
//  - قدیمی‌تر از حد مجاز → صفحهٔ تمام‌صفحهٔ غیرقابل‌بستن با دکمهٔ دانلود
//  - فقط قدیمی‌تر از نسخهٔ جدید → بنر غیرمسدودکننده با «بعداً»
// پس از نصب نسخهٔ جدید و بازکردن اپ، نسخهٔ نیتیو جدید خوانده می‌شود و گیت
// خودکار رفع می‌شود — هیچ دکمهٔ دورزدن وجود ندارد.
// خطای شبکه بحرانی نیست (fail-open)؛ در resume بعدی دوباره بررسی می‌شود.

import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowDownToLine, Download, RefreshCw, ShieldAlert, Sparkles, X } from "lucide-react";
import {
  fetchAppRelease,
  getInstalledAppVersion,
  releaseStatusFor,
  type AppReleaseInfo,
} from "@/lib/app-version";

type Phase = "idle" | "checking" | "blocked" | "available" | "ok";

export function ForceUpdateGate() {
  const [phase, setPhase] = useState<Phase>("idle");
  const [release, setRelease] = useState<AppReleaseInfo | null>(null);
  const [installed, setInstalled] = useState<string | null>(null);
  const [recheck, setRecheck] = useState(false);
  const [softDismissed, setSoftDismissed] = useState(false);
  const installedRef = useRef<string | null>(null);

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

  /** دانلود نسخهٔ جدید — لینک APK با مرورگر سیستم باز می‌شود (الگوی پروژه) */
  const openDownload = () => {
    if (release?.apkUrl) window.open(release.apkUrl, "_blank");
  };

  // وب یا هنوز مشخص نشده یا نسخه به‌روز است — هیچ چیزی رندر نمی‌شود
  if (phase === "idle" || phase === "checking" || phase === "ok") return null;
  if (phase === "available" && softDismissed) return null;

  // ---------------- بنر نرم: به‌روزرسانی در دسترس (غیرمسدودکننده) ----------------
  if (phase === "available") {
    return (
      <div
        role="status"
        className="fixed inset-x-0 top-0 z-[9998] flex items-center gap-2 border-b border-cborder bg-ccard2 px-4 py-2.5"
      >
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-cprimary-soft text-cprimary" aria-hidden>
          <Sparkles size={15} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[13px] font-extrabold text-ctext">به‌روزرسانی در دسترس — نسخهٔ {release?.version}</p>
          <p className="truncate text-[11.5px] text-cmuted">
            نسخهٔ نصب‌شده: {installed} {release?.notes ? `— ${release.notes.split("\n")[0]}` : ""}
          </p>
        </div>
        <button
          type="button"
          onClick={openDownload}
          className="flex h-8 shrink-0 items-center gap-1 rounded-xl bg-cprimary px-3 text-[12.5px] font-bold text-white transition-transform active:scale-95"
        >
          <Download size={13} aria-hidden />
          دریافت
        </button>
        <button
          type="button"
          onClick={() => setSoftDismissed(true)}
          aria-label="بستن اعلان به‌روزرسانی"
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-cmuted transition-colors hover:text-ctext"
        >
          <X size={15} aria-hidden />
        </button>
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

        {/* عمل‌ها — دانلود (مرورگر سیستم) و بررسی دوباره */}
        <div className="mt-5 space-y-2">
          <button
            type="button"
            onClick={openDownload}
            className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl bg-cprimary text-[14.5px] font-extrabold text-white transition-transform active:scale-95"
          >
            <ArrowDownToLine size={17} aria-hidden />
            دانلود نسخهٔ جدید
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
