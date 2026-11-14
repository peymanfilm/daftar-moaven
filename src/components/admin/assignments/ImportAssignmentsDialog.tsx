"use client";

// دیالوگ «ورود تکالیف از اکسل» — سه مرحله: انتخاب فایل → پیش‌نمایش و اعتبارسنجی → ثبت
//
//  • پارس فایل با SheetJS (xlsx) — شیت «تکالیف» (یا «مصوبات» قالب قدیمی) یا نخستین شیت با هدرهای شناخته‌شده
//  • پشتیبانی هر ۴ نوع سند: ستون «نوع تکلیف» نوع را تعیین می‌کند (خالی = مصوبه، سازگاری با قالب قدیمی)
//  • تطبیق ستون‌ها با مترادف‌ها (src/lib/assignment-import) — ترتیب ستون‌ها مهم نیست
//  • پیش‌نمایش ردیف‌به‌ردیف با خطای فارسی هر ردیف — فقط ردیف‌های معتبر ثبت می‌شوند
//  • «دانلود قالب» همان قالب رسمی را می‌سازد (هدر + شیت راهنما) تا کاربر بی‌گو шабیر نماند

import { useRef, useState } from "react";
import * as XLSX from "xlsx";
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardList,
  Download,
  FileSpreadsheet,
  Loader2,
  Upload,
} from "lucide-react";
import { AdminButton, AdminDialog } from "@/components/admin/ui";
import { ServerUser } from "@/lib/endpoints";
import { toFa } from "@/lib/format";
import { DOC_TYPE_LABEL } from "@/lib/types";
import {
  IMPORT_COLS,
  MIN_MATCHED_HEADERS,
  buildRowPayload,
  mapDocType,
  matchHeaders,
  type ImportRow,
  type ImportRowKey,
  type RowBuildResult,
} from "@/lib/assignment-import";

type Stage = "pick" | "preview" | "done";

interface ImportResultRow {
  index: number;
  ok: boolean;
  title?: string;
  errors?: string[];
}

const TEMPLATE_SHEET = "تکالیف";
/** شیت قالب قدیمی «ورود مصوبات» — برای سازگاری با فایل‌های قبلی هم پذیرفته می‌شود */
const LEGACY_SHEET = "مصوبات";

/** توضیح یک‌خطی هر ستون برای راهنمای درون‌دیالوگ و شیت راهنمای قالب */
const COL_GUIDE: Record<ImportRowKey, { req: boolean; hint: string; sample: string }> = {
  type: { req: false, hint: "مکاتبات، مصوبه، ابلاغیه، دستور شفاهی — خالی بماند تا «مصوبه» ثبت شود", sample: "مصوبه" },
  subject: { req: true, hint: "موضوع تکلیف — در مصوبه اگر پر شود عنوان کارتابل همین است (جدا از عنوان جلسه)", sample: "سامانه‌سازی فرآیند درخواست‌های پژوهشی" },
  session: { req: false, hint: "فقط مصوبه — عنوان جلسه/رویداد (نقش مرجع تصویب و زمینهٔ سند)", sample: "جلسهٔ شورای معاونت" },
  text: { req: false, hint: "فقط مصوبه — متن کامل مصوبه (اختیاری)", sample: "تدوین برنامهٔ سالانهٔ پژوهشی تا پایان سال" },
  action: { req: true, hint: "اقدامی که مجری باید انجام دهد", sample: "تهیهٔ گزارش عملکرد و ارسال به دبیرخانه" },
  letterNo: { req: false, hint: "شماره سند — خالی بماند تا «—» ثبت شود", sample: "۱۲۳۴/۵" },
  regDate: { req: true, hint: "تاریخ سند — شمسی با قالب ۱۴۰۵/۰۸/۲۴", sample: "۱۴۰۵/۰۸/۲۴" },
  deadlineDate: { req: true, hint: "تاریخ شمسی یا نسبی نسبت به تاریخ سند (۳ روز، ۲ هفته، ۱ ماه)", sample: "۱ هفته" },
  deadlineTime: { req: false, hint: "ساعت مهلت — خالی بماند تا ۱۲:۰۰ ثبت شود", sample: "۱۲:۰۰" },
  executors: { req: true, hint: "نام سمت مدیرکل‌ها یا «دفتر»، جدا با «،» — باید با فهرست سیستم یکی باشد", sample: "مدیرکل پژوهش، دفتر" },
  cc: { req: false, hint: "رونوشت‌ها — مثل مجریان، جدا با «،» (در ابلاغیه گیرندگان اقدام می‌شوند)", sample: "مدیرکل فناوری اطلاعات" },
  importance: { req: false, hint: "عادی، فوری، آنی و حائز اهمیت — خالی بماند تا عادی شود", sample: "فوری" },
  steps: { req: false, hint: "فقط مصوبه — مراحل اجرا، جدا با «،» یا «|»", sample: "مطالعهٔ اسناد|تدوین گزارش" },
  sender: { req: false, hint: "فقط مکاتبات — فرستنده نامه", sample: "سازمان برنامه و بودجه" },
  issuer: { req: false, hint: "فقط ابلاغیه — صادرکننده ابلاغیه", sample: "معاونت پژوهش" },
  place: { req: false, hint: "فقط دستور شفاهی — محل صدور دستور", sample: "بازدید از سالن کنفرانس" },
  orderTime: { req: false, hint: "فقط دستور شفاهی — ساعت دستور؛ خالی بماند تا ۱۰:۰۰ ثبت شود", sample: "۱۰:۳۰" },
};

