// انواع، ثابت‌های کلاس و کمک‌تابع‌های تاریخ داشبورد آمار — جدا شده از StatisticsDashboard.tsx (فقط انتقال کد)

import { dateToKey, fmtJDate } from "@/lib/jalali";

export type Category = { id: string; name: string; value: number | null; exhaustive: boolean; children: Category[] };
export type Dimension = { id: string; name: string; exhaustive: boolean; categories: Category[] };
export type Report = {
  id: string;
  revision: number;
  referenceDate: string;
  total: number;
  snapshot: Dimension[];
  description: string;
  source: string;
  createdAt: string;
  author?: { name: string };
  invalidation?: { reason: string; createdAt: string; actor: { name: string } } | null;
};
export type Topic = { id: string; unitId: string; title: string; unitLabel: string; revision: number; reports: Report[] };
export type Response = {
  units: { id: string; name: string }[];
  writable: string[];
  today: string;
  topics?: Topic[];
  nextTopicsCursor?: string | null;
  topic?: Topic;
  currentReport?: Report | null;
  nextCursor?: string | null;
};

export const field = "min-h-12 w-full rounded-xl border border-cborder bg-ccard px-3 text-sm text-ctext";
export const button = "min-h-12 rounded-xl border border-cborder px-4 text-sm font-bold text-ctext disabled:opacity-50";
export const card = "space-y-4 rounded-2xl border border-cborder bg-ccard p-4 sm:p-5";

const referenceDateLocal = (date: string) => {
  const [year, month, day] = date.slice(0, 10).split("-").map(Number);
  return new Date(year, month - 1, day, 12);
};
export const jalali = (date: string) => fmtJDate(dateToKey(referenceDateLocal(date)));
export const stamp = (value: string) => new Date(value).toLocaleString("fa-IR");
