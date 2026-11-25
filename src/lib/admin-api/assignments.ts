// تکالیف — از admin-api.ts جدا شده (طرح تقسیم، ردیف ۱۸)
import { apiDelete, apiPatch, apiPost } from "../api";
import { fetchAllAssignmentsPaged, type AssignmentListFilter } from "../endpoints";
import type { Assignment } from "../types";
import type { CreateAssignmentInput, UpdateAssignmentInput } from "../../server/validators";

// ---------------- تکالیف ----------------
export async function createAssignment(input: CreateAssignmentInput): Promise<Assignment> {
  const data = await apiPost<{ assignment: Assignment }>("/api/assignments", input);
  return data.assignment;
}

export interface CouncilSessionResolution {
  subject: string;
  text: string;
  mainDgIds: string[];
  cc: string[];
  deadlineDateKey: string;
}

export interface CouncilSessionResult {
  ok: boolean;
  created?: number;
  ids?: string[];
  /** خطاهای ردیفی اعتبارسنجی — شاخص مصوبهٔ ناقص + پیام‌ها */
  errors?: { index: number; errors: string[] }[];
  message?: string;
}

/** ثبت دسته‌ای مصوبات یک جلسه — همه یا هیچ (تراکنش سمت سرور) */
export async function createCouncilSession(body: {
  sessionTitle: string;
  sessionDateKey: string;
  resolutions: CouncilSessionResolution[];
}): Promise<CouncilSessionResult> {
  return apiPost<CouncilSessionResult>("/api/assignments/council-session", body);
}

/** یک ابلاغیهٔ اداره‌کل‌محور — متعلق به یک مالک (اداره کل یا دفتر) با بندهای پویا */
export interface MemoDirectiveInput {
  /** مالک ابلاغیه — شناسه کاربر مدیرکل یا دفتر (نخستین فیلد الزامی فرم) */
  ownerId: string;
  /** تاریخ ابلاغ — شمسی، بدون ساعت؛ برای همهٔ بندها یکسان */
  publishDateKey: string;
  /** بندهای ابلاغیه — حداقل یک بند؛ هر بند فقط موضوع + شرح اقدام + مهلت دارد */
  clauses: {
    subject: string;
    expectedAction: string;
    deadlineDateKey: string;
  }[];
}

export interface MemoDirectiveResult {
  ok: boolean;
  created?: number;
  ids?: string[];
  /** خطاهای ردیفی اعتبارسنجی — شاخص ابلاغیهٔ ناقص + پیام‌ها */
  errors?: { index: number; errors: string[] }[];
  message?: string;
}

/** ثبت ابلاغیه (تک یا گروهی) — همه یا هیچ (تراکنش سمت سرور) */
export async function createMemoDirectives(body: {
  directives: MemoDirectiveInput[];
}): Promise<MemoDirectiveResult> {
  return apiPost<MemoDirectiveResult>("/api/assignments/memo-directive", body);
}

/** جایگزینی بندهای یک ابلاغیهٔ موجود — بدون بازنشانی رسید گیرندگان؛ تاریخ ابلاغ هم اختیاری */
export async function updateAssignmentClauses(
  id: string,
  clauses: { id: string; text: string }[],
  publishDateKey?: string,
): Promise<Assignment> {
  const data = await apiPost<{ assignment: Assignment }>(`/api/assignments/${id}/clauses`, {
    clauses,
    ...(publishDateKey ? { publishDateKey } : {}),
  });
  return data.assignment;
}

export async function updateAssignment(id: string, patch: UpdateAssignmentInput): Promise<Assignment> {
  const data = await apiPatch<{ assignment: Assignment }>(`/api/assignments/${id}`, patch);
  return data.assignment;
}

export async function recordAssignmentProgress(id: string, progress: number, lastAction: string): Promise<Assignment> {
  const data = await apiPost<{ assignment: Assignment }>(`/api/assignments/${id}/progress`, {
    progress,
    lastAction,
  });
  return data.assignment;
}

export async function requestAssignmentExtension(
  id: string,
  input: { newDate: string; newMin: number; reason: string },
): Promise<Assignment> {
  const data = await apiPost<{ assignment: Assignment }>(`/api/assignments/${id}/extension`, input);
  return data.assignment;
}

export async function resolveAssignmentExtension(id: string, approve: boolean): Promise<Assignment> {
  const data = await apiPatch<{ assignment: Assignment }>(`/api/assignments/${id}/extension`, { approve });
  return data.assignment;
}

export async function submitAssignmentClosure(id: string): Promise<Assignment> {
  const data = await apiPost<{ assignment: Assignment }>(`/api/assignments/${id}/closure`, {});
  return data.assignment;
}

export async function resolveAssignmentClosure(id: string, approve: boolean, defectNote?: string): Promise<Assignment> {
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

/** حذف قطعی تکلیف — حق دفتر (رئیس/مسئول دفتر)؛ سرور اعمال می‌کند و قابل بازگشت نیست */
export async function deleteAssignment(id: string): Promise<void> {
  await apiDelete<{ deleted: boolean }>(`/api/assignments/${id}`);
}

export async function fetchAllAssignments(
  filter?: Omit<AssignmentListFilter, "includeArchived">,
): Promise<Assignment[]> {
  // کل مجموعهٔ مجاز در چانک‌های صفحه‌بندی‌شده (هیچ موردی پنهان نمی‌ماند) —
  // فیلتر/مرتب‌سازی همچنان روی کل مجموعه در سرور اجرا می‌شود
  return fetchAllAssignmentsPaged({ ...filter, includeArchived: true });
}

