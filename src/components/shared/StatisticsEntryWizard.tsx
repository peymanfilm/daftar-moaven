"use client";

// ============================================================================
// محیط ۲ — ورود اطلاعات آماری (کاربر ثبت آمار)
// ============================================================================

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import * as XLSX from "xlsx";
import { RefreshCw } from "lucide-react";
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
import { validateEntryValues } from "@/lib/statistics-template";
import { BackButton, InlineNotice, uiSecondary } from "@/components/shared/statistics-ui";

import { currentPeriod, emptyRow, newRowKey, periodLabel } from "./statistics/wizard/meta";
import type { DraftRow, LeafResponse, ListResponse, Option, OptionsResponse, SaveResponse, TemplateOption } from "./statistics/wizard/meta";

import { StatisticsEntryWizardExcelImport } from "./StatisticsEntryWizardExcelImport";
import { StatisticsEntryWizardHeader } from "./StatisticsEntryWizardHeader";
import { StatisticsEntryWizardManualRows } from "./StatisticsEntryWizardManualRows";
import { StatisticsEntryWizardStep1 } from "./StatisticsEntryWizardStep1";
import { StatisticsEntryWizardStep2 } from "./StatisticsEntryWizardStep2";
import { StatisticsEntryWizardStep3Header } from "./StatisticsEntryWizardStep3Header";

