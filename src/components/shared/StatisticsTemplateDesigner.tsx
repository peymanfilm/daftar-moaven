"use client";

// ============================================================================
// محیط ۱ — طراحی قالب گزارش (مسئول اداره)
//
// کاربر این محیط مسئول اداره است و ساختار گزارش خودش را می‌سازد. طراحی
// عمدی صفحه: چیدمان دو ستونی در دسکتاپ —
//   • راست: درخت عنوان‌ها (RTL، ستون اصلی)
//   • چپ: تنظیمات عنوان انتخاب‌شده
// در موبایل تک‌ستونه: ابتدا درخت، سپس پنل تنظیمات عنوان انتخاب‌شده.
//
// چرا این چیدمان: کاربر باید همیشه ببیند کجای درخت است و هم بتواند بیدرنگ
// عنوان انتخاب‌شده را ویرایش کند. اگر تنظیمات در برگهٔ جداگانه باز شود،
// ارتباط «کدام عنوان» گم می‌شود.
//
// قاعدهٔ اصلی مدل: گره‌ای که فرزند ندارد نقطهٔ ورود داده است. متن دکمه
// همیشه با نام عنوان نوشته می‌شود — «افزودن زیرعنوان به «داخل ایران»» —
// نه «تعریف سطح ۳».
// ============================================================================

import { useEffect, useMemo, useState } from "react";
import { RefreshCw } from "lucide-react";
import { directChildren, type TemplateNode } from "@/lib/statistics-template";
import { InlineNotice, uiSecondary } from "@/components/shared/statistics-ui";

import { type DraftNode, type ListResponse, type TemplateDto } from "./statistics/designer/meta";
import { CreateTemplatePanel } from "./statistics/designer/creator";
import { buildTreeRows, TreePanel } from "./statistics/designer/tree-panel";
import { FieldEditorPanel } from "./statistics/designer/field-editor";
import { SavePublishBar, PreviewPanel } from "./statistics/designer/save-preview";
import { useTemplateCrud, useTemplateNodeActions } from "./StatisticsTemplateDesigner.actions";

export function StatisticsTemplateDesigner({ onPreview }: { onPreview?: (templateId: string) => void }) {
  const [list, setList] = useState<ListResponse | null>(null);
  const [unitId, setUnitId] = useState("");
  const [template, setTemplate] = useState<TemplateDto | null>(null);
  const [nodes, setNodes] = useState<DraftNode[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [dirty, setDirty] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewPath, setPreviewPath] = useState<string[]>([]);

  // ---- ساخت قالب جدید ----
  const [creating, setCreating] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newUnitLabel, setNewUnitLabel] = useState("");
  const [newDescription, setNewDescription] = useState("");

  const {
    addRoot, addChild, removeNode, move, renameNode, updateField, addField, removeField,
    duplicateIssues,
  } = useTemplateNodeActions({ nodes, setNodes, selectedId, setSelectedId, setDirty, setNotice });
  const { load, openTemplate, createTemplate, saveDraft, publish } = useTemplateCrud({
    setList, setBusy, setError, setNotice, setDirty, setTemplate, setNodes, setSelectedId,
    setCreating, setNewTitle, setNewUnitLabel, setNewDescription, unitId, newTitle,
    newUnitLabel, newDescription, nodes, template, duplicateIssues,
  });

  useEffect(() => {
    void load();
  }, [load]);

  const templates = useMemo(
    () => (list ? list.templates.filter((item) => !unitId || item.unitId === unitId) : []),
    [list, unitId],
  );

  const selected = nodes.find((node) => node.id === selectedId) ?? null;
  const selectedChildren = selected ? directChildren(nodes as TemplateNode[], selected.id) : [];
  const isLeaf = selected ? selectedChildren.length === 0 : false;
  const previewOptions = directChildren(nodes as TemplateNode[], previewPath.at(-1) ?? null);
  const previewSelected = nodes.find((node) => node.id === previewPath.at(-1)) ?? null;
  const previewIsLeaf = Boolean(previewSelected && !nodes.some((node) => node.parentId === previewSelected.id));
  const writable = list ? list.writable.includes(template?.unitId ?? "") : false;

  const publishReady = template !== null && template.version > 0;

  // ─── درخت برای نمایش (مرتب‌شده بر اساس ترتیب و والد) ─────────────────────
  const tree = useMemo(() => buildTreeRows(nodes), [nodes]);


  if (error && !list) {
    return (
      <div dir="rtl" className="space-y-3">
        <InlineNotice tone="error">{error}</InlineNotice>
        <button type="button" className={uiSecondary} onClick={() => void load()}>
          <RefreshCw size={16} aria-hidden /> تلاش مجدد
        </button>
      </div>
    );
  }

  return (
    <div dir="rtl" className="space-y-3">
      {/* انتخاب اداره + ساخت گزارش */}
      <CreateTemplatePanel
        unitId={unitId}
        setUnitId={setUnitId}
        busy={busy}
        list={list}
        creating={creating}
        setCreating={setCreating}
        newTitle={newTitle}
        setNewTitle={setNewTitle}
        newUnitLabel={newUnitLabel}
        setNewUnitLabel={setNewUnitLabel}
        newDescription={newDescription}
        setNewDescription={setNewDescription}
        createTemplate={createTemplate}
        templates={templates}
        openTemplate={openTemplate}
        template={template}
        setTemplate={setTemplate}
        setNodes={setNodes}
        setSelectedId={setSelectedId}
        load={load}
      />

      {template && (
        <div className="grid gap-3 lg:grid-cols-[1.35fr_1fr]">
          {/* ── راست: درخت عنوان‌ها ── */}
          <TreePanel
            template={template}
            tree={tree}
            addRoot={addRoot}
            setPreviewPath={setPreviewPath}
            setPreviewOpen={setPreviewOpen}
            onPreview={onPreview}
            dirty={dirty}
            selectedId={selectedId}
            setSelectedId={setSelectedId}
            move={move}
            addChild={addChild}
            nodes={nodes}
          />

          {/* ── چپ: تنظیمات عنوان انتخاب‌شده ── */}
          <FieldEditorPanel
            selected={selected}
            renameNode={renameNode}
            isLeaf={isLeaf}
            selectedChildren={selectedChildren}
            addChild={addChild}
            removeNode={removeNode}
            addField={addField}
            updateField={updateField}
            removeField={removeField}
          />
        </div>
      )}

      {/* ذخیره و انتشار */}
      {template && writable && (
        <SavePublishBar
          template={template}
          writable={writable}
          dirty={dirty}
          publishReady={publishReady}
          saveDraft={saveDraft}
          publish={publish}
          busy={busy}
          nodes={nodes}
        />
      )}

      {previewOpen && template && (
        <PreviewPanel
          template={template}
          previewPath={previewPath}
          setPreviewPath={setPreviewPath}
          nodes={nodes}
          previewSelected={previewSelected}
          previewIsLeaf={previewIsLeaf}
          previewOptions={previewOptions}
          setPreviewOpen={setPreviewOpen}
        />
      )}

      {error && <InlineNotice tone="error">{error}</InlineNotice>}
      {notice && <InlineNotice tone="success">{notice}</InlineNotice>}
    </div>
  );
}
