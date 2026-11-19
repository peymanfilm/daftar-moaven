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
import {
  BookOpenCheck,
  ChevronDown,
  ChevronLeft,
  ChevronUp,
  CornerDownLeft,
  Eye,
  FileStack,
  FolderPlus,
  Plus,
  RefreshCw,
  Save,
  Send,
  Trash2,
  TriangleAlert,
} from "lucide-react";
import { apiRequest, errorMessage } from "@/lib/api";
import { toFa } from "@/lib/format";
import {
  directChildren,
  hasDuplicateSibling,
  indexTemplate,
  pathLabel,
  validateTemplate,
  type TemplateField,
  type TemplateNode,
} from "@/lib/statistics-template";
import {
  BackButton,
  ContinueButton,
  EmptyState,
  InlineNotice,
  StepBar,
  uiCard,
  uiField,
  uiLabel,
  uiPrimary,
  uiQuiet,
  uiSecondary,
} from "@/components/shared/statistics-ui";

type DraftField = { key: string; label: string; kind: "number" | "text"; required: boolean; hint: string };
type DraftNode = { id: string; parentId: string | null; title: string; position: number; fields: DraftField[] };

type TemplateDto = {
  id: string;
  unitId: string;
  unitName: string;
  title: string;
  unitLabel: string;
  description: string;
  version: number;
  nodes: TemplateNode[];
};

type ListResponse = {
  units: { id: string; name: string }[];
  writable: string[];
  templates: TemplateDto[];
};

const newNodeId = () => `n-${Math.random().toString(36).slice(2, 10)}`;

/** کلید ماشینی پایدار و یکتا برای فیلد — از شمارهٔ ترتیبی، چون عنوان فارسی است */
const nextFieldKey = (fields: DraftField[]) => {
  let index = fields.length + 1;
  const used = new Set(fields.map((field) => field.key));
  while (used.has(`field_${index}`)) index += 1;
  return `field_${index}`;
};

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

  const duplicateIssues = (): string => {
    for (const node of nodes) {
      if (hasDuplicateSibling(nodes as TemplateNode[], node.parentId, node.title, node.id)) {
        return `عنوان «${node.title}» در همین سطح تکراری است`;
      }
    }
    return "";
  };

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
  const tree = useMemo(() => {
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
  }, [nodes]);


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

      {template && (
        <div className="grid gap-3 lg:grid-cols-[1.35fr_1fr]">
          {/* ── راست: درخت عنوان‌ها ── */}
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


          {/* ── چپ: تنظیمات عنوان انتخاب‌شده ── */}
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
        </div>
      )}


      {/* ذخیره و انتشار */}
      {template && writable && (
        <section className={uiCard}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-[11px] font-semibold leading-5 text-muted">
              {dirty ? "تغییرات ذخیره نشده است." : "همهٔ تغییرات ذخیره شده است."}
              {publishReady && dirty && " انتشار نسخهٔ جدید، گزارش‌های قبلی را دست‌نخورده نگه می‌دارد."}
            </p>
            <div className="flex flex-wrap gap-2">
              <button type="button" className={uiSecondary} onClick={() => void saveDraft()} disabled={busy || !dirty}>
                {busy ? <RefreshCw size={15} className="animate-spin" aria-hidden /> : <Save size={15} aria-hidden />}
                ذخیرهٔ پیش‌نویس
              </button>
              <button type="button" className={uiPrimary} onClick={() => void publish()} disabled={busy || nodes.length === 0}>
                <Send size={15} aria-hidden />
                {template.version > 0 ? "انتشار نسخهٔ جدید" : "انتشار برای کاربران"}
              </button>
            </div>
          </div>
        </section>
      )}

      {previewOpen && template && (
        <section className={`${uiCard} border-cprimary/40`} aria-label="پیش‌نمایش فرم ثبت">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-cborder pb-3">
            <div>
              <p className="text-xs font-bold text-cprimary">پیش‌نمایش از دید کاربر</p>
              <h2 className="mt-0.5 text-base font-extrabold text-ctext">{template.title}</h2>
            </div>
            <button type="button" className={uiSecondary} onClick={() => setPreviewOpen(false)}>بستن پیش‌نمایش</button>
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-1.5 text-xs">
            <span className="font-bold text-cmuted">مسیر:</span>
            {previewPath.map((id, index) => {
              const node = nodes.find((item) => item.id === id);
              return node ? (
                <button key={id} type="button" className="min-h-9 rounded-lg border border-cborder px-2.5 font-bold text-ctext" onClick={() => setPreviewPath(previewPath.slice(0, index + 1))}>
                  {node.title}
                </button>
              ) : null;
            })}
          </div>
          {!previewSelected || !previewIsLeaf ? (
            <div className="mt-4 space-y-3">
              <h3 className="text-sm font-bold text-ctext">{previewSelected ? `زیرعنوان‌های «${previewSelected.title}»` : "چه گزارشی را می‌خواهید ثبت کنید؟"}</h3>
              {previewOptions.length === 0 ? (
                <p className="rounded-xl border border-cborder bg-ccard2 p-4 text-sm text-cmuted">برای پیش‌نمایش، ابتدا عنوان‌های گزارش را کامل کنید.</p>
              ) : (
                <div className="grid gap-2 sm:grid-cols-2">
                  {previewOptions.map((option) => (
                    <button key={option.id} type="button" className="flex min-h-12 items-center justify-between rounded-xl border border-cborder px-4 text-right text-sm font-bold text-ctext hover:bg-ccard2" onClick={() => setPreviewPath((current) => [...current, option.id])}>
                      {option.title}<ChevronLeft size={16} aria-hidden />
                    </button>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <div className="mt-4 max-w-xl space-y-3">
              <div>
                <h3 className="text-base font-extrabold text-ctext">ثبت اطلاعات برای «{previewSelected.title}»</h3>
                <p className="mt-1 text-xs text-cmuted">{template.title} / {previewPath.map((id) => nodes.find((node) => node.id === id)?.title).filter(Boolean).join(" / ")}</p>
              </div>
              {previewSelected.fields.length === 0 ? (
                <p className="rounded-xl border border-cwarn/30 bg-cwarn/10 p-3 text-sm text-cwarn">برای این عنوان هنوز فیلدی تعریف نشده است.</p>
              ) : previewSelected.fields.map((field) => (
                <label key={field.key} className="block">
                  <span className={uiLabel}>{field.label}{field.required ? " *" : ""}</span>
                  <input className={uiField} type={field.kind === "number" ? "number" : "text"} placeholder={field.hint || field.label} />
                </label>
              ))}
              <button type="button" disabled className={uiPrimary}>ثبت آمار (پیش‌نمایش)</button>
            </div>
          )}
          {previewPath.length > 0 && !previewIsLeaf && (
            <button type="button" className={`${uiSecondary} mt-3`} onClick={() => setPreviewPath((current) => current.slice(0, -1))}>بازگشت به زیرعنوان‌های قبلی</button>
          )}
        </section>
      )}

      {error && <InlineNotice tone="error">{error}</InlineNotice>}
      {notice && <InlineNotice tone="success">{notice}</InlineNotice>}
    </div>
  );
}
