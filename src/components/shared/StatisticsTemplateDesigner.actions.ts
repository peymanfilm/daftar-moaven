"use client";

// هوک‌های عملیات طراح قالب گزارش — جدا شده از StatisticsTemplateDesigner.tsx
// (فقط انتقال کد؛ بدنه‌های توابع عیناً منتقل شده‌اند):
//   useTemplateNodeActions — ویرایش گره‌های درخت (افزودن/حذف/جابه‌جایی/فیلدها)
//   useTemplateCrud        — بارگذاری/ساخت/ذخیره/انتشار قالب (فراخوانی API)

import { useCallback } from "react";
import type { Dispatch, SetStateAction } from "react";
import { apiRequest, errorMessage } from "@/lib/api";
import { toFa } from "@/lib/format";
import { validateTemplate, type TemplateNode } from "@/lib/statistics-template";
import { nextFieldKey, newNodeId, type DraftField, type DraftNode, type ListResponse, type TemplateDto } from "./statistics/designer/meta";
import { findDuplicateTitleMessage } from "./statistics/designer/validation";

/** عملیات ویرایش گره‌های درخت — کد منتقل‌شده از بدنهٔ StatisticsTemplateDesigner */
export function useTemplateNodeActions(args: {
  nodes: DraftNode[];
  setNodes: Dispatch<SetStateAction<DraftNode[]>>;
  selectedId: string | null;
  setSelectedId: Dispatch<SetStateAction<string | null>>;
  setDirty: Dispatch<SetStateAction<boolean>>;
  setNotice: Dispatch<SetStateAction<string>>;
}) {
  const { nodes, setNodes, selectedId, setSelectedId, setDirty, setNotice } = args;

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

  return { mutate, addRoot, addChild, removeNode, move, renameNode, updateField, addField, removeField, duplicateIssues };
}

/** بارگذاری/ساخت/ذخیره/انتشار قالب — کد منتقل‌شده از بدنهٔ StatisticsTemplateDesigner */
export function useTemplateCrud(args: {
  setList: Dispatch<SetStateAction<ListResponse | null>>;
  setBusy: Dispatch<SetStateAction<boolean>>;
  setError: Dispatch<SetStateAction<string>>;
  setNotice: Dispatch<SetStateAction<string>>;
  setDirty: Dispatch<SetStateAction<boolean>>;
  setTemplate: Dispatch<SetStateAction<TemplateDto | null>>;
  setNodes: Dispatch<SetStateAction<DraftNode[]>>;
  setSelectedId: Dispatch<SetStateAction<string | null>>;
  setCreating: Dispatch<SetStateAction<boolean>>;
  setNewTitle: Dispatch<SetStateAction<string>>;
  setNewUnitLabel: Dispatch<SetStateAction<string>>;
  setNewDescription: Dispatch<SetStateAction<string>>;
  unitId: string;
  newTitle: string;
  newUnitLabel: string;
  newDescription: string;
  nodes: DraftNode[];
  template: TemplateDto | null;
  duplicateIssues: () => string;
}) {
  const {
    setList, setBusy, setError, setNotice, setDirty, setTemplate, setNodes, setSelectedId,
    setCreating, setNewTitle, setNewUnitLabel, setNewDescription,
    unitId, newTitle, newUnitLabel, newDescription, nodes, template, duplicateIssues,
  } = args;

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

  return { load, openTemplate, createTemplate, saveDraft, publish };
}
