"use client";

// بخش «پنل پیامک سازمانی» در برگهٔ تنظیمات پیامک — فرم آدرس سرویس، کلید API
// و خط ارسال. از SmsSettingsSheet به‌صورت مکانیکی منتقل شده است
// (شناسه‌ها دقیقاً همان شناسه‌های محلی قبلی‌اند؛ وضعیت و کنش‌ها در برگهٔ اصلی می‌مانند).

import { Eraser, KeyRound, Save } from "lucide-react";
import type { Dispatch, SetStateAction } from "react";
import type { SmsPanelView } from "@/lib/endpoints";
import type { SmsBusy } from "./SmsSettingsSheetMeta";

export function SmsSettingsSheetPanel({
  panel,
  panelUrl,
  panelKey,
  panelSender,
  busy,
  formTouchedRef,
  setPanelUrl,
  setPanelKey,
  setPanelSender,
  savePanel,
}: {
  panel: SmsPanelView | null;
  panelUrl: string;
  panelKey: string;
  panelSender: string;
  busy: SmsBusy;
  /** مرجع «فرم دست‌کاری شده» — همان ref برگهٔ اصلی */
  formTouchedRef: { current: boolean };
  setPanelUrl: Dispatch<SetStateAction<string>>;
  setPanelKey: Dispatch<SetStateAction<string>>;
  setPanelSender: Dispatch<SetStateAction<string>>;
  savePanel: (clear?: boolean) => Promise<void>;
}) {
  return (
          <section className="space-y-2.5 rounded-2xl border border-cborder bg-ccard2 p-4">
            <div className="flex items-center justify-between gap-2">
              <p className="flex items-center gap-1.5 text-[13.5px] font-extrabold">
                <KeyRound size={15} className="text-cprimary" aria-hidden />
                پنل پیامک سازمانی
              </p>
              {panel?.source === "db" && (
                <span className="rounded-full bg-cprimary-soft px-2 py-0.5 text-[11px] font-extrabold text-cprimary">
                  ذخیره‌شده
                </span>
              )}
              {panel?.source === "env" && (
                <span className="rounded-full bg-ccard px-2 py-0.5 text-[11px] font-extrabold text-cmuted">
                  متغیر سرور
                </span>
              )}
            </div>
            <p className="text-[12px] font-semibold leading-5 text-cmuted">
              اگر پنل پیامکی خریداری کرده‌اید، آدرس سرویس و کلید را همین‌جا ذخیره کنید — دیگر نیازی
              به تغییر تنظیمات سرور نیست. کلید فعلی{" "}
              {panel?.apiKeySet ? (
                <span className="text-csuccess">ذخیره شده ({panel.apiKeyMasked})</span>
              ) : (
                <span className="text-cmuted">ذخیره نشده</span>
              )}
              .
            </p>
            <input
              dir="ltr"
              inputMode="url"
              placeholder="https://api.example.com/sms/send"
              value={panelUrl}
              onChange={(e) => {
                formTouchedRef.current = true;
                setPanelUrl(e.target.value);
              }}
              className="w-full rounded-xl border border-cborder bg-ccard px-3.5 py-3 text-[14px] font-bold outline-none transition-colors placeholder:text-cmuted/60 focus:border-cprimary/60"
              aria-label="آدرس سرویس ارسال پنل پیامک"
            />
            <input
              dir="ltr"
              type="password"
              autoComplete="off"
              placeholder={panel?.apiKeySet ? panel.apiKeyMasked : "کلید API"}
              value={panelKey}
              onChange={(e) => {
                formTouchedRef.current = true;
                setPanelKey(e.target.value);
              }}
              className="w-full rounded-xl border border-cborder bg-ccard px-3.5 py-3 text-[14px] font-bold outline-none transition-colors placeholder:text-cmuted/60 focus:border-cprimary/60"
              aria-label="کلید API پنل پیامک"
            />
            <input
              dir="ltr"
              inputMode="numeric"
              placeholder="خط ارسال (اختیاری)"
              value={panelSender}
              onChange={(e) => {
                formTouchedRef.current = true;
                setPanelSender(e.target.value);
              }}
              className="w-full rounded-xl border border-cborder bg-ccard px-3.5 py-3 text-[14px] font-bold outline-none transition-colors placeholder:text-cmuted/60 focus:border-cprimary/60"
              aria-label="خط ارسال پنل پیامک"
            />
            <div className="grid grid-cols-2 gap-2">
              {panel?.source === "db" && (
                <button
                  type="button"
                  disabled={busy === "clearPanel"}
                  onClick={() => void savePanel(true)}
                  className="flex min-h-[46px] items-center justify-center gap-1.5 rounded-xl border border-cborder bg-ccard text-[13px] font-bold text-csoft disabled:opacity-60"
                >
                  <Eraser size={14} aria-hidden />
                  پاک کردن
                </button>
              )}
              <button
                type="button"
                disabled={busy === "savePanel" || !panelUrl.trim()}
                onClick={() => void savePanel(false)}
                className={
                  "flex min-h-[46px] items-center justify-center gap-1.5 rounded-xl disabled:opacity-60 " +
                  (panel?.source === "db"
                    ? "border border-cborder bg-ccard text-[13px] font-bold text-csoft"
                    : "bg-cprimary text-[13.5px] font-extrabold text-white")
                }
              >
                <Save size={14} aria-hidden />
                {busy === "savePanel" ? "در حال ذخیره..." : "ذخیرهٔ پنل"}
              </button>
            </div>
          </section>
  );
}
