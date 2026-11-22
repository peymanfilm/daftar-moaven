// تکالیف، پیوست/مستند و پیگیری — از endpoints.ts جدا شده (طرح تقسیم، ردیف ۱۵)
import { apiDelete, apiGet, apiPatch, apiPost } from "../api";
import type { Assignment, AssignmentEvent, ExtRequest, NewAssignmentInput } from "../types";
// ---------------- تکالیف ----------------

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
  sort?: "deadline" | "created" | "priority";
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

export async function createAssignment(input: NewAssignmentInput): Promise<Assignment> {
  const data = await apiPost<{ assignment: Assignment }>("/api/assignments", {
    docType: input.docType,
    letterNo: input.letterNo,
    regDate: input.regDateKey,
    title: input.title,
    // مجریان چندگانه + مجری نخست (سازگاری با سرور/APK قدیم)
    mainDgIds: input.mainDgIds,
    mainDgId: input.mainDgIds[0],
    cc: input.ccDgIds,
    importance: input.importance,
    deadlineDate: input.deadlineDateKey,
    deadlineMin: input.deadlineMin,
    expectedAction: input.expectedAction,
    ...(input.missionId ? { missionId: input.missionId } : {}),
    ...(input.followUpDateKey ? { followUpDate: input.followUpDateKey } : {}),
    ...(input.followUpLabel ? { followUpLabel: input.followUpLabel } : {}),
    ...(input.docContext ? { docContext: input.docContext } : {}),
    ...(input.orderMin !== undefined ? { orderMin: input.orderMin } : {}),
    ...(input.council ? { council: input.council } : {}),
    ...(input.corr ? { corr: input.corr } : {}),
    ...(input.circular ? { circular: input.circular } : {}),
    ...(input.verbal ? { verbal: input.verbal } : {}),
  });
  return data.assignment;
}

export async function recordAssignmentProgress(
  id: string,
  progress: number,
  lastAction: string,
): Promise<Assignment> {
  const data = await apiPost<{ assignment: Assignment }>(`/api/assignments/${id}/progress`, {
    progress,
    lastAction,
  });
  return data.assignment;
}

export async function requestAssignmentExtension(id: string, req: ExtRequest): Promise<Assignment> {
  const data = await apiPost<{ assignment: Assignment }>(`/api/assignments/${id}/extension`, {
    newDate: req.newDateKey,
    newMin: req.newMin,
    reason: req.reason,
  });
  return data.assignment;
}

export async function resolveAssignmentExtension(id: string, approve: boolean): Promise<Assignment> {
  const data = await apiPatch<{ assignment: Assignment }>(`/api/assignments/${id}/extension`, {
    approve,
  });
  return data.assignment;
}

export async function submitAssignmentClosure(id: string): Promise<Assignment> {
  const data = await apiPost<{ assignment: Assignment }>(`/api/assignments/${id}/closure`, {});
  return data.assignment;
}

export async function resolveAssignmentClosure(
  id: string,
  approve: boolean,
  defectNote?: string,
): Promise<Assignment> {
  const data = await apiPatch<{ assignment: Assignment }>(`/api/assignments/${id}/closure`, {
    approve,
    ...(defectNote ? { defectNote } : {}),
  });
  return data.assignment;
}

export async function terminateAssignment(id: string): Promise<Assignment> {
  const data = await apiPost<{ assignment: Assignment }>(`/api/assignments/${id}/terminate`);
  return data.assignment;
}

export async function reopenAssignment(id: string): Promise<Assignment> {
  const data = await apiPost<{ assignment: Assignment }>(`/api/assignments/${id}/reopen`);
  return data.assignment;
}

export async function sendAssignmentReminder(id: string): Promise<Assignment> {
  const data = await apiPost<{ assignment: Assignment }>(`/api/assignments/${id}/reminder`);
  return data.assignment;
}

