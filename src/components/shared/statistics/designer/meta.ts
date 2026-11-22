// تایپ‌ها و کمک‌تابع‌های طراح قالب آمار — از StatisticsTemplateDesigner جدا شده (طرح تقسیم، ردیف ۱۶)
import type { TemplateNode } from "@/lib/statistics-template";
export type DraftField = { key: string; label: string; kind: "number" | "text"; required: boolean; hint: string };
export type DraftNode = { id: string; parentId: string | null; title: string; position: number; fields: DraftField[] };

export type TemplateDto = {
  id: string;
  unitId: string;
  unitName: string;
  title: string;
  unitLabel: string;
  description: string;
  version: number;
  nodes: TemplateNode[];
};

export type ListResponse = {
  units: { id: string; name: string }[];
  writable: string[];
  templates: TemplateDto[];
};

export const newNodeId = () => `n-${Math.random().toString(36).slice(2, 10)}`;

/** کلید ماشینی پایدار و یکتا برای فیلد — از شمارهٔ ترتیبی، چون عنوان فارسی است */
export const nextFieldKey = (fields: DraftField[]) => {
  let index = fields.length + 1;
  const used = new Set(fields.map((field) => field.key));
  while (used.has(`field_${index}`)) index += 1;
  return `field_${index}`;
};