/** ساخت فایل قالب رسمی — هدر + شیت راهنما؛ ستون‌های تاریخ متنی تا اکسل تاریخ را تبدیل نکند */
function downloadTemplate() {
  const header = (Object.keys(COL_GUIDE) as ImportRowKey[]).map((k) => IMPORT_COLS[k]);
  const guideRows = (Object.keys(COL_GUIDE) as ImportRowKey[]).map((k) => [
    IMPORT_COLS[k],
    COL_GUIDE[k].req ? "الزامی" : "اختیاری",
    COL_GUIDE[k].hint,
    COL_GUIDE[k].sample,
  ]);
  const data = XLSX.utils.aoa_to_sheet([header]);
  data["!cols"] = header.map((h) => ({ wch: Math.max(14, h.length + 4) }));
  data["!views"] = [{ RTL: true }];
  const guide = XLSX.utils.aoa_to_sheet([
    ["ستون", "الزام", "توضیح", "نمونه"],
    ...guideRows,
  ]);
  guide["!cols"] = [{ wch: 22 }, { wch: 8 }, { wch: 60 }, { wch: 34 }];
  guide["!views"] = [{ RTL: true }];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, data, TEMPLATE_SHEET);
  XLSX.utils.book_append_sheet(wb, guide, "راهنما");
  XLSX.writeFile(wb, "قالب-ورود-تکالیف.xlsx");
}

