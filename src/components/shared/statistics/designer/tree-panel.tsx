"use client";

// پنل «درخت عنوان‌ها» (ستون راست) — از StatisticsTemplateDesigner جدا شده (طرح تقسیم).
// ساخت ردیف‌های درخت تابع خالص است (buildTreeRows)؛ نمایش با همان نام‌های محلی
// قبلی از مؤلفهٔ اصلی می‌آید.

import type { Dispatch, SetStateAction } from "react";
import { ChevronDown, ChevronUp, CornerDownLeft, Eye, FolderPlus, Plus } from "lucide-react";
import { toFa } from "@/lib/format";
import {
  EmptyState,
  uiCard,
  uiPrimary,
  uiQuiet,
  uiSecondary } from "@/components/shared/statistics-ui";
import type { DraftNode, TemplateDto } from "./meta";

/** یک ردیف درخت نمایشی — گره + عمق + وضعیت برگ + جایگاه میان خواهرها */
export type TreeRow = { node: DraftNode; depth: number; isLeaf: boolean; siblings: number; index: number };

// ─── درخت برای نمایش (مرتب‌شده بر اساس ترتیب و والد) ─────────────────────
export function buildTreeRows(nodes: DraftNode[]): TreeRow[] {
  const childrenOf = new Map<string | null, DraftNode[]>();
  for (const node of nodes) {
    const key = node.parentId && nodes.some((item) => item.id === node.parentId) ? node.parentId : null;
    const bucket = childrenOf.get(key) ?? [];
    bucket.push(node);
    childrenOf.set(key, bucket);
  }
  for (const bucket of childrenOf.values()) bucket.sort((a, b) => a.position - b.position);

  const rows: { node: DraftNode; depth: number; isLeaf: boolean; siblings: number; index: number }[] = [];
  const walk = (parentId: string | null, depth: number) => {
    const bucket = childrenOf.get(parentId) ?? [];
    bucket.forEach((node, index) => {
      const children = childrenOf.get(node.id) ?? [];
      rows.push({ node, depth, isLeaf: children.length === 0, siblings: bucket.length, index });
      walk(node.id, depth + 1);
    });
  };
  walk(null, 0);
  return rows;
}

type TreePanelProps = {
  template: TemplateDto;
  tree: TreeRow[];
  addRoot: () => void;
  setPreviewPath: Dispatch<SetStateAction<string[]>>;
  setPreviewOpen: Dispatch<SetStateAction<boolean>>;
  onPreview?: (templateId: string) => void;
  dirty: boolean;
  selectedId: string | null;
  setSelectedId: Dispatch<SetStateAction<string | null>>;
  move: (nodeId: string, direction: -1 | 1) => void;
  addChild: (parentId: string) => void;
  nodes: DraftNode[];
};

export function TreePanel({
  template, tree, addRoot, setPreviewPath, setPreviewOpen, onPreview, dirty,
  selectedId, setSelectedId, move, addChild, nodes,
}: TreePanelProps) {
  return (
    <section className={`${uiCard} lg:order-1`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-extrabold text-ctext">{template.title}</h2>
          <p className="mt-0.5 text-[11px] font-semibold text-muted">
            {template.version > 0
              ? `نسخهٔ منتشرشده: ${toFa(template.version)}`
              : "پیش‌نویس — هنوز برای کاربران منتشر نشده"}
            {" • "}
            {toFa(tree.filter((row) => row.isLeaf).length)} نقطهٔ ورود داده
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" className={uiSecondary} onClick={addRoot}>
            <FolderPlus size={16} aria-hidden /> افزودن عنوان
          </button>
          <button type="button" className={uiQuiet} onClick={() => { setPreviewPath([]); setPreviewOpen(true); }}>
            <Eye size={15} aria-hidden /> پیش‌نمایش از دید کاربر
          </button>
          {onPreview && template.version > 0 && !dirty && (
            <button type="button" className={uiSecondary} onClick={() => onPreview(template.id)}>
              <Eye size={15} aria-hidden /> ورود به فرم منتشرشده
            </button>
          )}
        </div>
      </div>

      {tree.length === 0 ? (
        <div className="mt-3">
          <EmptyState
            title="هنوز عنوانی ندارید"
            description="با «افزودن عنوان» شروع کنید؛ سپس برای هر عنوان می‌توانید زیرعنوان بسازید یا فیلد ورود داده تعریف کنید."
            action={
              <button type="button" className={uiPrimary} onClick={addRoot}>
                <Plus size={16} aria-hidden /> افزودن اولین عنوان
              </button>
            }
          />
        </div>
      ) : (
        <ul className="mt-3 space-y-1.5">
          {tree.map((row) => (
            <li key={row.node.id} style={{ marginInlineStart: row.depth * 16 }}>
              <div
                className={
                  "flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3 py-2 " +
                  (selectedId === row.node.id ? "border-cprimary bg-cprimary-soft" : "border-cborder bg-ccard")
                }
              >
                <button
                  type="button"
                  onClick={() => setSelectedId(row.node.id)}
                  aria-current={selectedId === row.node.id ? "true" : undefined}
                  className="flex min-w-0 flex-1 items-center gap-2 text-start"
                >
                  <span className="min-w-0 flex-1 truncate text-sm font-bold text-ctext">{row.node.title}</span>
                  <span className="shrink-0 rounded-lg bg-ccard2 px-1.5 py-0.5 text-[10px] font-bold text-csoft">
                    {row.isLeaf
                      ? row.node.fields.length > 0
                        ? `${toFa(row.node.fields.length)} فیلد`
                        : "بدون فیلد"
                      : `${toFa(nodes.filter((n) => n.parentId === row.node.id).length)} زیرعنوان`}
                  </span>
                </button>
                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    className={uiQuiet}
                    aria-label="بالا"
                    disabled={row.index === 0}
                    onClick={() => move(row.node.id, -1)}
                  >
                    <ChevronUp size={14} aria-hidden />
                  </button>
                  <button
                    type="button"
                    className={uiQuiet}
                    aria-label="پایین"
                    disabled={row.index === row.siblings - 1}
                    onClick={() => move(row.node.id, 1)}
                  >
                    <ChevronDown size={14} aria-hidden />
                  </button>
                  <button
                    type="button"
                    className={uiQuiet}
                    aria-label={`افزودن زیرعنوان به «${row.node.title}»`}
                    onClick={() => addChild(row.node.id)}
                  >
                    <CornerDownLeft size={14} aria-hidden />
                  </button>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
