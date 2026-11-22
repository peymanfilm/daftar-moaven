"use client";

// دیالوگ «ورود تکالیف از اکسل» — سه مرحله: انتخاب فایل → پیش‌نمایش و اعتبارسنجی → ثبت
//
//  • پارس فایل با SheetJS (xlsx) — شیت «تکالیف» (یا «مصوبات» قالب قدیمی) یا نخستین شیت با هدرهای شناخته‌شده
//  • پشتیبانی هر ۴ نوع سند: ستون «نوع تکلیف» نوع را تعیین می‌کند (خالی = مصوبه، سازگاری با قالب قدیمی)
//  • تطبیق ستون‌ها با مترادف‌ها (src/lib/assignment-import) — ترتیب ستون‌ها مهم نیست
//  • پیش‌نمایش ردیف‌به‌ردیف با خطای فارسی هر ردیف — فقط ردیف‌های معتبر ثبت می‌شوند
//  • «دانلود قالب» همان قالب رسمی را می‌سازد (هدر + شیت راهنما) تا کاربر بی‌گو шабیر نماند

import { useState } from "react";
import * as XLSX from "xlsx";
import { AlertTriangle, ClipboardList, Download, Loader2 } from "lucide-react";
import { AdminButton, AdminDialog } from "@/components/admin/ui";
import { ServerUser } from "@/lib/endpoints";
import { toFa } from "@/lib/format";
import {
  MIN_MATCHED_HEADERS,
  buildRowPayload,
  matchHeaders,
  type ImportRow,
  type ImportRowKey,
  type RowBuildResult,
} from "@/lib/assignment-import";
import { TEMPLATE_SHEET, LEGACY_SHEET, downloadTemplate } from "./importTemplate";
import {
  ImportDoneStage,
  ImportPickStage,
  ImportPreviewStage,
  type ImportResultRow,
} from "./ImportStages";

type Stage = "pick" | "preview" | "done";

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

      {stage === "pick" && <ImportPickStage onFile={handleFile} />}

      {stage === "preview" && (
        <ImportPreviewStage rows={rows} built={built} validCount={validCount} invalidCount={invalidCount} />
      )}

      {stage === "done" && <ImportDoneStage results={results} created={created} />}
    </AdminDialog>
  );
}