export async function updateAssignment(
  id: string,
  input: Partial<NewAssignmentInput>,
): Promise<Assignment> {
  const data = await apiPatch<{ assignment: Assignment }>(`/api/assignments/${id}`, {
    ...(input.docType !== undefined ? { docType: input.docType } : {}),
    ...(input.letterNo !== undefined ? { letterNo: input.letterNo } : {}),
    ...(input.regDateKey !== undefined ? { regDate: input.regDateKey } : {}),
    ...(input.title !== undefined ? { title: input.title } : {}),
    ...(input.mainDgIds !== undefined ? { mainDgIds: input.mainDgIds, mainDgId: input.mainDgIds[0] } : {}),
    ...(input.ccDgIds !== undefined ? { cc: input.ccDgIds } : {}),
    ...(input.importance !== undefined ? { importance: input.importance } : {}),
    ...(input.deadlineDateKey !== undefined ? { deadlineDate: input.deadlineDateKey } : {}),
    ...(input.deadlineMin !== undefined ? { deadlineMin: input.deadlineMin } : {}),
    ...(input.expectedAction !== undefined ? { expectedAction: input.expectedAction } : {}),
    ...(input.missionId !== undefined ? { missionId: input.missionId } : {}),
    ...(input.followUpDateKey !== undefined ? { followUpDate: input.followUpDateKey } : {}),
    ...(input.followUpLabel !== undefined ? { followUpLabel: input.followUpLabel } : {}),
    ...(input.docContext !== undefined ? { docContext: input.docContext } : {}),
    ...(input.orderMin !== undefined ? { orderMin: input.orderMin } : {}),
    ...(input.council ? { council: input.council } : {}),
    ...(input.corr ? { corr: input.corr } : {}),
    ...(input.circular ? { circular: input.circular } : {}),
    ...(input.verbal ? { verbal: input.verbal } : {}),
  });
  return data.assignment;
}

export async function ackCircular(
  id: string,
  input: { personId: string; ackStatus: "not_acknowledged" | "acknowledged" | "declined"; note?: string | null },
): Promise<Assignment> {
  const data = await apiPost<{ assignment: Assignment }>(`/api/assignments/${id}/ack`, input);
  return data.assignment;
}

export async function linkAssignmentMission(
  id: string,
  missionId: string | null,
): Promise<Assignment> {
  const data = await apiPatch<{ assignment: Assignment }>(`/api/assignments/${id}/mission`, {
    missionId,
  });
  return data.assignment;
}


// ---------------- پیوست/مستند و پیگیری تکلیف ----------------

export interface ServerAttachment {
  id: string;
  kind: "link" | "reference";
  title: string;
  url: string | null;
  refNo: string | null;
  note: string | null;
  createdAt: number;
  createdByName: string | null;
  createdByRole: string | null;
}

export interface ServerFollowUp {
  id: string;
  note: string;
  progress: number | null;
  dueDateKey: string | null;
  createdAt: number;
  createdByName: string | null;
  createdByRole: string | null;
}

export async function fetchAttachments(assignmentId: string): Promise<ServerAttachment[]> {
  const data = await apiGet<{ attachments: ServerAttachment[] }>(
    `/api/assignments/${assignmentId}/attachments`,
  );
  return data.attachments;
}

export async function addAttachment(
  assignmentId: string,
  input: { kind: "link" | "reference"; title: string; url?: string; refNo?: string; note?: string },
): Promise<ServerAttachment> {
  const data = await apiPost<{ attachment: ServerAttachment }>(
    `/api/assignments/${assignmentId}/attachments`,
    input,
  );
  return data.attachment;
}

export async function removeAttachment(assignmentId: string, attachmentId: string): Promise<void> {
  await apiDelete<{ deleted: boolean }>(`/api/assignments/${assignmentId}/attachments`, {
    query: { attachmentId },
  });
}

/** ثبت اقدام یک مخاطب ابلاغیه (مستقل از رؤیت) */
export async function setRecipientAction(
  assignmentId: string,
  input: { personId: string; actionStatus: "pending" | "done"; note?: string | null },
): Promise<Assignment> {
  const data = await apiPost<{ assignment: Assignment }>(
    `/api/assignments/${assignmentId}/recipient-action`,
    input,
  );
  return data.assignment;
}

export async function fetchFollowUps(assignmentId: string): Promise<ServerFollowUp[]> {
  const data = await apiGet<{ followUps: ServerFollowUp[] }>(
    `/api/assignments/${assignmentId}/followups`,
  );
  return data.followUps;
}

export async function addFollowUp(
  assignmentId: string,
  input: { note: string; progress?: number | null; dueDateKey?: string | null },
): Promise<ServerFollowUp> {
  const data = await apiPost<{ followUp: ServerFollowUp }>(
    `/api/assignments/${assignmentId}/followups`,
    input,
  );
  return data.followUp;
}
