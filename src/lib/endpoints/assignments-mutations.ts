// تکالیف — ثبت، ویرایش و اقدام‌ها (نیمهٔ دوم بخش «تکالیف») — از assignments.ts جدا شده (تقسیم مرحلهٔ دوم)
import { apiPatch, apiPost } from "../api";
import type { Assignment, ExtRequest, NewAssignmentInput } from "../types";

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