export function StatisticsEntryWizard({ initialTemplateId }: { initialTemplateId?: string }) {
  const [list, setList] = useState<ListResponse | null>(null);
  const [unitId, setUnitId] = useState("");
  const [template, setTemplate] = useState<TemplateOption | null>(null);
  const [period, setPeriod] = useState(currentPeriod());
  const [pathIds, setPathIds] = useState<string[]>([]);
  const [pathTitles, setPathTitles] = useState<string[]>([]);
  const [options, setOptions] = useState<Option[]>([]);
  const [leaf, setLeaf] = useState<LeafResponse | null>(null);
  const [rows, setRows] = useState<DraftRow[]>([]);
  const [tab, setTab] = useState<"manual" | "excel">("manual");
  const [currentStep, setCurrentStep] = useState(0);
  const [excelPreview, setExcelPreview] = useState<DraftRow[] | null>(null);
  const [excelIssues, setExcelIssues] = useState<ExcelIssue[]>([]);
  const [excelFileName, setExcelFileName] = useState("");
  const [optionSearch, setOptionSearch] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const fileInput = useRef<HTMLInputElement | null>(null);
  const previewApplied = useRef(false);

  const dirty = rows.some((row) => Object.values(row.values).some((value) => String(value ?? "").trim() !== ""));


  const confirmLeave = useCallback(
    (action: () => void) => {
      if (!dirty) {
        action();
        return;
      }
      const ok = window.confirm("داده‌های واردشده ذخیره نشده‌اند. با تغییر مسیر از دست می‌روند. ادامه می‌دهید؟");
      if (ok) action();
    },
    [dirty],
  );

  const loadList = useCallback(async (selectedUnit = "") => {
    setBusy(true);
    try {
      const data = await apiRequest<ListResponse>("/api/statistics/entry", "GET", { query: { unitId: selectedUnit || undefined } });
      setList(data);
      setError("");
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }, []);

  useEffect(() => { void loadList(); }, [loadList]);

  const templates = useMemo(() => (list ? list.templates.filter((item) => !unitId || item.unitId === unitId) : []), [list, unitId]);

  const chooseTemplate = useCallback(
    async (item: TemplateOption) => {
      confirmLeave(() => {
        setTemplate(item);
        setUnitId(item.unitId);
        setPathIds([]);
        setPathTitles([]);
        setLeaf(null);
        setRows([]);
        setError("");
        setNotice("");
        setBusy(true);
        void (async () => {
          try {
            const data = await apiRequest<OptionsResponse>("/api/statistics/entry", "GET", { query: { templateId: item.id } });
            setOptions(data.options);
            setCurrentStep(1);
          } catch (err) {
            setError(errorMessage(err));
          } finally {
            setBusy(false);
          }
        })();
      });
    },
    [confirmLeave],
  );

  useEffect(() => {
    if (!initialTemplateId || !list || template || previewApplied.current) return;
    const initial = list.templates.find((item) => item.id === initialTemplateId);
    if (initial) {
      previewApplied.current = true;
      void chooseTemplate(initial);
    }
  }, [initialTemplateId, list, template, chooseTemplate]);

  const openLeaf = useCallback(
    async (nodeId: string, path: string[], ids: string[] = pathIds, selectedPeriod = period) => {
      if (!template) return;
      setBusy(true);
      try {
        const data = await apiRequest<LeafResponse>("/api/statistics/entry", "GET", { query: { templateId: template.id, nodeId, period: selectedPeriod } });
        setLeaf(data);
        setPathTitles(path);
        setPathIds(ids);
        setCurrentStep(2);
        const existing = data.rows.map((row) => {
          const values: Record<string, string> = {};
          for (const field of data.fields) {
            values[field.key] = String(row.values[field.key] ?? "");
          }
          return { key: newRowKey(), label: row.label, values };
        });
        setRows(existing.length > 0 ? existing : [emptyRow(data.fields)]);
        setTab("manual");
        setExcelPreview(null);
        setExcelIssues([]);
        setExcelFileName("");
        setError("");
        setNotice("");
      } catch (err) {
        setError(errorMessage(err));
      } finally {
        setBusy(false);
      }
    },
    [template, period, pathIds],
  );

  const openNode = useCallback(
    async (nodeId: string, title: string) => {
      if (!template) return;
      const nextIds = [...pathIds, nodeId];
      const nextTitles = [...pathTitles, title];
      setBusy(true);
      try {
        const data = await apiRequest<OptionsResponse>("/api/statistics/entry", "GET", { query: { templateId: template.id, parentId: nodeId } });
        setPathIds(nextIds);
        setPathTitles(nextTitles);
        setOptions(data.options);
        setOptionSearch("");
        setError("");
        if (data.options.length === 0) {
          await openLeaf(nodeId, nextTitles, nextIds);
        }
      } catch (err) {
        setError(errorMessage(err));
      } finally {
        setBusy(false);
      }
    },
    [template, pathTitles, pathIds, openLeaf],
  );

  const navigatePath = (index: number) => {
    if (!template) return;
    confirmLeave(() => {
      const ids = pathIds.slice(0, index + 1);
      const titles = pathTitles.slice(0, index + 1);
      if (leaf && ids.at(-1) === leaf.node.id) {
        setPathIds(ids);
        setPathTitles(titles);
        return;
      }
      setBusy(true);
      void apiRequest<OptionsResponse>("/api/statistics/entry", "GET", {
        query: { templateId: template.id, parentId: ids[index] },
      }).then((data) => {
        setPathIds(ids);
        setPathTitles(titles);
        setOptions(data.options);
        setLeaf(null);
        setRows([]);
        setCurrentStep(1);
      }).catch((err) => setError(errorMessage(err))).finally(() => setBusy(false));
    });
  };

  const backToCategories = () => {
    if (!template) return;
    confirmLeave(() => {
      const parentIds = leaf ? pathIds.slice(0, -1) : pathIds;
      const parentTitles = leaf ? pathTitles.slice(0, -1) : pathTitles;
      const parentId = parentIds.at(-1) ?? null;
      setBusy(true);
      void apiRequest<OptionsResponse>("/api/statistics/entry", "GET", {
        query: { templateId: template.id, parentId: parentId ?? undefined },
      }).then((data) => {
        setPathIds(parentIds);
        setPathTitles(parentTitles);
        setOptions(data.options);
        setOptionSearch("");
        setLeaf(null);
        setRows([]);
        setCurrentStep(1);
      }).catch((err) => setError(errorMessage(err))).finally(() => setBusy(false));
    });
  };


  const setValue = (rowKey: string, fieldKey: string, value: string) => {
    setRows((current) =>
      current.map((row) => {
        if (row.key !== rowKey) return row;
        const nextValues = { ...row.values, [fieldKey]: value };
        const nextLabel = leaf?.fields.find((field) => field.key === fieldKey && field.label === "نام مرکز") ? value : row.label;
        return { ...row, label: nextLabel, values: nextValues };
      }),
    );
    setNotice("");
  };

  const addRow = () => {
    if (!leaf) return;
    setRows((current) => [...current, emptyRow(leaf.fields)]);
  };

  const removeRow = (rowKey: string) => {
    setRows((current) => (current.length <= 1 ? current : current.filter((row) => row.key !== rowKey)));
  };

  const rowIssues = useCallback(
    (row: DraftRow): Record<string, string> => {
      if (!leaf) return {};
      const issues = validateEntryValues(leaf.fields, row.values);
      return Object.fromEntries(issues.map((issue) => [issue.field, issue.message]));
    },
    [leaf],
  );

  const hasIssues = useMemo(
    () => rows.some((row) => Object.keys(rowIssues(row)).length > 0),
    [rows, rowIssues],
  );

  const save = async () => {
    if (!leaf || !template) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const payload = rows
        .filter((row) => Object.values(row.values).some((value) => String(value ?? "").trim() !== ""))
        .map((row) => ({ label: row.label, values: row.values }));
      if (payload.length === 0) {
        setError("هیچ ردیفی پر نشده است.");
        return;
      }
      const data = await apiRequest<SaveResponse>("/api/statistics/entry", "POST", {
        body: {
          action: "save",
          templateId: template.id,
          nodeId: leaf.node.id,
          period,
          expectedVersion: leaf.template.version,
          rows: payload,
          replace: true,
        },
      });
      setNotice(
        `آمار «${template.title} / ${data.pathLabel}» برای ${periodLabel(data.period)} ثبت شد — ${toFa(data.count)} ردیف.`,
      );
      await openLeaf(leaf.node.id, data.path);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };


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

  const restart = () => {
    confirmLeave(() => {
      setTemplate(null);
      setLeaf(null);
      setOptions([]);
      setPathIds([]);
      setPathTitles([]);
      setRows([]);
      setNotice("");
      setError("");
      setCurrentStep(0);
    });
  };

  if (error && !list) {
    return (
      <div dir="rtl" className="space-y-3">
        <InlineNotice tone="error">{error}</InlineNotice>
        <button type="button" className={uiSecondary} onClick={() => void loadList()}>
          <RefreshCw size={16} aria-hidden /> تلاش مجدد
        </button>
      </div>
    );
  }

  return (
    <div dir="rtl" className="space-y-3">
      <StatisticsEntryWizardHeader
        currentStep={currentStep}
        template={template}
        period={period}
        pathTitles={pathTitles}
        confirmLeave={confirmLeave}
        restart={restart}
        backToCategories={backToCategories}
        navigatePath={navigatePath}
      />

      {error && <InlineNotice tone="error">{error}</InlineNotice>}
      {notice && <InlineNotice tone="success">{notice}</InlineNotice>}

      {/* ─────────── گام ۱: انتخاب گزارش و دوره ─────────── */}
      {currentStep === 0 && (
        <StatisticsEntryWizardStep1
          period={period}
          setPeriod={setPeriod}
          busy={busy}
          unitId={unitId}
          list={list}
          templates={templates}
          leaf={leaf}
          pathIds={pathIds}
          pathTitles={pathTitles}
          confirmLeave={confirmLeave}
          openLeaf={openLeaf}
          setUnitId={setUnitId}
          setTemplate={setTemplate}
          setPathIds={setPathIds}
          setPathTitles={setPathTitles}
          setLeaf={setLeaf}
          setRows={setRows}
          chooseTemplate={chooseTemplate}
        />
      )}

      {/* ─────────── گام ۲: انتخاب دسته ─────────── */}
      {currentStep === 1 && template && (
        <StatisticsEntryWizardStep2
          options={options}
          restart={restart}
          optionSearch={optionSearch}
          setOptionSearch={setOptionSearch}
          confirmLeave={confirmLeave}
          openNode={openNode}
          pathIds={pathIds}
          navigatePath={navigatePath}
        />
      )}
      {/* ─────────── گام ۳: ثبت اطلاعات ─────────── */}
      {currentStep === 2 && leaf && template && (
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
      )}
    </div>
  );
}
