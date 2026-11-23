// ============================================================================
// محیط ۲ — ورود اطلاعات آماری (کاربر ثبت آمار)
//
// منطق ورود از اکسل به useStatisticsEntryWizardExcel و نمایش گام ۳ به
// StatisticsEntryWizardStep3 جدا شده‌اند (فقط-جابه‌جایی، بدون تغییر منطق)
// ============================================================================

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { RefreshCw } from "lucide-react";
import { apiRequest, errorMessage } from "@/lib/api";
import { toFa } from "@/lib/format";
import { validateEntryValues } from "@/lib/statistics-template";
import { InlineNotice, uiSecondary } from "@/components/shared/statistics-ui";

import { currentPeriod, emptyRow, newRowKey, periodLabel } from "./statistics/wizard/meta";
import type { DraftRow, LeafResponse, ListResponse, Option, OptionsResponse, SaveResponse, TemplateOption } from "./statistics/wizard/meta";

import { StatisticsEntryWizardHeader } from "./StatisticsEntryWizardHeader";
import { StatisticsEntryWizardStep1 } from "./StatisticsEntryWizardStep1";
import { StatisticsEntryWizardStep2 } from "./StatisticsEntryWizardStep2";
import { StatisticsEntryWizardStep3 } from "./StatisticsEntryWizardStep3";
import { useStatisticsEntryWizardExcel } from "./useStatisticsEntryWizardExcel";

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
  const [optionSearch, setOptionSearch] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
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

  const {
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
  } = useStatisticsEntryWizardExcel({
    leaf,
    template,
    period,
    openLeaf,
    setBusy,
    setError,
    setNotice,
  });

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
        <StatisticsEntryWizardStep3
          leaf={leaf}
          tab={tab}
          setTab={setTab}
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
          fileInput={fileInput}
          chooseFile={chooseFile}
          downloadTemplate={downloadTemplate}
          excelFileName={excelFileName}
          excelIssues={excelIssues}
          excelPreview={excelPreview}
          confirmExcel={confirmExcel}
          setExcelPreview={setExcelPreview}
          setExcelIssues={setExcelIssues}
          setExcelFileName={setExcelFileName}
          restart={restart}
        />
      )}
    </div>
  );
}
