"use client";

// ============================================================================
// محیط ۲ — ورود اطلاعات آماری (کاربر ثبت آمار)
// ============================================================================

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import * as XLSX from "xlsx";
import { Check, ChevronLeft, Download, FileSpreadsheet, Plus, RefreshCw, Search, Trash2, Upload } from "lucide-react";
import { apiRequest, errorMessage } from "@/lib/api";
import { toFa } from "@/lib/format";
import { toFaDigits } from "@/lib/digits";
import { toJalali } from "@/lib/jalali";
import { isNative, saveNativeTemplate } from "@/lib/native";
import {
  readStatsRows,
  statsColumns,
  statsGuideLines,
  statsSheetMarker,
  validateStatsRows,
  type ExcelIssue,
} from "@/lib/statistics-template-excel";
import { validateEntryValues, type TemplateField } from "@/lib/statistics-template";
import {
  BackButton,
  Breadcrumb,
  ChoiceCard,
  CountUp,
  EmptyState,
  InlineNotice,
  StepBar,
  uiCard,
  uiField,
  uiLabel,
  uiPrimary,
  uiQuiet,
  uiSecondary,
  cycleAccent,
  ACCENT,
} from "@/components/shared/statistics-ui";

type UnitOption = { id: string; name: string };
type TemplateOption = {
  id: string;
  unitId: string;
  unitName: string;
  title: string;
  unitLabel: string;
  description: string;
  version: number;
};
type ListResponse = { units: UnitOption[]; writable: string[]; templates: TemplateOption[] };
type Option = { id: string; title: string; isLeaf: boolean; childrenCount: number };
type OptionsResponse = {
  template: { id: string; title: string; unitLabel: string; unitId: string };
  writable: boolean;
  parent: { id: string; path: string[] } | null;
  options: Option[];
};
type Row = { id: string; label: string; values: Record<string, string | number | null>; authorName: string; createdAt: string };
type LeafResponse = {
  template: { id: string; title: string; unitLabel: string; unitId: string; version: number };
  writable: boolean;
  node: { id: string; title: string };
  path: string[];
  fields: TemplateField[];
  period: string | null;
  rows: Row[];
};
type DraftRow = { key: string; label: string; values: Record<string, string> };
type SaveResponse = { count: number; path: string[]; pathLabel: string; period: string; version: number };

const STEPS = ["گزارش و دوره", "انتخاب دسته", "ثبت اطلاعات"];
const newRowKey = () => `r-${Math.random().toString(36).slice(2, 10)}`;

function currentPeriod(): string {
  const now = new Date();
  return `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, "0")}`;
}

const J_MONTHS = ["فروردین", "اردیبهشت", "خرداد", "تیر", "مرداد", "شهریور", "مهر", "آبان", "آذر", "دی", "بهمن", "اسفند"];

function periodLabel(period: string): string {
  const [year, month] = period.split("-").map(Number);
  if (!year || !month) return period;
  const jalali = toJalali(new Date(Date.UTC(year, month - 1, 15)));
  return `${J_MONTHS[jalali.jm - 1] ?? month} ${toFaDigits(String(jalali.jy))}`;
}

