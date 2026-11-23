"use client";

// منطق ورود از اکسل در ویزارد آمار — وضعیت پیش‌نمایش/ایرادها/نام فایل و
// مدیریت‌کننده‌های دانلود نمونه، خواندن فایل و تأیید ثبت — از StatisticsEntryWizard
// جدا شده (فقط-جابه‌جایی، بدون تغییر منطق)

import { useRef, useState } from "react";
import type { Dispatch, SetStateAction } from "react";
import * as XLSX from "xlsx";
import { apiRequest, errorMessage } from "@/lib/api";
import { toFa } from "@/lib/format";
import { isNative, saveNativeTemplate } from "@/lib/native";
import {
  readStatsRows,
  statsColumns,
  statsGuideLines,
  statsSheetMarker,
  validateStatsRows,
  type ExcelIssue,
} from "@/lib/statistics-template-excel";
import { newRowKey, periodLabel } from "./statistics/wizard/meta";
import type { DraftRow, LeafResponse, SaveResponse, TemplateOption } from "./statistics/wizard/meta";

export function useStatisticsEntryWizardExcel({
  leaf,
  template,
  period,
  openLeaf,
  setBusy,
  setError,
  setNotice,
}: {
  leaf: LeafResponse | null;
  template: TemplateOption | null;
  period: string;
  openLeaf: (nodeId: string, path: string[], ids?: string[], selectedPeriod?: string) => Promise<void>;
  setBusy: Dispatch<SetStateAction<boolean>>;
  setError: Dispatch<SetStateAction<string>>;
  setNotice: Dispatch<SetStateAction<string>>;
}) {
  const [excelPreview, setExcelPreview] = useState<DraftRow[] | null>(null);
  const [excelIssues, setExcelIssues] = useState<ExcelIssue[]>([]);
  const [excelFileName, setExcelFileName] = useState("");
  const fileInput = useRef<HTMLInputElement | null>(null);

  const downloadTemplate = async () => {
    if (!leaf || !template) return;
    const path = leaf.path.join(" / ");
    const columns = statsColumns(leaf.fields);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, XLSX.utils.aoa_to_sheet([columns.map((column) => column.label)]), "داده");
    const sheet = workbook.Sheets["داده"];
    XLSX.utils.sheet_add_aoa(sheet, [[statsSheetMarker(template.id, leaf.template.version, leaf.node.id, period)]], { origin: "A2" });
    XLSX.utils.book_append_sheet(workbook, XLSX.utils.aoa_to_sheet(statsGuideLines(leaf.fields, path, periodLabel(period)).map((line) => [line])), "راهنما");
    const name = `stats-${leaf.node.id.slice(-6)}-${period}.xlsx`;
    if (isNative()) {
      await saveNativeTemplate(name, new Uint8Array(XLSX.write(workbook, { type: "array", bookType: "xlsx" }) as ArrayBuffer));
      setNotice("فایل نمونه ذخیره شد.");
    } else {
      XLSX.writeFile(workbook, name);
      setNotice("فایل نمونه دانلود شد.");
    }
  };

  const chooseFile = async (file: File) => {
    if (!leaf || !template) return;
    if (!file.name.toLowerCase().endsWith(".xlsx")) {
      setError("فایل اکسل با پسوند xlsx انتخاب کنید.");
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setError("حجم فایل حداکثر دو مگابایت باشد.");
      return;
    }
    setBusy(true);
    setError("");
    setExcelIssues([]);
    setExcelPreview(null);
    try {
      const buffer = await file.arrayBuffer();
      const workbook = XLSX.read(new Uint8Array(buffer), { type: "array" });
      const sheet = workbook.Sheets[workbook.SheetNames[0]];
      if (!sheet) {
        setError("فایل هیچ شیتی ندارد.");
        return;
      }
      const matrix = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, raw: false, defval: "", blankrows: true });
      const parsed = readStatsRows(matrix as unknown[][], leaf.fields, {
        templateId: template.id,
        version: leaf.template.version,
        nodeId: leaf.node.id,
        period,
      });
      const issues: ExcelIssue[] = [...parsed.issues];
      issues.push(...validateStatsRows(leaf.fields, parsed.rows));

      setExcelPreview(parsed.rows.map((row) => ({ key: newRowKey(), label: "", values: Object.fromEntries(leaf.fields.map((field) => [field.key, row.values[field.key] ?? ""])) })));
      setExcelIssues(issues);
      setExcelFileName(file.name);
      if (issues.length === 0) {
        setNotice(`${toFa(parsed.rows.length)} ردیف خوانده شد؛ بررسی و تأیید کنید.`);
      }
    } catch {
      setError("خواندن فایل ممکن نشد؛ از سالم بودن فایل مطمئن شوید.");
    } finally {
      setBusy(false);
      if (fileInput.current) fileInput.current.value = "";
    }
  };

  const confirmExcel = async () => {
    if (!leaf || !template || !excelPreview || excelIssues.length > 0) return;
    setBusy(true);
    setError("");
    try {
      const requestKey = `${leaf.node.id}:${period}:${excelPreview.length}:${Date.now().toString(36)}`;
      const data = await apiRequest<SaveResponse>("/api/statistics/entry", "POST", {
        body: {
          action: "import",
          templateId: template.id,
          nodeId: leaf.node.id,
          period,
          expectedVersion: leaf.template.version,
          requestKey,
          markerVersion: leaf.template.version,
          markerNodeId: leaf.node.id,
          markerPeriod: period,
          rows: excelPreview.map((row) => ({ label: row.label, values: row.values })),
        },
      });
      setNotice(
       `آمار «${template.title} / ${data.pathLabel}» برای ${periodLabel(data.period)} از فایل اکسل ثبت شد — ${toFa(data.count)} ردیف.`,
      );
      setExcelPreview(null);
      setExcelIssues([]);
      setExcelFileName("");
      await openLeaf(leaf.node.id, data.path);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return {
    excelPreview,
    setExcelPreview,
    excelIssues,
    setExcelIssues,
    excelFileName,
    setExcelFileName,
    fileInput,
    downloadTemplate,
    chooseFile,
    confirmExcel,
  };
}
