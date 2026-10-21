// لایهٔ دادهٔ پنل مدیریت — تنها نقطهٔ تماس پنل با API سرور
//
// پنل عمداً از مخزن موبایل (`store.ts`) جدا است: داده‌های مدیریتی
// (کاربران غیرفعال، فهرست مرجع مکان‌ها، آمار) با وضعیت اپ موبایل فرق دارند.
// همهٔ توابع این فایل از کلاینت HTTP مشترک (`api.ts`) استفاده می‌کنند تا
// کوکی نشست و قالب خطا یکسان بماند.

import { apiDelete, apiGet, apiPatch, apiPost } from "./api";
import type { ServerRole, ServerUser } from "./endpoints";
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
  /** شمار جلسات پیوندخورده — فقط برای نقش‌های مدیریتی */
  meetingCount?: number;
}

export const LOCATION_KIND_LABEL: Record<LocationKind, string> = {
  room: "اتاق جلسه",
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

export async function fetchAllUsers(): Promise<ServerUser[]> {
  const data = await apiGet<{ users: ServerUser[] }>("/api/users", {
    query: { includeInactive: "true" },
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

export async function deactivateUser(id: string): Promise<ServerUser> {
  const data = await apiDelete<{ user: ServerUser }>(`/api/users/${id}`);
  return data.user;
}

// ---------------- جلسات ----------------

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

export async function restoreMeeting(id: string): Promise<Meeting> {
  const data = await apiPost<{ meeting: Meeting }>(`/api/meetings/${id}/restore`);
  return data.meeting;
}

// ---------------- تکالیف ----------------

export async function fetchAllAssignments(): Promise<Assignment[]> {
  const data = await apiGet<{ assignments: Assignment[] }>("/api/assignments", {
    query: { includeArchived: "true" },
  });
  return data.assignments;
}

// ---------------- ماموریت‌ها ----------------

export async function fetchAllMissions(): Promise<Mission[]> {
  const data = await apiGet<{ missions: Mission[] }>("/api/missions", {
    query: { includeClosed: "true" },
  });
  return data.missions;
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
