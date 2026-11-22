// پیوست/مستند و پیگیری تکلیف — از assignments.ts جدا شده (تقسیم مرحلهٔ دوم)
import { apiDelete, apiGet, apiPost } from "../api";
import type { Assignment } from "../types";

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