export function ImportAssignmentsDialog({
  users,
  onClose,
  onDone,
}: {
  users: ServerUser[];
  onClose: () => void;
  /** پس از ثبت موفق — فهرست تکالیف تازه می‌شود */
  onDone: () => void;
}) {
  const [stage, setStage] = useState<Stage>("pick");
  const [fileName, setFileName] = useState("");
  const [rows, setRows] = useState<ImportRow[]>([]);
  const [built, setBuilt] = useState<RowBuildResult[]>([]);
  const [globalError, setGlobalError] = useState("");
  const [busy, setBusy] = useState(false);
  const [results, setResults] = useState<ImportResultRow[]>([]);
  const [created, setCreated] = useState(0);
  const fileRef = useRef<HTMLInputElement>(null);

  const validCount = built.filter((b) => b.ok).length;
  const invalidCount = built.length - validCount;

  /** خواندن فایل + تطبیق هدر + ساخت پیش‌نمایش */
  const handleFile = async (file: File) => {
    setGlobalError("");
    try {
      const buf = new Uint8Array(await file.arrayBuffer());
      const wb = XLSX.read(buf, { type: "array" });
      // شیت «تکالیف» (و قالب قدیمی «مصوبات») مقدم است؛ وگرنه نخستین شیت که هدرهایش شناخته می‌شود
      const preferred = [TEMPLATE_SHEET, LEGACY_SHEET].filter((n) => wb.SheetNames.includes(n));
      const candidates = [...preferred, ...wb.SheetNames.filter((n) => !preferred.includes(n))];
      let matched: Partial<Record<ImportRowKey, number>> | null = null;
      let matrix: string[][] = [];
      for (const name of candidates) {
        const ws = wb.Sheets[name];
        if (!ws) continue;
        const m = XLSX.utils.sheet_to_json<string[]>(ws, { header: 1, raw: false, defval: "" });
        const headerIdx = m.findIndex((r) => r.filter((c) => String(c).trim()).length >= 3);
        if (headerIdx === -1) continue;
        const hit = matchHeaders(m[headerIdx].map(String));
        if (Object.keys(hit).length >= MIN_MATCHED_HEADERS) {
          matched = hit;
          matrix = m.slice(headerIdx + 1);
          break;
        }
      }
      if (!matched) {
        setGlobalError(
          "ستون‌های قالب شناسایی نشدند. فایل را با «دانلود قالب» تهیه کنید یا هدرها را مطابق قالب بنویسید.",
        );
        return;
      }
      const parsed: ImportRow[] = matrix
        .map((cells) => {
          const row: ImportRow = {};
          for (const [k, i] of Object.entries(matched!) as [ImportRowKey, number][]) {
            const v = String(cells[i] ?? "").trim();
            if (v) row[k] = v;
          }
          return row;
        })
        // ردیف‌های کاملاً خالی (بین ردیف‌ها) نادیده گرفته می‌شوند
        .filter((r) => Object.keys(r).length > 0);
      if (parsed.length === 0) {
        setGlobalError("هیچ ردیفی در فایل یافت نشد.");
        return;
      }
      if (parsed.length > 200) {
        setGlobalError(`فایل ${toFa(parsed.length)} ردیف دارد — هر بار حداکثر ۲۰۰ تکلیف قابل ورود است.`);
        return;
      }
      setFileName(file.name);
      setRows(parsed);
      setBuilt(parsed.map((r) => buildRowPayload(r, users)));
      setStage("preview");
    } catch {
      setGlobalError("خواندن فایل ناموفق بود؛ فایل اکسل معتبر (.xlsx/.xls/.csv) انتخاب کنید.");
    }
  };

  /** ثبت ردیف‌های معتبر در سرور — نتیجهٔ ردیف‌به‌ردیف نمایش داده می‌شود */
  const submit = async () => {
    setBusy(true);
    setGlobalError("");
    try {
      const payloadRows = rows.filter((_, i) => built[i]?.ok);
      const res = await fetch("/api/assignments/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rows: payloadRows }),
      });
      const data = await res.json();
      if (!res.ok || !data?.ok) {
        setGlobalError(data?.message || "ثبت انبوه ناموفق بود.");
        return;
      }
      setResults(data.results as ImportResultRow[]);
      setCreated(Number(data.created ?? 0));
      setStage("done");
    } catch {
      setGlobalError("ارتباط با سرور برقرار نشد.");
    } finally {
      setBusy(false);
    }
  };

  const close = () => {
    if (stage === "done" && created > 0) onDone();
    onClose();
  };

  const pickFooter = (
    <>
      <AdminButton onClick={close}>انصراف</AdminButton>
      <AdminButton tone="ghost" onClick={downloadTemplate}>
        <Download size={14} />
        دانلود قالب
      </AdminButton>
    </>
  );

  const previewFooter = (
    <>
      <AdminButton onClick={() => setStage("pick")} disabled={busy}>
        بازگشت
      </AdminButton>
      <AdminButton tone="primary" onClick={() => void submit()} disabled={validCount === 0 || busy}>
        {busy ? <Loader2 size={14} className="animate-spin" /> : <ClipboardList size={14} />}
        ثبت {toFa(validCount)} تکلیف معتبر
      </AdminButton>
    </>
  );

  const doneFooter = (
    <AdminButton tone="primary" onClick={close}>
      بستن
    </AdminButton>
  );

  return (
    <AdminDialog
      open
      onClose={close}
      wide
      title="ورود تکالیف از اکسل"
      subtitle={
        stage === "pick"
          ? "فایل را بر اساس قالب رسمی پر کنید؛ ستون «نوع تکلیف» نوع سند را تعیین می‌کند (مکاتبات، مصوبه، ابلاغیه، دستور شفاهی — خالی = مصوبه)"
          : stage === "preview"
            ? `${fileName} — ${toFa(rows.length)} ردیف خوانده شد`
            : "نتیجهٔ ورود انبوه"
      }
      footer={stage === "pick" ? pickFooter : stage === "preview" ? previewFooter : doneFooter}
    >
      {globalError && (
        <div
          role="alert"
          className="mb-3 flex items-start gap-2 rounded-xl border border-cdanger/40 bg-cdanger/10 px-3.5 py-2.5 text-[13.5px] font-bold text-cdanger"
        >
          <AlertTriangle size={15} className="mt-0.5 shrink-0" />
          <span>{globalError}</span>
        </div>
      )}

      {stage === "pick" && (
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
                if (f) void handleFile(f);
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
      )}

      {stage === "preview" && (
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
      )}

      {stage === "done" && (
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
      )}
    </AdminDialog>
  );
}
