"use client";

// مرحله‌های دیالوگ «ورود تکالیف از اکسل» — انتخاب فایل، پیش‌نمایش و اعتبارسنجی، نتیجهٔ ثبت
// از ImportAssignmentsDialog جدا شده؛ فقط جابه‌جایی کد بدون تغییر رفتار.
// منطق خواندن فایل و ثبت (handleFile/submit) نزد دیالوگ اصلی می‌ماند و با props تزریق می‌شود.

import { useRef } from "react";
import { AlertTriangle, CheckCircle2, Download, FileSpreadsheet } from "lucide-react";
import { toFa } from "@/lib/format";
import { DOC_TYPE_LABEL } from "@/lib/types";
import {
  IMPORT_COLS,
  mapDocType,
  type ImportRow,
  type ImportRowKey,
  type RowBuildResult,
} from "@/lib/assignment-import";
import { COL_GUIDE, downloadTemplate } from "./importTemplate";

export interface ImportResultRow {
  index: number;
  ok: boolean;
  title?: string;
  errors?: string[];
}

export function ImportPickStage({ onFile }: { onFile: (file: File) => void }) {
  const fileRef = useRef<HTMLInputElement>(null);
  return (
    <div className="space-y-4">
      {/* انتخاب فایل */}
      <div
        role="button"
        tabIndex={0}
        onClick={() => fileRef.current?.click()}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            fileRef.current?.click();
          }
        }}
        className="flex cursor-pointer flex-col items-center gap-2 rounded-2xl border border-dashed border-cborder bg-ccard2 px-6 py-7 text-center transition-colors hover:border-cprimary/50"
      >
        <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-cprimary-soft text-cprimary">
          <FileSpreadsheet size={22} aria-hidden />
        </span>
        <span className="text-[14.5px] font-extrabold">فایل اکسل را انتخاب کنید</span>
        <span className="text-[12.5px] text-cmuted">فرمت‌های xlsx، xls و csv — حداکثر ۲۰۰ تکلیف در هر بار</span>
        <input
          ref={fileRef}
          type="file"
          accept=".xlsx,.xls,.csv"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            e.target.value = "";
            if (f) void onFile(f);
          }}
        />
      </div>

      {/* راهنمای ستون‌ها — همان قالب رسمی */}
      <div className="rounded-2xl border border-cborder">
        <div className="flex items-center justify-between gap-2 border-b border-cborder px-3.5 py-2.5">
          <span className="text-[13.5px] font-extrabold">ستون‌های قالب</span>
          <button
            onClick={downloadTemplate}
            className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-cborder bg-ccard2 px-2.5 py-1.5 text-[12.5px] font-bold text-cprimary transition-colors hover:border-cprimary/50"
          >
            <Download size={13} aria-hidden />
            دانلود قالب
          </button>
        </div>
        <ul className="divide-y divide-cborder">
          {(Object.keys(COL_GUIDE) as ImportRowKey[]).map((k) => (
            <li key={k} className="flex items-start gap-2 px-3.5 py-2 text-[12.5px] leading-5">
              <span className="min-w-0 flex-1">
                <span className="font-extrabold text-ctext">{IMPORT_COLS[k]}</span>
                <span className={"ms-1.5 rounded-md px-1.5 py-0.5 text-[10.5px] font-bold " + (COL_GUIDE[k].req ? "bg-cdanger/10 text-cdanger" : "bg-ccard2 text-cmuted")}>
                  {COL_GUIDE[k].req ? "الزامی" : "اختیاری"}
                </span>
                <span className="mt-0.5 block text-cmuted">{COL_GUIDE[k].hint}</span>
              </span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

export function ImportPreviewStage({
  rows,
  built,
  validCount,
  invalidCount,
}: {
  rows: ImportRow[];
  built: RowBuildResult[];
  validCount: number;
  invalidCount: number;
}) {
  return (
    <div className="space-y-3">
      {/* خلاصهٔ وضعیت */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="flex items-center gap-1.5 rounded-full bg-csuccess/10 px-2.5 py-1 text-[12.5px] font-extrabold text-csuccess">
          <CheckCircle2 size={13} aria-hidden />
          {toFa(validCount)} ردیف آمادهٔ ثبت
        </span>
        {invalidCount > 0 && (
          <span className="flex items-center gap-1.5 rounded-full bg-cdanger/10 px-2.5 py-1 text-[12.5px] font-extrabold text-cdanger">
            <AlertTriangle size={13} aria-hidden />
            {toFa(invalidCount)} ردیف نامعتبر — ثبت نمی‌شود
          </span>
        )}
        <span className="text-[12px] text-cmuted">خطای هر ردیف زیر همان ردیف آمده است؛ اصلاح را در فایل انجام دهید و دوباره بارگذاری کنید.</span>
      </div>

      {/* جدول پیش‌نمایش */}
      <div className="slim-scroll max-h-[46dvh] overflow-y-auto rounded-2xl border border-cborder">
        <table className="w-full text-right text-[12.5px]">
          <thead className="sticky top-0 bg-ccard2">
            <tr>
              <th className="px-2.5 py-2 font-extrabold text-cmuted">#</th>
              <th className="px-2.5 py-2 font-extrabold text-cmuted">نوع</th>
              <th className="px-2.5 py-2 font-extrabold text-cmuted">موضوع</th>
              <th className="px-2.5 py-2 font-extrabold text-cmuted">مجریان</th>
              <th className="px-2.5 py-2 font-extrabold text-cmuted">مهلت</th>
              <th className="px-2.5 py-2 font-extrabold text-cmuted">وضعیت</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-cborder">
            {rows.map((r, i) => {
              const b = built[i];
              const deadline = b.ok ? b.payload?.deadlineDate : r.deadlineDate || "—";
              const typeKey = mapDocType(r.type ?? "") === "empty" ? "council" : mapDocType(r.type ?? "");
              return (
                <tr key={i} className={b.ok ? "" : "bg-cdanger/5"}>
                  <td className="num px-2.5 py-2 text-cmuted">{toFa(i + 1)}</td>
                  <td className="shrink-0 px-2.5 py-2 text-[12px] font-bold text-cmuted">
                    {typeKey ? DOC_TYPE_LABEL[typeKey] : "نامعتبر"}
                  </td>
                  <td className="max-w-[220px] truncate px-2.5 py-2 font-bold">{r.subject || r.session || "—"}</td>
                  <td className="max-w-[160px] truncate px-2.5 py-2 text-cmuted">{r.executors || "—"}</td>
                  <td className="num px-2.5 py-2 text-cmuted">{deadline}</td>
                  <td className="min-w-[220px] px-2.5 py-2">
                    {b.ok ? (
                      <span className="flex items-center gap-1 font-extrabold text-csuccess">
                        <CheckCircle2 size={13} aria-hidden />
                        آماده
                      </span>
                    ) : (
                      <span className="flex items-start gap-1.5 font-bold text-cdanger">
                        <AlertTriangle size={13} className="mt-0.5 shrink-0" aria-hidden />
                        <span className="min-w-0">{b.errors.join("؛ ")}</span>
                      </span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function ImportDoneStage({
  results,
  created,
}: {
  results: ImportResultRow[];
  created: number;
}) {
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <span className="flex items-center gap-1.5 rounded-full bg-csuccess/10 px-3 py-1.5 text-[13.5px] font-extrabold text-csuccess">
          <CheckCircle2 size={14} aria-hidden />
          {toFa(created)} تکلیف ثبت و ابلاغ شد
        </span>
        {results.some((r) => !r.ok) && (
          <span className="flex items-center gap-1.5 rounded-full bg-cdanger/10 px-3 py-1.5 text-[13.5px] font-extrabold text-cdanger">
            <AlertTriangle size={14} aria-hidden />
            {toFa(results.filter((r) => !r.ok).length)} ردیف ثبت نشد
          </span>
        )}
      </div>
      <ul className="slim-scroll max-h-[46dvh] space-y-1.5 overflow-y-auto rounded-2xl border border-cborder p-3">
        {results.map((r) => (
          <li key={r.index} className="flex items-start gap-2 text-[13px] leading-5">
            {r.ok ? (
              <CheckCircle2 size={14} className="mt-0.5 shrink-0 text-csuccess" aria-hidden />
            ) : (
              <AlertTriangle size={14} className="mt-0.5 shrink-0 text-cdanger" aria-hidden />
            )}
            <span className="min-w-0">
              <span className="num me-1 text-cmuted">{toFa(r.index + 1)}.</span>
              <span className={"font-bold " + (r.ok ? "text-ctext" : "text-cdanger")}>
                {r.title || "—"}
              </span>
              {!r.ok && <span className="block text-cmuted">{r.errors?.join("؛ ")}</span>}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
