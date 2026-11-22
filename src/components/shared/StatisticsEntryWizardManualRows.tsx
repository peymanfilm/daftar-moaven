"use client";

// گام ۳ ویزارد آمار — ورود دستی: ردیف‌ها، فیلدها و دکمه‌های ثبت/پاک‌کردن
// (از StatisticsEntryWizard جدا شده — انتقال صرف JSX، بدون تغییر منطق)

import type { Dispatch, SetStateAction } from "react";
import { Check, Plus, RefreshCw, Trash2 } from "lucide-react";
import { uiCard, uiField, uiLabel, uiPrimary, uiQuiet, uiSecondary } from "@/components/shared/statistics-ui";
import { toFa } from "@/lib/format";
import { emptyRow } from "./statistics/wizard/meta";
import type { DraftRow, LeafResponse } from "./statistics/wizard/meta";

export function StatisticsEntryWizardManualRows({
  leaf,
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
}: {
  leaf: LeafResponse;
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
}) {
  return (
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
  );
}
