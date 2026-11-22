"use client";

// برگهٔ «ذخیره به‌عنوان الگو» — از CreateMeetingScreen جدا شده (بخش ذخیرهٔ الگو)
import type { Dispatch, SetStateAction } from "react";
import { Bookmark } from "lucide-react";
import { Sheet } from "../Pickers";

export function SaveTemplateSheet({
  saveTplOpen,
  setSaveTplOpen,
  templateName,
  setTemplateName,
  savingTpl,
  saveAsTemplate,
}: {
  saveTplOpen: boolean;
  setSaveTplOpen: Dispatch<SetStateAction<boolean>>;
  templateName: string;
  setTemplateName: Dispatch<SetStateAction<string>>;
  savingTpl: boolean;
  saveAsTemplate: () => Promise<void>;
}) {
  return (
    <>
      {/* ذخیرهٔ به‌عنوان الگو */}
      <Sheet open={saveTplOpen} onClose={() => setSaveTplOpen(false)} title="ذخیره به‌عنوان الگو">
        <div className="space-y-3 pb-4">
          <p className="text-[12.5px] leading-5 text-cmuted">
            عنوان، اعضا، مکان و تنظیمات فعلی در کتابخانهٔ الگوها ذخیره می‌شود تا ثبت دوبارهٔ
            رویدادهای مشابه در چند ثانیه انجام شود. وضعیت برگزاری، حضور و یادداشت‌های اختصاصی
            هر اجرا در الگو ذخیره نمی‌شود.
          </p>
          <div>
            <label htmlFor="tpl-name" className="mb-1 block text-[11.5px] font-bold text-cmuted">
              نام الگو (مثال: شورای مدیران)
            </label>
            <input
              id="tpl-name"
              value={templateName}
              onChange={(e) => setTemplateName(e.target.value)}
              placeholder="نام نمایشی الگو"
              className="w-full rounded-xl border border-cborder bg-ccard2 px-3.5 py-3 text-right text-[15px] font-bold outline-none placeholder:font-medium placeholder:text-cmuted focus:border-cprimary/60"
            />
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setSaveTplOpen(false)}
              className="min-h-[48px] flex-1 rounded-xl border border-cborder bg-ccard2 text-[14.5px] font-extrabold text-csoft"
            >
              انصراف
            </button>
            <button
              type="button"
              onClick={() => void saveAsTemplate()}
              disabled={savingTpl}
              className="flex min-h-[48px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-cprimary text-[14.5px] font-extrabold text-white disabled:opacity-60"
              aria-busy={savingTpl}
            >
              <Bookmark size={15} aria-hidden />
              {savingTpl ? "در حال ذخیره…" : "ذخیرهٔ الگو"}
            </button>
          </div>
        </div>
      </Sheet>
    </>
  );
}
