// لایهٔ دادهٔ پنل مدیریت — تنها نقطهٔ تماس پنل با API سرور
//
// پنل عمداً از مخزن موبایل (`store.ts`) جدا است: داده‌های مدیریتی
// (کاربران غیرفعال، فهرست مرجع مکان‌ها، آمار) با وضعیت اپ موبایل فرق دارند.
// همهٔ توابع این فایل از کلاینت HTTP مشترک (`api.ts`) استفاده می‌کنند تا
// کوکی نشست و قالب خطا یکسان بماند.

import { apiDelete, apiGet, apiPatch, apiPost } from "./api";
import type { AssignmentListFilter, ServerRole, ServerUser } from "./endpoints";
import type {
  CreateMeetingInput,
  CreateAssignmentInput,
  UpdateMeetingInput,
  UpdateAssignmentInput,
} from "../server/validators";
import type { Meeting, Mission, Assignment } from "./types";

// ---------------- مکان‌ها ----------------

export type LocationKind = "room" | "hall" | "external" | "online" | "other";

export interface AdminLocation {
  id: string;
  name: string;
  kind: LocationKind;
  capacity: number | null;
  isActive: boolean;
  sort: number;
  createdAt: number;
  /** شمار رویدادها پیوندخورده — فقط برای نقش‌های مدیریتی */
  meetingCount?: number;
}

export const LOCATION_KIND_LABEL: Record<LocationKind, string> = {
  room: "اتاق رویداد",
  hall: "سالن",
  external: "بیرون سازمان",
  online: "برگزاری برخط",
  other: "سایر",
};

export async function fetchLocations(includeInactive = true): Promise<AdminLocation[]> {
  const data = await apiGet<{ locations: AdminLocation[] }>("/api/locations", {
    query: { includeInactive: String(includeInactive) },
  });
  return data.locations;
}

export interface LocationInput {
  name?: string;
  kind?: LocationKind;
  capacity?: number | null;
  sort?: number;
  isActive?: boolean;
}

/** ورودی ایجاد مکان — نام الزامی است */
export type CreateLocationInput = LocationInput & { name: string };

export async function createLocation(input: CreateLocationInput): Promise<AdminLocation> {
  const data = await apiPost<{ location: AdminLocation }>("/api/locations", input);
  return data.location;
}

export async function updateLocation(id: string, patch: LocationInput): Promise<AdminLocation> {
  const data = await apiPatch<{ location: AdminLocation }>(`/api/locations/${id}`, patch);
  return data.location;
}

export async function deactivateLocation(id: string): Promise<AdminLocation> {
  const data = await apiDelete<{ location: AdminLocation }>(`/api/locations/${id}`);
  return data.location;
}

// ---------------- کاربران ----------------

export async function deleteUser(id: string): Promise<{ mode: "deleted" | "archived"; references: number }> {
  return apiDelete<{ mode: "deleted" | "archived"; references: number }>(`/api/users/${id}`);
}

export async function restoreUser(id: string): Promise<ServerUser> {
  const data = await apiPost<{ user: ServerUser }>(`/api/users/${id}/restore`);
  return data.user;
}

export async function fetchAllUsers(includeDeleted = false): Promise<ServerUser[]> {
  const data = await apiGet<{ users: ServerUser[] }>("/api/users", {
    query: { includeInactive: "true", ...(includeDeleted ? { includeDeleted: "true" } : {}) },
  });
  return data.users;
}

export interface UserInput {
  name: string;
  roleTitle: string;
  userRole: ServerRole;
  username: string;
  phone: string;
  color: string;
  photo?: string | null;
  password?: string;
  outOfOffice?: boolean;
  isActive?: boolean;
}

export async function createUser(input: UserInput): Promise<ServerUser> {
  const data = await apiPost<{ user: ServerUser }>("/api/users", input);
  return data.user;
}

export async function updateUser(id: string, patch: Partial<UserInput>): Promise<ServerUser> {
  const data = await apiPatch<{ user: ServerUser }>(`/api/users/${id}`, patch);
  return data.user;
}

// ---------------- رویدادها ----------------

export async function fetchAllMeetings(): Promise<Meeting[]> {
  const data = await apiGet<{ meetings: Meeting[] }>("/api/meetings", {
    query: { includeCancelled: "true" },
  });
  return data.meetings;
}

export async function cancelMeeting(id: string, reason?: string): Promise<Meeting> {
  const data = await apiDelete<{ meeting: Meeting }>(`/api/meetings/${id}`, {
    body: reason ? { reason } : {},
  });
  return data.meeting;
}

export async function createMeeting(input: CreateMeetingInput): Promise<Meeting> {
  const data = await apiPost<{ meeting: Meeting }>("/api/meetings", input);
  return data.meeting;
}

export async function updateMeeting(id: string, patch: UpdateMeetingInput): Promise<Meeting> {
  const data = await apiPatch<{ meeting: Meeting }>(`/api/meetings/${id}`, patch);
  return data.meeting;
}

// ---------------- بازگردانی رویداد ----------------
export async function restoreMeeting(id: string): Promise<Meeting> {
  const data = await apiPost<{ meeting: Meeting }>(`/api/meetings/${id}/restore`);
  return data.meeting;
}

