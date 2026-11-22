// تایپ‌ها و کمک‌تابع‌های ویزارد آمار — از StatisticsEntryWizard جدا شده (طرح تقسیم، ردیف ۱۰)
import { toJalali } from "@/lib/jalali";
import { toFaDigits } from "@/lib/digits";
import type { TemplateField } from "@/lib/statistics-template";
export type UnitOption = { id: string; name: string };
export type TemplateOption = {
  id: string;
  unitId: string;
  unitName: string;
  title: string;
  unitLabel: string;
  description: string;
  version: number;
};
export type ListResponse = { units: UnitOption[]; writable: string[]; templates: TemplateOption[] };
export type Option = { id: string; title: string; isLeaf: boolean; childrenCount: number };
export type OptionsResponse = {
  template: { id: string; title: string; unitLabel: string; unitId: string };
  writable: boolean;
  parent: { id: string; path: string[] } | null;
  options: Option[];
};
export type Row = { id: string; label: string; values: Record<string, string | number | null>; authorName: string; createdAt: string };
export type LeafResponse = {
  template: { id: string; title: string; unitLabel: string; unitId: string; version: number };
  writable: boolean;
  node: { id: string; title: string };
  path: string[];
  fields: TemplateField[];
  period: string | null;
  rows: Row[];
};
export type DraftRow = { key: string; label: string; values: Record<string, string> };
export type SaveResponse = { count: number; path: string[]; pathLabel: string; period: string; version: number };

export const STEPS = ["گزارش و دوره", "انتخاب دسته", "ثبت اطلاعات"];
export const newRowKey = () => `r-${Math.random().toString(36).slice(2, 10)}`;

export function currentPeriod(): string {
  const now = new Date();
  return `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, "0")}`;
}

const J_MONTHS = ["فروردین", "اردیبهشت", "خرداد", "تیر", "مرداد", "شهریور", "مهر", "آبان", "آذر", "دی", "بهمن", "اسفند"];

export function periodLabel(period: string): string {
  const [year, month] = period.split("-").map(Number);
  if (!year || !month) return period;
  const jalali = toJalali(new Date(Date.UTC(year, month - 1, 15)));
  return `${J_MONTHS[jalali.jm - 1] ?? month} ${toFaDigits(String(jalali.jy))}`;
}

export function periodOptions(): { value: string; label: string }[] {
  const now = new Date();
  const options: { value: string; label: string }[] = [];
  for (let back = 0; back < 12; back += 1) {
    const date = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - back, 1));
    const value = `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
    options.push({ value, label: periodLabel(value) });
  }
  return options;
}

export function emptyRow(fields: TemplateField[]): DraftRow {
  return { key: newRowKey(), label: "", values: Object.fromEntries(fields.map((field) => [field.key, ""])) };
}
