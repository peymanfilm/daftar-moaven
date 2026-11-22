"use client";

// گام ۱ ویزارد آمار — انتخاب دورهٔ گزارش، فیلتر اداره و انتخاب گزارش
// (از StatisticsEntryWizard جدا شده — انتقال صرف JSX، بدون تغییر منطق)

import type { Dispatch, SetStateAction } from "react";
import { FileSpreadsheet } from "lucide-react";
import { ChoiceCard, EmptyState, uiCard, uiField, uiLabel } from "@/components/shared/statistics-ui";
import { toFa } from "@/lib/format";
import { periodOptions } from "./statistics/wizard/meta";
import type { DraftRow, LeafResponse, ListResponse, TemplateOption } from "./statistics/wizard/meta";

export function StatisticsEntryWizardStep1({
  period,
  setPeriod,
  busy,
  unitId,
  setUnitId,
  list,
  templates,
  leaf,
  pathIds,
  pathTitles,
  setTemplate,
  setPathIds,
  setPathTitles,
  setLeaf,
  setRows,
  confirmLeave,
  openLeaf,
  chooseTemplate,
}: {
  period: string;
  setPeriod: Dispatch<SetStateAction<string>>;
  busy: boolean;
  unitId: string;
  setUnitId: Dispatch<SetStateAction<string>>;
  list: ListResponse | null;
  templates: TemplateOption[];
  leaf: LeafResponse | null;
  pathIds: string[];
  pathTitles: string[];
  setTemplate: Dispatch<SetStateAction<TemplateOption | null>>;
  setPathIds: Dispatch<SetStateAction<string[]>>;
  setPathTitles: Dispatch<SetStateAction<string[]>>;
  setLeaf: Dispatch<SetStateAction<LeafResponse | null>>;
  setRows: Dispatch<SetStateAction<DraftRow[]>>;
  confirmLeave: (action: () => void) => void;
  openLeaf: (nodeId: string, path: string[], ids?: string[], selectedPeriod?: string) => Promise<void>;
  chooseTemplate: (item: TemplateOption) => Promise<void>;
}) {
  return (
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
  );
}
