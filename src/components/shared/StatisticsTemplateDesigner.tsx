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

import { useCallback, useEffect, useMemo, useState } from "react";
import { RefreshCw } from "lucide-react";
import { apiRequest, errorMessage } from "@/lib/api";
import { toFa } from "@/lib/format";
import { directChildren, validateTemplate, type TemplateNode } from "@/lib/statistics-template";
import { InlineNotice, uiSecondary } from "@/components/shared/statistics-ui";

import { nextFieldKey, newNodeId, type DraftField, type DraftNode, type ListResponse, type TemplateDto } from "./statistics/designer/meta";
import { CreateTemplatePanel } from "./statistics/designer/creator";
import { buildTreeRows, TreePanel } from "./statistics/designer/tree-panel";
import { FieldEditorPanel } from "./statistics/designer/field-editor";
import { SavePublishBar, PreviewPanel } from "./statistics/designer/save-preview";
import { findDuplicateTitleMessage } from "./statistics/designer/validation";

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

  const load = useCallback(async (selectedUnit = "") => {
    setBusy(true);
    try {
      const data = await apiRequest<ListResponse>("/api/statistics/templates", "GET", {
        query: { unitId: selectedUnit || undefined },
      });
      setList(data);
      setError("");
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const openTemplate = useCallback((item: TemplateDto) => {
    setTemplate(item);
    setNodes(
      item.nodes.map((node) => ({
        id: node.id,
        parentId: node.parentId,
        title: node.title,
        position: node.position,
        fields: node.fields.map((field) => ({
          key: field.key,
          label: field.label,
          kind: field.kind,
          required: field.required,
          hint: field.hint,
        })),
      })),
    );
    setSelectedId(null);
    setDirty(false);
    setNotice("");
    setError("");
  }, []);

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

  const mutate = (updater: (current: DraftNode[]) => DraftNode[]) => {
    setNodes((current) => updater(current));
    setDirty(true);
    setNotice("");
  };

  const addRoot = () => {
    const id = newNodeId();
    mutate((current) => [
      ...current,
      { id, parentId: null, title: "عنوان جدید", position: current.filter((node) => !node.parentId).length, fields: [] },
    ]);
    setSelectedId(id);
  };

  const addChild = (parentId: string) => {
    const id = newNodeId();
    mutate((current) => [
      ...current,
      {
        id,
        parentId,
        title: "زیرعنوان جدید",
        position: current.filter((node) => node.parentId === parentId).length,
        fields: [],
      },
    ].map((node) => node.id === parentId ? { ...node, fields: [] } : node));
    setSelectedId(id);
  };

  const removeNode = (nodeId: string) => {
    const collect = (id: string, source: DraftNode[], acc: string[]): string[] => {
      acc.push(id);
      for (const child of source.filter((node) => node.parentId === id)) collect(child.id, source, acc);
      return acc;
    };
    const doomed = new Set(collect(nodeId, nodes, []));
    mutate((current) => current.filter((node) => !doomed.has(node.id)));
    if (selectedId && doomed.has(selectedId)) setSelectedId(null);
  };

  const move = (nodeId: string, direction: -1 | 1) => {
    mutate((current) => {
      const node = current.find((item) => item.id === nodeId);
      if (!node) return current;
      const siblings = current
        .filter((item) => item.parentId === node.parentId)
        .sort((a, b) => a.position - b.position);
      const index = siblings.findIndex((item) => item.id === nodeId);
      const swap = siblings[index + direction];
      if (!swap) return current;
      return current.map((item) => {
        if (item.id === node.id) return { ...item, position: swap.position };
        if (item.id === swap.id) return { ...item, position: node.position };
        return item;
      });
    });
  };

  const renameNode = (nodeId: string, title: string) => {
    mutate((current) => current.map((node) => (node.id === nodeId ? { ...node, title } : node)));
  };

  const updateField = (nodeId: string, fieldKey: string, patch: Partial<DraftField>) => {
    mutate((current) =>
      current.map((node) =>
        node.id === nodeId
          ? { ...node, fields: node.fields.map((field) => (field.key === fieldKey ? { ...field, ...patch } : field)) }
          : node,
      ),
    );
  };

  const addField = (nodeId: string) => {
    mutate((current) =>
      current.map((node) =>
        node.id === nodeId
          ? {
              ...node,
              fields: [
                ...node.fields,
                { key: nextFieldKey(node.fields), label: "تعداد", kind: "number", required: true, hint: "" },
              ],
            }
          : node,
      ),
    );
  };

  const removeField = (nodeId: string, fieldKey: string) => {
    mutate((current) =>
      current.map((node) =>
        node.id === nodeId ? { ...node, fields: node.fields.filter((field) => field.key !== fieldKey) } : node,
      ),
    );
  };

  const duplicateIssues = (): string => findDuplicateTitleMessage(nodes);

  const createTemplate = async () => {
    if (!unitId) {
      setError("ابتدا ادارهٔ کل را انتخاب کنید");
      return;
    }
    if (!newTitle.trim()) {
      setError("عنوان گزارش را بنویسید");
      return;
    }
    setBusy(true);
    try {
      const data = await apiRequest<{ template: TemplateDto }>("/api/statistics/templates", "POST", {
        body: {
          action: "create",
          unitId,
          title: newTitle.trim(),
          unitLabel: newUnitLabel.trim(),
          description: newDescription.trim(),
        },
      });
      setCreating(false);
      setNewTitle("");
      setNewUnitLabel("");
      setNewDescription("");
      openTemplate(data.template);
      await load(unitId);
      setNotice("گزارش ساخته شد؛ اکنون ساختار عنوان‌ها را بسازید.");
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const saveDraft = async (quiet = false) => {
    if (!template) return false;
    const duplicate = duplicateIssues();
    if (duplicate) {
      setError(duplicate);
      return false;
    }
    setBusy(true);
    try {
      const data = await apiRequest<{ template: TemplateDto }>("/api/statistics/templates", "POST", {
        body: { action: "save", templateId: template.id, nodes },
      });
      setTemplate(data.template);
      setDirty(false);
      if (!quiet) setNotice("ساختار ذخیره شد.");
      setError("");
      return true;
    } catch (err) {
      setError(errorMessage(err));
      return false;
    } finally {
      setBusy(false);
    }
  };

  /**
   * انتشار نسخه.
   *
   * ساختار پیش از انتشار دوباره ذخیره می‌شود تا هرگز نسخه‌ای با ساختار قدیمی
   * منتشر نشود. اعتبارسنجی کامل در سرور تکرار می‌شود؛ اینجا فقط پیام
   * قابل‌فهم می‌سازیم تا کاربر بداند چه چیزی را باید کامل کند.
   */
  const publish = async () => {
    if (!template) return;
    const structural = validateTemplate(nodes as TemplateNode[]);
    if (structural.length) {
      setError(structural.map((issue) => issue.message).join(" • "));
      return;
    }
    if (!(await saveDraft(true))) return;
    setBusy(true);
    try {
      const data = await apiRequest<{ template: TemplateDto; version: number }>(
        "/api/statistics/templates",
        "POST",
        { body: { action: "publish", templateId: template.id } },
      );
      setTemplate(data.template);
      await load(unitId);
      setNotice(
        `نسخهٔ ${toFa(data.version)} منتشر شد؛ اکنون کاربران می‌توانند در آن داده ثبت کنند.`,
      );
      setError("");
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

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
