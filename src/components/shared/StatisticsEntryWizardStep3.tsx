"use client";

// گام ۳ ویزارد آمار — نوار عنوان، ردیف‌های دستی یا ورود از اکسل و دکمهٔ بازگشت
// (از StatisticsEntryWizard جدا شده — انتقال صرف JSX، بدون تغییر منطق)

import type { Dispatch, RefObject, SetStateAction } from "react";
import { BackButton } from "@/components/shared/statistics-ui";
import type { ExcelIssue } from "@/lib/statistics-template-excel";
import type { DraftRow, LeafResponse } from "./statistics/wizard/meta";
import { StatisticsEntryWizardExcelImport } from "./StatisticsEntryWizardExcelImport";
import { StatisticsEntryWizardManualRows } from "./StatisticsEntryWizardManualRows";
import { StatisticsEntryWizardStep3Header } from "./StatisticsEntryWizardStep3Header";

export function StatisticsEntryWizardStep3({
  leaf,
  tab,
  setTab,
  rows,
  addRow,
  removeRow,
  rowIssues,
  setValue,
  hasIssues,
  save,
  busy,
  setRows,
  setNotice,
  fileInput,
  chooseFile,
  downloadTemplate,
  excelFileName,
  excelIssues,
  excelPreview,
  confirmExcel,
  setExcelPreview,
  setExcelIssues,
  setExcelFileName,
  restart,
}: {
  leaf: LeafResponse;
  tab: "manual" | "excel";
  setTab: Dispatch<SetStateAction<"manual" | "excel">>;
  rows: DraftRow[];
  addRow: () => void;
  removeRow: (rowKey: string) => void;
  rowIssues: (row: DraftRow) => Record<string, string>;
  setValue: (rowKey: string, fieldKey: string, value: string) => void;
  hasIssues: boolean;
  save: () => Promise<void>;
  busy: boolean;
  setRows: Dispatch<SetStateAction<DraftRow[]>>;
  setNotice: Dispatch<SetStateAction<string>>;
  fileInput: RefObject<HTMLInputElement | null>;
  chooseFile: (file: File) => Promise<void>;
  downloadTemplate: () => Promise<void>;
  excelFileName: string;
  excelIssues: ExcelIssue[];
  excelPreview: DraftRow[] | null;
  confirmExcel: () => Promise<void>;
  setExcelPreview: Dispatch<SetStateAction<DraftRow[] | null>>;
  setExcelIssues: Dispatch<SetStateAction<ExcelIssue[]>>;
  setExcelFileName: Dispatch<SetStateAction<string>>;
  restart: () => void;
}) {
  return (
    <>
      <StatisticsEntryWizardStep3Header leaf={leaf} tab={tab} setTab={setTab} />
      {tab === "manual" && (
        <StatisticsEntryWizardManualRows
          leaf={leaf}
          rows={rows}
          addRow={addRow}
          removeRow={removeRow}
          rowIssues={rowIssues}
          setValue={setValue}
          hasIssues={hasIssues}
          save={save}
          busy={busy}
          setRows={setRows}
          setNotice={setNotice}
        />
      )}
      {tab === "excel" && leaf.writable && (
        <StatisticsEntryWizardExcelImport
          leaf={leaf}
          fileInput={fileInput}
          chooseFile={chooseFile}
          downloadTemplate={downloadTemplate}
          excelFileName={excelFileName}
          excelIssues={excelIssues}
          excelPreview={excelPreview}
          busy={busy}
          confirmExcel={confirmExcel}
          setExcelPreview={setExcelPreview}
          setExcelIssues={setExcelIssues}
          setExcelFileName={setExcelFileName}
        />
      )}

      <div className="flex flex-wrap items-center gap-2">
        <BackButton onClick={() => void restart()} label="انتخاب گزارش دیگر" />
      </div>
    </>
  );
}
