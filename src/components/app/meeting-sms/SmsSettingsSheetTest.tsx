"use client";

// بخش «پیامک آزمایشی» برگهٔ تنظیمات پیامک — راستی‌آزمایی تنظیمات با یک
// شمارهٔ واقعی. از SmsSettingsSheet به‌صورت مکانیکی منتقل شده است
// (شناسه‌ها دست‌نخورده).

import { CheckCircle2, FlaskConical } from "lucide-react";
import type { Dispatch, SetStateAction } from "react";
import type { SmsBusy } from "./SmsSettingsSheetMeta";

export function SmsSettingsSheetTest({
  testPhone,
  setTestPhone,
  busy,
  runTest,
}: {
  testPhone: string;
  setTestPhone: Dispatch<SetStateAction<string>>;
  busy: SmsBusy;
  runTest: () => Promise<void>;
}) {
  return (
          <section className="space-y-2.5 rounded-2xl border border-cborder bg-ccard2 p-4">
            <p className="flex items-center gap-1.5 text-[13.5px] font-extrabold">
              <FlaskConical size={15} className="text-cprimary" aria-hidden />
              پیامک آزمایشی
            </p>
            <p className="text-[12px] font-semibold leading-5 text-cmuted">
              تنظیمات را با یک شمارهٔ واقعی بیازمایید — نتیجهٔ ارسال همان‌جا صادقانه نمایش داده
              می‌شود (در حالت پل دستگاه، پیام در صف ثبت و با گوشی متصل ارسال می‌شود).
            </p>
            <input
              dir="ltr"
              inputMode="tel"
              placeholder="09123456789"
              value={testPhone}
              onChange={(e) => setTestPhone(e.target.value)}
              className="num w-full rounded-xl border border-cborder bg-ccard px-3.5 py-3 text-left text-[14px] font-bold outline-none transition-colors placeholder:text-cmuted/60 focus:border-cprimary/60"
              aria-label="شمارهٔ همراه گیرندهٔ پیامک آزمایشی"
            />
            <button
              type="button"
              disabled={busy === "test" || !testPhone.trim()}
              onClick={() => void runTest()}
              className="flex min-h-[46px] w-full items-center justify-center gap-1.5 rounded-xl bg-cprimary text-[14px] font-extrabold text-white disabled:opacity-60"
            >
              <CheckCircle2 size={15} aria-hidden />
              {busy === "test" ? "در حال ارسال..." : "ارسال آزمایشی"}
            </button>
          </section>
  );
}
