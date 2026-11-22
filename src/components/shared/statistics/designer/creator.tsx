"use client";

// پنل «انتخاب اداره + ساخت گزارش» — از StatisticsTemplateDesigner جدا شده (طرح تقسیم).
// فقط نمایش است؛ وضعیت و کنش‌ها از مؤلفهٔ اصلی با همان نام‌های محلی قبلی می‌آیند.

import type { Dispatch, SetStateAction } from "react";
import { FileStack, Plus } from "lucide-react";
import { toFa } from "@/lib/format";
import {
  uiCard,
  uiField,
  uiLabel,
  uiPrimary,
  uiSecondary } from "@/components/shared/statistics-ui";
import type { DraftNode, ListResponse, TemplateDto } from "./meta";

type CreateTemplatePanelProps = {
  unitId: string;
  setUnitId: Dispatch<SetStateAction<string>>;
  busy: boolean;
  list: ListResponse | null;
  creating: boolean;
  setCreating: Dispatch<SetStateAction<boolean>>;
  newTitle: string;
  setNewTitle: Dispatch<SetStateAction<string>>;
  newUnitLabel: string;
  setNewUnitLabel: Dispatch<SetStateAction<string>>;
  newDescription: string;
  setNewDescription: Dispatch<SetStateAction<string>>;
  createTemplate: () => Promise<void>;
  templates: TemplateDto[];
  openTemplate: (item: TemplateDto) => void;
  template: TemplateDto | null;
  setTemplate: Dispatch<SetStateAction<TemplateDto | null>>;
  setNodes: Dispatch<SetStateAction<DraftNode[]>>;
  setSelectedId: Dispatch<SetStateAction<string | null>>;
  load: (selectedUnit?: string) => Promise<void>;
};

export function CreateTemplatePanel({
  unitId, setUnitId, busy, list, creating, setCreating, newTitle, setNewTitle,
  newUnitLabel, setNewUnitLabel, newDescription, setNewDescription,
  createTemplate, templates, openTemplate, template, setTemplate, setNodes,
  setSelectedId, load,
}: CreateTemplatePanelProps) {
  return (
    <section className={uiCard}>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0 flex-1">
          <label className={uiLabel} htmlFor="designer-unit">
            ادارهٔ کل
          </label>
          <select
            id="designer-unit"
            className={uiField}
            value={unitId}
            onChange={(event) => {
              setUnitId(event.target.value);
              setTemplate(null);
              setNodes([]);
              setSelectedId(null);
              void load(event.target.value);
            }}
            disabled={busy}
          >
            <option value="">همهٔ اداره‌ها</option>
            {(list?.units ?? []).map((unit) => (
              <option key={unit.id} value={unit.id}>
                {unit.name}
                {list?.writable.includes(unit.id) ? " — قابل طراحی" : ""}
              </option>
            ))}
          </select>
        </div>
        <button type="button" className={uiSecondary} onClick={() => setCreating((v) => !v)} disabled={!unitId}>
          <Plus size={16} aria-hidden /> گزارش جدید
        </button>
      </div>

      {creating && (
        <div className="mt-3 space-y-2 border-t border-cborder pt-3">
          <div>
            <label className={uiLabel} htmlFor="new-title">
              عنوان گزارش
            </label>
            <input
              id="new-title"
              className={uiField}
              placeholder="مثلاً پژوهشگران"
              value={newTitle}
              onChange={(event) => setNewTitle(event.target.value)}
            />
          </div>
          <div>
            <label className={uiLabel} htmlFor="new-unit-label">
              واحد شمارش (اختیاری)
            </label>
            <input
              id="new-unit-label"
              className={uiField}
              placeholder="مثلاً نفر"
              value={newUnitLabel}
              onChange={(event) => setNewUnitLabel(event.target.value)}
            />
          </div>
          <div>
            <label className={uiLabel} htmlFor="new-desc">
              شرح برای کاربر ثبت (اختیاری)
            </label>
            <input
              id="new-desc"
              className={uiField}
              placeholder="این گزارش چه چیزی را می‌شمارد؟"
              value={newDescription}
              onChange={(event) => setNewDescription(event.target.value)}
            />
          </div>
          <div className="flex gap-2">
            <button type="button" className={uiPrimary} onClick={() => void createTemplate()} disabled={busy}>
              ساخت گزارش
            </button>
            <button type="button" className={uiSecondary} onClick={() => setCreating(false)}>
              انصراف
            </button>
          </div>
        </div>
      )}

      {templates.length > 0 && (
        <div className="mt-3 space-y-2 border-t border-cborder pt-3">
          <p className="text-xs font-bold text-csoft">گزارش‌های این اداره</p>
          {templates.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => openTemplate(item)}
              aria-pressed={template?.id === item.id}
              className={
                "flex w-full items-center justify-between gap-2 rounded-xl border px-3 py-2.5 text-start " +
                (template?.id === item.id ? "border-cprimary bg-cprimary-soft" : "border-cborder bg-ccard")
              }
            >
              <span className="min-w-0">
                <span className="block truncate text-sm font-bold text-ctext">{item.title}</span>
                <span className="mt-0.5 block text-[11px] font-semibold text-muted">
                  {item.version > 0 ? `نسخهٔ ${toFa(item.version)} منتشر شده` : "پیش‌نویس — منتشر نشده"}
                </span>
              </span>
              <FileStack size={16} className="shrink-0 text-csoft" aria-hidden />
            </button>
          ))}
        </div>
      )}
    </section>
  );
}
