// فهرست و جزئیات تکالیف — از assignments.ts جدا شده (تقسیم مرحلهٔ دوم)

// ---------------- تکالیف ----------------
import { apiGet } from "../api";
import type { Assignment, AssignmentEvent } from "../types";

/** فیلترهای فهرست تکالیف — همان قرارداد GET /api/assignments */
export interface AssignmentListFilter {
  status?: string;
  mainDgId?: string;
  docType?: string;
  importance?: string;
  q?: string;
  /** بازهٔ مهلت به‌صورت dateKey شمسی */
  from?: string;
  to?: string;
  /** واحد سازمانی = عنوان سازمانی مسئول اصلی */
  unit?: string;
  sort?: "deadline" | "created" | "priority" | "title" | "status" | "progress";
  sortDir?: "asc" | "desc";
  overdue?: boolean;
  dueSoon?: boolean;
  includeArchived?: boolean;
}

/** شمارنده‌های کلی کارتابل — سرور با همان فرمول دقیقه‌ای تأخیر/نزدیک موعد می‌سازد */
export interface AssignmentListFacets {
  total: number;
  byStatus: { active: number; awaiting_ext: number; awaiting_closure: number; archived: number };
  byImportance: { normal: number; urgent: number; critical: number };
  overdue: number;
  dueSoon: number;
}

/** متادیتای صفحه‌بندی سمت سرور GET /api/assignments */
export interface AssignmentListMeta {
  page: number;
  pageSize: number;
  total: number;
  hasMore: boolean;
  facets?: AssignmentListFacets;
}

export interface AssignmentListPage {
  items: Assignment[];
  meta: AssignmentListMeta;
}

/** یک صفحه از فهرست تکالیف — فیلتر/مرتب‌سازی روی کل مجموعهٔ مجاز در سرور اجرا شده است */
export async function fetchAssignmentsPage(
  filter?: AssignmentListFilter,
  page = 1,
  opts?: { pageSize?: number; includeFacets?: boolean },
): Promise<AssignmentListPage> {
  const query: Record<string, string> = { page: String(page) };
  if (opts?.pageSize) query.pageSize = String(opts.pageSize);
  if (opts?.includeFacets) query.includeFacets = "true";
  if (filter) {
    for (const [k, v] of Object.entries(filter)) {
      if (v === undefined || v === null || v === "") continue;
      query[k] = typeof v === "boolean" ? (v ? "true" : "false") : String(v);
    }
  }
  const data = await apiGet<{
    assignments: Assignment[];
    page: number;
    pageSize: number;
    total: number;
    hasMore: boolean;
    facets?: AssignmentListFacets;
  }>("/api/assignments", { query });
  return {
    items: data.assignments,
    meta: {
      page: data.page,
      pageSize: data.pageSize,
      total: data.total,
      hasMore: data.hasMore,
      facets: data.facets,
    },
  };
}

/**
 * کل مجموعهٔ مجاز را صفحه‌به‌صفحه می‌چیند (هیچ موردی بی‌صدا پنهان نمی‌ماند).
 * صفحات با هم‌زمانی محدود واکشی و به ترتیب صفحه مونتاژ می‌شوند — برای مصرف‌کننده‌هایی
 * (کارتابل/تحلیل‌ها) که به مجموعهٔ کامل نیاز دارند؛ اکنون در چانک‌های bounded
 * به‌جای یک پاسخ بی‌کران.
 */
export async function fetchAllAssignmentsPaged(
  filter?: AssignmentListFilter,
  pageSize = 200,
): Promise<Assignment[]> {
  const first = await fetchAssignmentsPage(filter, 1, { pageSize });
  if (!first.meta.hasMore) return first.items;
  const pageCount = Math.ceil(first.meta.total / first.meta.pageSize);
  const pages: Assignment[][] = new Array(pageCount);
  pages[0] = first.items;
  const CONCURRENCY = 4;
  let cursor = 2;
  const workers = Array.from({ length: Math.min(CONCURRENCY, pageCount - 1) }, async () => {
    while (true) {
      const p = cursor++;
      if (p > pageCount) return;
      const r = await fetchAssignmentsPage(filter, p, { pageSize });
      pages[p - 1] = r.items;
    }
  });
  await Promise.all(workers);
  return pages.flat();
}

/** سازگاری با فراخوانی‌های قبلی (کارتابل) — کل مجموعه در چانک‌های صفحه‌بندی‌شده */
export async function fetchAssignments(filter?: AssignmentListFilter): Promise<Assignment[]> {
  return fetchAllAssignmentsPaged(filter);
}

/** نتیجهٔ GET /api/assignments/:id — تکلیف + تاریخچهٔ رویدادها (audit trail) */
export interface AssignmentDetailResult {
  assignment: Assignment;
  events: AssignmentEvent[];
}

/**
 * جزئیات تکلیف همراه تاریخچهٔ رویدادها.
 * سرور رویدادهای مجاز هر نقش را خودش فیلتر می‌کند (غیردبیرخانه‌ای‌ها زیرمجموعه می‌بینند)؛
 * اگر پاسخ فیلد events را نداشت (رفتار قدیمی)، به‌جای خطا آرایهٔ خالی برمی‌گردد.
 */
export async function fetchAssignmentDetail(id: string): Promise<AssignmentDetailResult> {
  const data = await apiGet<{ assignment: Assignment; events?: AssignmentEvent[] }>(
    `/api/assignments/${encodeURIComponent(id)}`,
  );
  return { assignment: data.assignment, events: Array.isArray(data.events) ? data.events : [] };
}
