"use client";

// بخش «۱) پنل پیامک سازمانی» کارت تنظیمات پیامک — فرم ذخیرهٔ آدرس REST، کلید API و خط ارسال
// از SmsSettingsCard جدا شده؛ فقط جابه‌جایی کد بدون تغییر رفتار.

import { type Dispatch, type SetStateAction } from "react";
import { Eraser, KeyRound, Save } from "lucide-react";
import { type SmsSettingsStatus } from "@/lib/admin-api";
import { AdminButton, AdminInput, Badge, Field } from "../ui";

export function SmsSettingsPanel({
  panel,
  panelUrl,
  setPanelUrl,
  panelKey,
  setPanelKey,
  panelSender,
  setPanelSender,
  savingPanel,
  onSave,
}: {
  panel: SmsSettingsStatus["panel"];
  panelUrl: string;
  setPanelUrl: Dispatch<SetStateAction<string>>;
  panelKey: string;
  setPanelKey: Dispatch<SetStateAction<string>>;
  panelSender: string;
  setPanelSender: Dispatch<SetStateAction<string>>;
  savingPanel: boolean;
  onSave: (clear?: boolean) => void;
}) {
  return (
    <div className="border-b border-cborder px-4 py-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <p className="flex items-center gap-1.5 text-[13.5px] font-extrabold">
          <KeyRound size={15} className="text-cprimary" aria-hidden />
          پنل پیامک سازمانی
        </p>
        {panel.source === "db" && <Badge tone="primary">از تنظیمات (ذخیره‌شده)</Badge>}
        {panel.source === "env" && <Badge tone="neutral">از متغیر محیطی سرور</Badge>}
      </div>
      <p className="mb-3 text-[12.5px] font-semibold leading-5 text-cmuted">
        اگر پنل پیامکی خریداری کرده‌اید، آدرس سرویس و کلید را همین‌جا ذخیره کنید — دیگر نیازی به
        تغییر تنظیمات سرور نیست. کلید فعلی{" "}
        {panel.apiKeySet ? (
          <span className="text-csuccess">ذخیره شده ({panel.apiKeyMasked})</span>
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
          hint={panel.apiKeySet ? "خالی بماند = کلید فعلی حفظ می‌شود" : "توکن احراز هویت پنل"}
        >
          <AdminInput
            dir="ltr"
            type="password"
            autoComplete="off"
            placeholder={panel.apiKeySet ? panel.apiKeyMasked : "کلید API"}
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
        {panel.source === "db" && (
          <AdminButton busy={savingPanel} onClick={() => void onSave(true)}>
            <Eraser size={14} />
            پاک کردن پیکربندی
          </AdminButton>
        )}
        <AdminButton tone="primary" busy={savingPanel} disabled={!panelUrl.trim()} onClick={() => void onSave(false)}>
          <Save size={14} />
          ذخیرهٔ پنل پیامک
        </AdminButton>
      </div>
    </div>
  );
}