function periodOptions(): { value: string; label: string }[] {
  const now = new Date();
  const options: { value: string; label: string }[] = [];
  for (let back = 0; back < 12; back += 1) {
    const date = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - back, 1));
    const value = `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
    options.push({ value, label: periodLabel(value) });
  }
  return options;
}

// ─── CountUp نشانگر ──────────────────────────────────────────────────────────
const useCounted = (value: number | null | undefined, duration = 700) => {
  const [shown, setShown] = useState(value ?? 0);
  useEffect(() => {
    if (typeof window === "undefined") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      // کاهش حرکت — پرش به مقدار نهایی در callback (فراخوانی همگام setState در effect مجاز نیست)
      queueMicrotask(() => setShown(value ?? 0));
      return;
    }
    let frame = 0;
    let start: number | null = null;
    const tick = (now: number) => {
      if (start === null) start = now;
      const progress = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      setShown(Math.round((value ?? 0) * eased));
      if (progress < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [value, duration]);
  return shown;
};

function emptyRow(fields: TemplateField[]): DraftRow {
  return { key: newRowKey(), label: "", values: Object.fromEntries(fields.map((field) => [field.key, ""])) };
}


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

  const canMoveStep = (target: number) => {
    if (target === 0) return true;
    if (!template) return false;
    if (target === 1) return true;
    return Boolean(leaf);
  };

  return (
    <div dir="rtl" className="space-y-3">
      {/* ── سرصفحه: گزارش، دوره و مسیر — همیشه بالای صفحه ── */}
      <section className={uiCard}>
        <StepBar
          steps={STEPS}
          current={currentStep}
          onGo={(index) => {
            if (index === 0) {
              confirmLeave(restart);
              return;
            }
            if (index === 1) backToCategories();
          }}
        />

        {template && (
          <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-cborder pt-3 text-[13px]">
            <span className="font-extrabold text-ctext">{template.title}</span>
            <span className="text-cmuted" aria-hidden>
              •
            </span>
            <span className="font-bold text-csoft">{periodLabel(period)}</span>

          </div>
        )}

        {template && pathTitles.length > 0 && (
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-bold text-cmuted">مسیر:</span>
            {pathTitles.map((title, index) => (
              <span key={`${title}-${index}`} className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => navigatePath(index)}
                  className="min-h-9 rounded-lg border border-cborder bg-ccard2 px-2.5 py-1 text-[11px] font-bold text-csoft"
                >
                  {title}
                </button>
                <ChevronLeft size={12} className="text-cmuted" aria-hidden />
              </span>
            ))}
            {pathTitles.length === 0 && <span className="text-[11px] font-semibold text-cmuted">انتخاب نشده</span>}
          </div>
        )}
      </section>

      {error && <InlineNotice tone="error">{error}</InlineNotice>}
      {notice && <InlineNotice tone="success">{notice}</InlineNotice>}

      {/* ─────────── گام ۱: انتخاب گزارش و دوره ─────────── */}
      {currentStep === 0 && (
        <section className={uiCard}>
          <h2 className="text-sm font-extrabold text-ctext">چه گزارشی را می‌خواهید ثبت کنید؟</h2>
          <p className="mt-1 text-[12px] font-semibold leading-6 text-cmuted">
            دورهٔ گزارش را انتخاب کنید، سپس گزارش مورد نظر را باز کنید.
          </p>

          <div className="mt-3">
            <label className={uiLabel} htmlFor="entry-period">
              دورهٔ گزارش (ماه)
            </label>
            <select
              id="entry-period"
              className={uiField}
              value={period}
              onChange={(event) => {
                const selectedPeriod = event.target.value;
                confirmLeave(() => {
                  setPeriod(selectedPeriod);
                  if (leaf) void openLeaf(leaf.node.id, pathTitles, pathIds, selectedPeriod);
                });
              }}
              disabled={busy}
            >
              {periodOptions().map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>

          <details className="mt-3 rounded-xl border border-cborder p-3">
            <summary className="cursor-pointer text-xs font-bold text-csoft">محدود کردن فهرست به یک اداره{unitId ? `: ${list?.units.find((unit) => unit.id === unitId)?.name ?? ""}` : " (اختیاری)"}</summary>
            <label className={uiLabel + " mt-3"} htmlFor="entry-unit">
              ادارهٔ کل (اختیاری — برای فیلتر کردن)
            </label>
            <select
              id="entry-unit"
              className={uiField}
              value={unitId}
              onChange={(event) => {
                setUnitId(event.target.value);
                setTemplate(null);
                setPathIds([]);
                setPathTitles([]);
                setLeaf(null);
                setRows([]);
              }}
              disabled={busy}
            >
              <option value="">همهٔ اداره‌ها</option>
              {(list?.units ?? []).map((unit) => (
                <option key={unit.id} value={unit.id}>
                  {unit.name}
                  {list?.writable.includes(unit.id) ? " — قابل ثبت" : ""}
                </option>
              ))}
            </select>
          </details>

          <div className="mt-5 space-y-2">
            <h3 className="text-sm font-bold text-ctext">گزارش‌های قابل انتخاب</h3>
            {templates.length === 0 ? (
              <EmptyState
                title="گزارشی برای ثبت در دسترس نیست"
                description="مسئول اداره باید ابتدا یک گزارش طراحی و منتشر کند، و برای شما دسترسی ثبت تخصیص داده شود."
              />
            ) : (
              templates.map((item) => (
                <ChoiceCard
                  key={item.id}
                  title={item.title}
                  hint={`${item.unitName} — نسخهٔ ${toFa(item.version)}${item.unitLabel ? ` (${item.unitLabel})` : ""}`}
                  onClick={() => confirmLeave(() => void chooseTemplate(item))}
                  icon={<FileSpreadsheet size={17} className="shrink-0 text-csoft" aria-hidden />}
                />
              ))
            )}
          </div>
        </section>
      )}

      {/* ─────────── گام ۲: انتخاب دسته ─────────── */}
      {currentStep === 1 && template && (
        <section className={uiCard}>
          <h2 className="text-sm font-extrabold text-ctext">انتخاب دسته</h2>
          <p className="mt-1 text-[12px] font-semibold leading-6 text-cmuted">
            فقط گزینه‌های همین مرحله را می‌بینید؛ با انتخاب هر مورد به مرحلهٔ بعد می‌روید.
          </p>

          {options.length === 0 ? (
            <div className="mt-3">
              <EmptyState
                title="گزینه‌ای نیست"
                description="این گزارش هنوز دسته‌بندی تعریف‌شده ندارد یا همهٔ دسته‌ها را طی کرده‌اید."
                action={
                  <button type="button" className={uiSecondary} onClick={() => void restart()}>
                    بازگشت به فهرست گزارش‌ها
                  </button>
                }
              />
            </div>
          ) : (
            <div className="mt-3 space-y-2">
              {options.length > 6 && (
                <label className="relative block">
                  <Search size={16} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-cmuted" aria-hidden />
                  <input className={`${uiField} pr-10`} value={optionSearch} onChange={(event) => setOptionSearch(event.target.value)} placeholder="جست‌وجو در دسته‌ها" aria-label="جست‌وجوی دسته" />
                </label>
              )}
              {(options.length <= 6
                ? options
                : options.filter((option) => option.title.toLocaleLowerCase().includes(optionSearch.trim().toLocaleLowerCase()))
              ).map((option) => (
                <ChoiceCard
                  key={option.id}
                  title={option.title}
                  hint={option.isLeaf ? "فرم ثبت اطلاعات" : "ادامهٔ انتخاب دسته"}
                  onClick={() => confirmLeave(() => void openNode(option.id, option.title))}
                />
              ))}
              {options.length > 6 && options.filter((option) => option.title.toLocaleLowerCase().includes(optionSearch.trim().toLocaleLowerCase())).length === 0 && (
                <p className="rounded-xl border border-cborder p-3 text-sm text-cmuted">دسته‌ای با این عنوان پیدا نشد.</p>
              )}
            </div>
          )}

          <div className="mt-3">
            <BackButton
              onClick={() => {
                if (pathIds.length > 0) navigatePath(pathIds.length - 1);
                else confirmLeave(restart);
              }}
              label={pathIds.length > 0 ? "بازگشت به دستهٔ قبلی" : "بازگشت به انتخاب گزارش"}
            />
          </div>
        </section>
      )}
      {/* ─────────── گام ۳: ثبت اطلاعات ─────────── */}
      {currentStep === 2 && leaf && template && (
        <>
          <section className={uiCard}>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <h2 className="text-sm font-extrabold text-ctext">{leaf.node.title}</h2>
                <p className="mt-1 text-[12px] font-semibold leading-6 text-cmuted">
                  برای چند مورد، فرم دستی را پر کنید. برای ورود گروهی، از فایل اکسل استفاده کنید.
                </p>
                <div className="mt-2 flex items-center gap-2">
                  <CountUp value={leaf.fields.filter((f) => f.kind === "number").length} duration={300} className="num text-ca1"/>
                  <span className="text-[11px] text-cmuted">{leaf.fields.length} فیلد</span>
                </div>
              </div>
              {!leaf.writable && (
                <span className="shrink-0 rounded-xl bg-ccard2 px-2.5 py-1.5 text-[11px] font-bold text-csoft">
                  فقط مشاهده
                </span>
              )}
            </div>

            {/* دو روش ورود — از یک تعریف مشترک فیلدها */}
            <div className="mt-3 flex flex-wrap gap-2" role="tablist" aria-label="روش ورود اطلاعات">
              <button
                type="button"
                role="tab"
                aria-selected={tab === "manual"}
                onClick={() => setTab("manual")}
                className={
                  "inline-flex min-h-11 items-center gap-2 rounded-xl border px-3.5 text-[13px] font-bold " +
                  (tab === "manual" ? "border-cprimary bg-cprimary-soft text-cprimary" : "border-cborder bg-ccard text-csoft")
                }
              >
                ورود دستی
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={tab === "excel"}
                onClick={() => setTab("excel")}
                className={
                  "inline-flex min-h-11 items-center gap-2 rounded-xl border px-3.5 text-[13px] font-bold " +
                  (tab === "excel" ? "border-cprimary bg-cprimary-soft text-cprimary" : "border-cborder bg-ccard text-csoft")
                }
              >
                <FileSpreadsheet size={15} aria-hidden /> ورود از اکسل
              </button>
            </div>
          </section>

          {tab === "manual" && (
            <section className={uiCard}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-[13px] font-extrabold text-ctext">اطلاعات ردیف‌ها</h3>
                  <p className="mt-1 text-xs font-semibold text-cmuted">هر مورد را در یک ردیف بنویسید. تکمیل فیلدهای ستاره‌دار الزامی است.</p>
                </div>
                {leaf.writable && (
                  <button type="button" className={uiQuiet} onClick={addRow}>
                    <Plus size={15} aria-hidden /> افزودن ردیف
                  </button>
                )}
              </div>

              <div className="mt-3 space-y-3">
                {rows.map((row, rowIndex) => (
                  <div key={row.key} className="rounded-2xl border border-cborder bg-ccard2 p-4">
                    <div className="flex items-center justify-between gap-2">
                      <span className="num text-[11px] font-bold text-csoft">ردیف {toFa(rowIndex + 1)}</span>
                      {rows.length > 1 && leaf.writable && (
                        <button
                          type="button"
                          className={uiQuiet}
                          onClick={() => removeRow(row.key)}
                          aria-label={`حذف ردیف ${toFa(rowIndex + 1)}`}
                        >
                          <Trash2 size={14} aria-hidden />
                        </button>
                      )}
                    </div>

                    <div className="mt-3 grid gap-3 sm:grid-cols-2">
                      {leaf.fields.map((field) => {
                        const issue = rowIssues(row)[field.key];
                        const id = `field-${row.key}-${field.key}`;
                        return (
                          <div key={field.key}>
                            <label className={uiLabel} htmlFor={id}>
                              {field.label}
                              {field.required && <span className="text-cdanger"> *</span>}
                            </label>
                            <input
                              id={id}
                              type={field.kind === "number" ? "number" : "text"}
                              inputMode={field.kind === "number" ? "numeric" : undefined}
                              dir={field.kind === "number" ? "ltr" : undefined}
                              className={uiField + (issue ? " border-cdanger" : "")}
                              value={String(row.values[field.key] ?? "")}
                              onChange={(event) => setValue(row.key, field.key, event.target.value)}
                              disabled={!leaf.writable}
                              aria-invalid={Boolean(issue)}
                              aria-describedby={issue ? `${id}-err` : undefined}
                            />
                            {field.hint && !issue && (
                              <p className="mt-1 text-[11px] font-semibold text-cmuted">{field.hint}</p>
                            )}
                            {issue && (
                              <p id={`${id}-err`} className="mt-1 text-[11px] font-semibold text-cdanger">
                                {issue}
                              </p>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>

              {leaf.writable && hasIssues && (
                <p role="status" className="mt-4 rounded-xl bg-ccard2 p-3 text-xs font-bold text-csoft">برای فعال شدن «ثبت آمار»، فیلدهایی را که پیام خطا دارند کامل یا اصلاح کنید.</p>
              )}
              {leaf.writable && (
                <div className="mt-3 flex flex-wrap gap-2">
                  <button type="button" className={uiPrimary} onClick={() => void save()} disabled={busy || hasIssues}>
                    {busy ? (
                      <RefreshCw size={16} className="animate-spin" aria-hidden />
                    ) : (
                      <Check size={16} aria-hidden />
                    )}
                    ثبت آمار
                  </button>
                  <button
                    type="button"
                    className={uiSecondary}
                    onClick={() => {
                      setRows([emptyRow(leaf.fields)]);
                      setNotice("");
                    }}
                    disabled={busy}
                  >
                    پاک کردن فرم
                  </button>
                </div>
              )}
            </section>
          )}
          {tab === "excel" && leaf.writable && (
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
          )}

          <div className="flex flex-wrap items-center gap-2">
            <BackButton onClick={() => void restart()} label="انتخاب گزارش دیگر" />
          </div>
        </>
      )}
    </div>
  );
}
