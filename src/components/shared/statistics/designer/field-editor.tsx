"use client";

// پنل «تنظیمات عنوان انتخاب‌شده» (ستون چپ) — از StatisticsTemplateDesigner جدا شده (طرح تقسیم).
// فقط نمایش است؛ وضعیت و کنش‌ها از مؤلفهٔ اصلی با همان نام‌های محلی قبلی می‌آیند.

import type { TemplateNode } from "@/lib/statistics-template";
import { CornerDownLeft, Plus, Trash2 } from "lucide-react";
import { toFa } from "@/lib/format";
import {
  uiCard,
  uiField,
  uiLabel,
  uiQuiet,
  uiSecondary } from "@/components/shared/statistics-ui";
import type { DraftField, DraftNode } from "./meta";

type FieldEditorPanelProps = {
  selected: DraftNode | null;
  renameNode: (nodeId: string, title: string) => void;
  isLeaf: boolean;
  selectedChildren: TemplateNode[];
  addChild: (parentId: string) => void;
  removeNode: (nodeId: string) => void;
  addField: (nodeId: string) => void;
  updateField: (nodeId: string, fieldKey: string, patch: Partial<DraftField>) => void;
  removeField: (nodeId: string, fieldKey: string) => void;
};

export function FieldEditorPanel({
  selected, renameNode, isLeaf, selectedChildren, addChild, removeNode,
  addField, updateField, removeField,
}: FieldEditorPanelProps) {
  return (
    <section className={`${uiCard} lg:order-2`}>
      {!selected ? (
        <p className="py-6 text-center text-xs font-semibold leading-6 text-muted">
          یک عنوان را از درخت انتخاب کنید تا نام، ترتیب و فیلدهای آن را ویرایش کنید.
        </p>
      ) : (
        <div className="space-y-3">
          <div>
            <label className={uiLabel} htmlFor="node-title">
              عنوان این گره
            </label>
            <input
              id="node-title"
              className={uiField}
              value={selected.title}
              onChange={(event) => renameNode(selected.id, event.target.value)}
            />
          </div>

          <div className="rounded-xl border border-cborder bg-ccard2 p-3">
            <p className="text-[11px] font-bold leading-5 text-csoft">
              {isLeaf
                ? "این عنوان زیرعنوان ندارد، پس نقطهٔ ورود داده است و برایش فیلد تعریف می‌کنید."
                : `این عنوان ${toFa(selectedChildren.length)} زیرعنوان دارد؛ فقط برای انتخاب مسیر است و فیلد نمی‌گیرد.`}
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <button type="button" className={uiSecondary} onClick={() => addChild(selected.id)}>
              <CornerDownLeft size={16} aria-hidden /> افزودن زیرعنوان به «{selected.title}»
            </button>
            <button type="button" className={uiQuiet} onClick={() => removeNode(selected.id)}>
              <Trash2 size={14} aria-hidden /> حذف
            </button>
          </div>


          {isLeaf && (
            <div className="space-y-2 border-t border-cborder pt-3">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-extrabold text-ctext">فیلدهای ورود داده</p>
                <button type="button" className={uiQuiet} onClick={() => addField(selected.id)}>
                  <Plus size={14} aria-hidden /> افزودن فیلد
                </button>
              </div>

              {selected.fields.length === 0 ? (
                <p className="rounded-xl border border-cborder bg-ccard2 p-3 text-[11px] font-semibold leading-5 text-muted">
                  بدون فیلد، این عنوان قابل ثبت نیست. دست‌کم یک فیلد اضافه کنید — مثلاً «تعداد» از نوع عدد.
                </p>
              ) : (
                <div className="space-y-2">
                  {selected.fields.map((field) => (
                    <div key={field.key} className="rounded-xl border border-cborder bg-ccard p-2.5">
                      <div className="flex gap-2">
                        <input
                          className={uiField}
                          aria-label="عنوان فیلد"
                          value={field.label}
                          onChange={(event) => updateField(selected.id, field.key, { label: event.target.value })}
                        />
                        <select
                          className={uiField + " max-w-28"}
                          aria-label="نوع فیلد"
                          value={field.kind}
                          onChange={(event) =>
                            updateField(selected.id, field.key, { kind: event.target.value as "number" | "text" })
                          }
                        >
                          <option value="number">عدد</option>
                          <option value="text">متن</option>
                        </select>
                        <button
                          type="button"
                          className={uiQuiet}
                          aria-label="حذف فیلد"
                          onClick={() => removeField(selected.id, field.key)}
                        >
                          <Trash2 size={14} aria-hidden />
                        </button>
                      </div>
                      <div className="mt-1.5 flex items-center justify-between gap-2">
                        <label className="flex items-center gap-1.5 text-[11px] font-semibold text-csoft">
                          <input
                            type="checkbox"
                            checked={field.required}
                            onChange={(event) =>
                              updateField(selected.id, field.key, { required: event.target.checked })
                            }
                          />
                          الزامی
                        </label>
                        <span className="num text-[10px] font-semibold text-muted">{field.key}</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
