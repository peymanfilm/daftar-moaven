"use client";

// بخش «عناوین جلسات» تب تنظیمات — استخراج‌شده به‌صورت مکانیکی از SettingsTab
// (state و handlers در SettingsTab می‌مانند).

import { ClipboardList } from "lucide-react";
import type { Dispatch, SetStateAction } from "react";
import { toFa } from "@/lib/format";
import { AdminCard, CardHeader } from "../ui";

export function SettingsTabTitles({
  parsedTitles,
  titlesText,
  setTitlesText,
  setDirty,
}: {
  parsedTitles: string[];
  titlesText: string;
  setTitlesText: Dispatch<SetStateAction<string>>;
  setDirty: Dispatch<SetStateAction<boolean>>;
}) {
  return (
    <AdminCard role="tabpanel" id="panel-titles" aria-labelledby="tab-titles">
      <CardHeader
        title="عناوین جلسات"
        subtitle="فهرست جلسات پرتکرار برای انتخاب سریع در تکلیف با نوع سند «مصوبه»"
        action={
          <span className="num rounded-full border border-cborder bg-ccard2 px-2.5 py-1 text-[12px] font-bold text-csoft">
            {toFa(parsedTitles.length)} عنوان
          </span>
        }
      />
      <div className="px-4 py-4">
        <label className="block">
          <span className="mb-1.5 flex items-center gap-1.5 text-[13px] font-bold text-csoft">
            <ClipboardList size={14} aria-hidden />
            عناوین جلسات (هر عنوان در یک خط)
          </span>
          <textarea
            value={titlesText}
            onChange={(e) => {
              // متن خام نگه داشته می‌شود — اینتر و خط جدید همان‌طور که تایپ شده می‌ماند
              setTitlesText(e.target.value);
              setDirty(true);
            }}
            rows={5}
            placeholder={"شورای مدیران معاونت پژوهش\nشورای المصطفی\nشورای پژوهش\nهیئت رئیسه"}
            className="slim-scroll w-full resize-none rounded-xl border border-cborder bg-ccard2 px-3 py-2.5 text-[14px] font-semibold leading-7 outline-none placeholder:text-cmuted/70 focus:border-cprimary/60"
          />
          <span className="mt-1.5 block text-[12px] text-cmuted">
            این عناوین هنگام ثبت «تکلیف جدید» با نوع سند مصوبه، بالای فیلد «عنوان جلسه» به‌صورت دکمهٔ انتخاب سریع
            نمایش داده می‌شوند؛ عنوان دلخواه هم قابل تایپ است.
          </span>
        </label>

        {/* پیش‌نمایش زنده — همان چیپ‌هایی که کاربر در فرم مصوبه می‌بیند */}
        {parsedTitles.length > 0 && (
          <div className="mt-3 border-t border-cborder pt-3">
            <p className="mb-2 text-[13px] font-bold text-csoft">پیش‌نمایش در فرم تکلیف:</p>
            <div className="flex flex-wrap gap-1.5">
              {parsedTitles.map((t) => (
                <span
                  key={t}
                  className="max-w-full truncate rounded-full border border-cborder bg-ccard2 px-3 py-1 text-[12.5px] font-bold text-cmuted"
                >
                  {t}
                </span>
              ))}
            </div>
          </div>
        )}
      </div>
    </AdminCard>
  );
}