/** ثبت «انجام شد» — جلسه برگزار و تمام شده است */
export async function markMeetingDone(id: string): Promise<Meeting> {
  const data = await apiPost<{ meeting: Meeting }>(`/api/meetings/${id}/complete`);
  return data.meeting;
}

// ---------------- تکالیف ----------------
export async function createAssignment(input: CreateAssignmentInput): Promise<Assignment> {
  const data = await apiPost<{ assignment: Assignment }>("/api/assignments", input);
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
  const query: Record<string, string> = { includeArchived: "true" };
  if (filter) {
    for (const [k, v] of Object.entries(filter)) {
      if (v === undefined || v === null || v === "") continue;
      query[k] = typeof v === "boolean" ? (v ? "true" : "false") : String(v);
    }
  }
  const data = await apiGet<{ assignments: Assignment[] }>("/api/assignments", { query });
  return data.assignments;
}

// ---------------- ماموریت‌ها ----------------

export async function fetchAllMissions(): Promise<Mission[]> {
  const data = await apiGet<{ missions: Mission[] }>("/api/missions", {
    query: { includeClosed: "true" },
  });
  return data.missions;
}

export interface MissionInput {
  title: string;
  destination: string;
  startDateKey: string;
  endDateKey: string;
  note: string;
  companions?: string[];
  contactFrom?: number;
  contactTo?: number;
}

export async function createMission(input: MissionInput): Promise<Mission> {
  const data = await apiPost<{ mission: Mission }>("/api/missions", {
    title: input.title,
    destination: input.destination,
    startDate: input.startDateKey,
    endDate: input.endDateKey,
    note: input.note,
    ...(input.companions !== undefined ? { companions: input.companions } : {}),
    ...(input.contactFrom !== undefined ? { contactFrom: input.contactFrom } : {}),
    ...(input.contactTo !== undefined ? { contactTo: input.contactTo } : {}),
  });
  return data.mission;
}

export async function updateMission(
  id: string,
  patch: Partial<MissionInput> & { closed?: boolean },
): Promise<Mission> {
  const data = await apiPatch<{ mission: Mission }>(`/api/missions/${id}`, {
    ...(patch.title !== undefined ? { title: patch.title } : {}),
    ...(patch.destination !== undefined ? { destination: patch.destination } : {}),
    ...(patch.startDateKey !== undefined ? { startDate: patch.startDateKey } : {}),
    ...(patch.endDateKey !== undefined ? { endDate: patch.endDateKey } : {}),
    ...(patch.note !== undefined ? { note: patch.note } : {}),
    ...(patch.companions !== undefined ? { companions: patch.companions } : {}),
    ...(patch.contactFrom !== undefined ? { contactFrom: patch.contactFrom } : {}),
    ...(patch.contactTo !== undefined ? { contactTo: patch.contactTo } : {}),
    ...(patch.closed !== undefined ? { isClosed: patch.closed } : {}),
  });
  return data.mission;
}

export async function deleteMission(id: string): Promise<void> {
  await apiDelete<{ deleted: boolean }>(`/api/missions/${id}`);
}

// ---------------- اعلان‌ها ----------------

export interface NotifInput {
  kind: "reminder" | "moved" | "invite" | "cancel" | "info" | "accepted" | "rejected";
  title: string;
  body: string;
}

export async function createNotif(input: NotifInput): Promise<void> {
  await apiPost<{ notif: unknown }>("/api/notifs", input);
}

// ---------------- تنظیمات دفتر ----------------

export interface AdminSettings {
  workDays: number[];
  workStart: number;
  workEnd: number;
  specialAlert: boolean;
  theme: "dark" | "light";
  autoSync: boolean;
  sysReminders: boolean;
  reminderLead: number;
  morningDigest: boolean;
  digestMin: number;
}

export async function fetchSettings(): Promise<AdminSettings> {
  const data = await apiGet<{ settings: AdminSettings }>("/api/settings");
  return data.settings;
}

export async function updateSettings(patch: Partial<AdminSettings>): Promise<AdminSettings> {
  const data = await apiPatch<{ settings: AdminSettings }>("/api/settings", patch);
  return data.settings;
}

// ---------------- آمار و گزارش‌ها ----------------

export interface AdminStats {
  assignments: {
    total: number;
    active: number;
    awaitingExt: number;
    awaitingClosure: number;
    archived: number;
    overdue: number;
    dueSoon: number;
    byImportance: { normal: number; urgent: number; critical: number };
    onTimeRate: number;
    avgDelayDays: number;
  };
  meetings: {
    total: number;
    scheduled: number;
    cancelled: number;
    upcoming: number;
    today: number;
    byType: { type: string; count: number }[];
  };
  workload: {
    userId: string;
    name: string;
    roleTitle: string;
    active: number;
    overdue: number;
    archived: number;
  }[];
  generatedAt: number;
  todayKey: string;
}

export async function fetchStats(): Promise<AdminStats> {
  return apiGet<AdminStats>("/api/stats");
}
