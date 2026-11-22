"use client";

// گام ۳ ویزارد آمار — ورود از اکسل: دانلود نمونه، بارگذاری، ایرادها و پیش‌نمایش
// (از StatisticsEntryWizard جدا شده — انتقال صرف JSX، بدون تغییر منطق)

import type { Dispatch, RefObject, SetStateAction } from "react";
import { Check, Download, RefreshCw, Upload } from "lucide-react";
import { uiCard, uiPrimary, uiSecondary } from "@/components/shared/statistics-ui";
import { toFa } from "@/lib/format";
import type { ExcelIssue } from "@/lib/statistics-template-excel";
import type { DraftRow, LeafResponse } from "./statistics/wizard/meta";

export function StatisticsEntryWizardExcelImport({
  leaf,
  fileInput,
  chooseFile,
  downloadTemplate,
  excelFileName,
  excelIssues,
  excelPreview,
  busy,
  confirmExcel,
  setExcelPreview,
  setExcelIssues,
  setExcelFileName,
}: {
  leaf: LeafResponse;
  fileInput: RefObject<HTMLInputElement | null>;
  chooseFile: (file: File) => Promise<void>;
  downloadTemplate: () => Promise<void>;
  excelFileName: string;
  excelIssues: ExcelIssue[];
  excelPreview: DraftRow[] | null;
  busy: boolean;
  confirmExcel: () => Promise<void>;
  setExcelPreview: Dispatch<SetStateAction<DraftRow[] | null>>;
  setExcelIssues: Dispatch<SetStateAction<ExcelIssue[]>>;
  setExcelFileName: Dispatch<SetStateAction<string>>;
}) {
  return (
    <section className={uiCard}>
      <h3 className="text-[13px] font-extrabold text-ctext">ورود از اکسل — مخصوص همین عنوان</h3>
      <p className="mt-1 text-[12px] font-semibold leading-6 text-cmuted">
        فایل نمونهٔ همین عنوان را دانلود کنید، تکمیل کنید و بارگذاری کنید. هر سطر یک رکورد و هر ستون یک فیلد است.
      </p>

      <ol className="mt-3 space-y-2">
        {["دانلود نمونهٔ همین عنوان و دوره", "بارگذاری فایل تکمیل‌شده", "بررسی و تأیید ثبت"].map(
          (text, index) => (
            <li key={text} className="flex items-center gap-2.5">
              <span className="num flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-cprimary-soft text-[11px] font-bold text-cprimary">
                {toFa(index + 1)}
              </span>
              <span className="text-[13px] font-semibold leading-6 text-csoft">{text}</span>
            </li>
          ),
        )}
      </ol>

      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" className={uiSecondary} onClick={() => void downloadTemplate()}>
          <Download size={16} aria-hidden /> دانلود نمونهٔ عنوان و دوره
        </button>
        <label className={uiSecondary + " cursor-pointer"}>
          <Upload size={16} aria-hidden /> انتخاب فایل تکمیل‌شده
          <input
            ref={fileInput}
            type="file"
            accept=".xlsx"
            className="sr-only"
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) void chooseFile(file);
              // eslint-disable-next-line react-hooks/immutability -- همان رفتار پیش از جداسازی؛ ref متعلق به کامپوننت والد است
              else if (fileInput.current) fileInput.current.value = "";
            }}
          />
        </label>
      </div>

      {excelFileName && (
        <p className="mt-2 text-[11px] font-semibold text-csoft">
          فایل انتخاب‌شده: <span className="font-bold text-ctext">{excelFileName}</span>
        </p>
      )}

      {excelIssues.length > 0 && (
        <div className="mt-3 rounded-xl border border-cdanger/40 bg-cdanger/5 p-3">
          <p className="text-[12px] font-extrabold text-cdanger">
            {toFa(excelIssues.length)} ایراد — تا رفع آن‌ها چیزی ثبت نمی‌شود
          </p>
          <ul className="mt-1.5 space-y-1">
            {excelIssues.map((issue, index) => (
              <li
                key={`${issue.rowNumber}-${issue.column}-${index}`}
                className="text-[12px] font-semibold leading-6 text-cdanger"
              >
                سطر {toFa(issue.rowNumber)}، ستون «{issue.column}»: {issue.message}
              </li>
            ))}
          </ul>
        </div>
      )}

      {excelPreview && excelIssues.length === 0 && (
        <div className="mt-3">
          <p className="mb-2 text-[12px] font-extrabold text-ctext">پیش‌نمایش — {toFa(excelPreview.length)} ردیف</p>
          <div className="overflow-x-auto rounded-xl border border-cborder">
            <table className="w-full min-w-max text-start text-[12px]">
              <thead className="bg-ccard2">
                <tr>
                  {leaf.fields.map((field) => (
                    <th key={field.key} className="px-3 py-2 text-start font-bold text-csoft">
                      {field.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {excelPreview.map((row) => (
                  <tr key={row.key} className="border-t border-cborder">
                    {leaf.fields.map((field) => (
                      <td key={field.key} className="num px-3 py-2 text-ctext">
                        {String(row.values[field.key] ?? "")}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" className={uiPrimary} onClick={() => void confirmExcel()} disabled={busy}>
              {busy ? (
                <RefreshCw size={16} className="animate-spin" aria-hidden />
              ) : (
                <Check size={16} aria-hidden />
              )}
              تأیید و ثبت {toFa(excelPreview.length)} ردیف
            </button>
            <button
              type="button"
              className={uiSecondary}
              onClick={() => {
                setExcelPreview(null);
                setExcelIssues([]);
                setExcelFileName("");
              }}
            >
              انصراف
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
