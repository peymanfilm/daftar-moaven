// لایهٔ دادهٔ پنل مدیریت — تنها نقطهٔ تماس پنل با API سرور
//
// پنل عمداً از مخزن موبایل (`store.ts`) جدا است: داده‌های مدیریتی
// (کاربران غیرفعال، فهرست مرجع مکان‌ها، آمار) با وضعیت اپ موبایل فرق دارند.
// همهٔ توابع این فایل از کلاینت HTTP مشترک (`api.ts`) استفاده می‌کنند تا
// کوکی نشست و قالب خطا یکسان بماند.

import { apiDelete, apiGet, apiPatch, apiPost, apiPut } from "./api";
import { fetchAllAssignmentsPaged } from "./endpoints";
import type { AssignmentListFilter, ServerRole, ServerUser } from "./endpoints";
import type {
  CreateMeetingInput,
  CreateAssignmentInput,
  UpdateMeetingInput,
  UpdateAssignmentInput,
} from "../server/validators";
import type {
  Contact,
  MeetingGuest,
  MeetingTemplate,
  OrgUnit,
  ReminderInput,
  SmsMessage,
  SmsRecipient,
  SmsReminder,
} from "./types";
import type { Meeting, Mission, Assignment, MealType } from "./types";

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

/** حذف فیزیکی و دائمی رویداد — فقط دفتر؛ تأیید دوم با عنوان رویداد */
export async function purgeMeeting(id: string, confirmTitle: string): Promise<void> {
  await apiPost<{ deleted: boolean }>(`/api/meetings/${id}/purge`, { confirmTitle });
}

// ---------------- پیامک و یادآوری رویداد ----------------

export interface SmsSendResult {
  message: string;
  results: { id: string; name: string; phone: string; status: string; error?: string }[];
  noPhone: { name: string }[];
  invalid: { name: string; phone: string }[];
  duplicates: number;
  /** پیامک‌های در صف — حالت پل دستگاه (گوشی شخصی) */
  queuedCount: number;
  sentCount: number;
  failedCount: number;
}

export interface SmsRecipientItem {
  key: string;
  name: string;
  phone: string | null;
  valid: boolean;
}

export type SmsMode = "panel" | "device" | "none";

/** وضعیت پل دستگاه پیامک (گوشی شخصی به‌عنوان درگاه ارسال) */
export interface SmsDeviceStatus {
  mode: SmsMode;
  smsConfigured: boolean;
  deviceEnabled: boolean;
  deviceToken: string | null;
  deviceLastSeen: string | null;
  deviceOnline: boolean;
  pendingCount: number;
}

export async function fetchSmsRecipients(
  meetingId: string,
): Promise<{ recipients: SmsRecipientItem[]; smsConfigured: boolean; smsMode: SmsMode; deviceOnline: boolean }> {
  return apiGet(`/api/meetings/${meetingId}/sms/invite`);
}

export async function sendMeetingInvites(
  meetingId: string,
  input: { userIds?: string[]; guestIds?: string[]; message?: string; resend?: boolean },
): Promise<SmsSendResult> {
  return apiPost<SmsSendResult>(`/api/meetings/${meetingId}/sms/invite`, input);
}

export async function sendCancelNotify(
  meetingId: string,
  input: { includeReason?: boolean; message?: string; resend?: boolean },
): Promise<SmsSendResult> {
  return apiPost<SmsSendResult>(`/api/meetings/${meetingId}/sms/cancel-notify`, input);
}

export async function fetchMeetingSms(
  meetingId: string,
): Promise<{ messages: SmsMessage[]; reminders: SmsReminder[] }> {
  return apiGet(`/api/meetings/${meetingId}/sms`);
}

export async function fetchMeetingReminders(meetingId: string): Promise<SmsReminder[]> {
  const data = await apiGet<{ reminders: SmsReminder[] }>(`/api/meetings/${meetingId}/reminders`);
  return data.reminders;
}

export async function setMeetingReminders(
  meetingId: string,
  items: ReminderInput[],
): Promise<SmsReminder[]> {
  const data = await apiPut<{ reminders: SmsReminder[] }>(`/api/meetings/${meetingId}/reminders`, {
    items,
  });
  return data.reminders;
}

// ---------------- پل دستگاه پیامک (گوشی شخصی) ----------------

/** خواندن وضعیت پل دستگاه — GET /api/sms/device/status */
export async function fetchSmsDeviceStatus(): Promise<SmsDeviceStatus> {
  return apiGet<SmsDeviceStatus>("/api/sms/device/status");
}

/** enable: فعال‌سازی — regenerate: بازتولید توکن — disable: غیرفعال‌سازی */
export async function setSmsDevice(action: "enable" | "regenerate" | "disable"): Promise<SmsDeviceStatus> {
  return apiPost<SmsDeviceStatus>("/api/sms/device/token", { action });
}

/** آدرس دانلود اسکریپت عامل گوشی (با توکن از پیش پرشده) */
export function smsDeviceAgentUrl(): string {
  return "/api/sms/device/agent";
}

// ---------------- تنظیمات پیامک (صفحهٔ تنظیمات) ----------------

/** پیکربندی پنل پیامک — کلید API فقط ماسک برمی‌گردد و هرگز کامل نمایش داده نمی‌شود */
export interface SmsPanelView {
  url: string;
  sender: string;
  apiKeySet: boolean;
  apiKeyMasked: string;
  source: "db" | "env" | "none";
}

/** وضعیت کامل پیامک سامانه — برای صفحهٔ تنظیمات */
export interface SmsSettingsStatus {
  mode: SmsMode;
  smsConfigured: boolean;
  panel: SmsPanelView;
  device: SmsDeviceStatus;
  today: { total: number; sent: number; failed: number };
}

export async function fetchSmsSettings(): Promise<SmsSettingsStatus> {
  return apiGet<SmsSettingsStatus>("/api/settings/sms");
}

/** ذخیرهٔ پیکربندی پنل پیامک — فیلد خالی یعنی پاک شدن؛ apiKey نامشخص یعنی بدون تغییر */
export async function updateSmsPanel(
  patch: { smsPanelUrl?: string | null; smsPanelApiKey?: string | null; smsPanelSender?: string | null },
): Promise<{ mode: SmsMode; panel: SmsPanelView }> {
  return apiPut<{ mode: SmsMode; panel: SmsPanelView }>("/api/settings/sms", patch);
}

export interface SmsTestResult {
  mode: SmsMode;
  status: string;
  recordId: string;
  ok?: boolean;
  providerMessageId?: string;
  error?: string;
  message?: string;
}

/** پیامک آزمایشی — نتیجهٔ واقعی ارسال (یا ثبت در صف پل دستگاه) */
export async function sendSmsTest(phone: string, message?: string): Promise<SmsTestResult> {
  return apiPost<SmsTestResult>("/api/settings/sms/test", { phone, message });
}

// ---------------- مخاطبین (دفترچهٔ سازمانی) ----------------

export async function fetchContacts(q?: string): Promise<Contact[]> {
  const data = await apiGet<{ contacts: Contact[] }>("/api/contacts", {
    query: q ? { q } : undefined,
  });
  return data.contacts;
}

export interface ContactInput {
  name: string;
  mobile?: string | null;
  position?: string | null;
  org?: string | null;
  notes?: string | null;
}

export async function createContact(input: ContactInput): Promise<Contact> {
  const data = await apiPost<{ contact: Contact }>("/api/contacts", input);
  return data.contact;
}

export async function updateContact(id: string, patch: Partial<ContactInput>): Promise<Contact> {
  const data = await apiPatch<{ contact: Contact }>(`/api/contacts/${id}`, patch);
  return data.contact;
}

export async function deleteContact(id: string): Promise<void> {
  await apiDelete(`/api/contacts/${id}`);
}

export interface ImportPreviewItem extends ContactInput {
  duplicateOf?: string | null;
}

export async function previewContactImport(items: ContactInput[]): Promise<{ items: ImportPreviewItem[] }> {
  return apiPost("/api/contacts/import", { mode: "preview", items });
}

export async function commitContactImport(
  items: (ContactInput & { selected?: boolean })[],
  opts?: { skipDuplicates?: boolean },
): Promise<{ created: number; updated: number; skipped: number }> {
  return apiPost("/api/contacts/import", {
    mode: "commit",
    items,
    ...(opts?.skipDuplicates !== undefined ? { skipDuplicates: opts.skipDuplicates } : {}),
  });
}

// ---------------- اتصال گوگل (اختیاری — با پیکربندی سرور فعال می‌شود) ----------------

export interface GoogleStatus {
  configured: boolean;
  connected: boolean;
  notConfiguredMessage: string | null;
}

export async function fetchGoogleStatus(): Promise<GoogleStatus> {
  return apiGet<GoogleStatus>("/api/contacts/google");
}

export async function googleConnectUrl(origin: string): Promise<{ url: string }> {
  return apiPost<{ url: string }>("/api/contacts/google", { action: "connect-url", origin });
}

export async function googlePreview(): Promise<{ items: ContactInput[]; count: number }> {
  return apiPost<{ items: ContactInput[]; count: number }>("/api/contacts/google", { action: "preview" });
}

export async function googleDisconnect(): Promise<void> {
  await apiPost("/api/contacts/google", { action: "disconnect" });
}

// ---------------- واحدهای سازمانی ----------------

export async function fetchOrgUnits(): Promise<OrgUnit[]> {
  const data = await apiGet<{ units: OrgUnit[] }>("/api/org-units");
  return data.units;
}

export async function createOrgUnit(name: string): Promise<OrgUnit> {
  const data = await apiPost<{ unit: OrgUnit }>("/api/org-units", { name });
  return data.unit;
}

// ---------------- الگوهای رویداد پرتکرار (ثبت سریع با تاریخ نامنظم) ----------------

export async function fetchMeetingTemplates(q?: string): Promise<MeetingTemplate[]> {
  const data = await apiGet<{ templates: MeetingTemplate[] }>(
    "/api/meetings/templates" + (q && q.trim() ? `?q=${encodeURIComponent(q.trim())}` : ""),
  );
  return data.templates;
}

export type MeetingTemplateInput = Omit<
  MeetingTemplate,
  "id" | "createdById" | "createdByName" | "lastUsedAt" | "createdAt" | "participants" | "guests"
> & {
  participants?: { userId: string; role?: MeetingTemplate["participants"][number]["role"] }[];
  guests?: Array<Omit<MeetingTemplate["guests"][number], "id"> & { id?: string }>;
};

export async function createMeetingTemplate(input: MeetingTemplateInput): Promise<MeetingTemplate> {
  const data = await apiPost<{ template: MeetingTemplate }>("/api/meetings/templates", input);
  return data.template;
}

export async function updateMeetingTemplate(id: string, input: MeetingTemplateInput): Promise<MeetingTemplate> {
  const data = await apiPatch<{ template: MeetingTemplate }>(`/api/meetings/templates/${id}`, input);
  return data.template;
}

export async function deleteMeetingTemplate(id: string): Promise<void> {
  await apiDelete(`/api/meetings/templates/${id}`);
}

/** ثبت استفاده از الگو — برای مرتب‌سازی فهرست بر اساس کاربرد واقعی (بی‌صدا) */
export async function touchMeetingTemplate(id: string): Promise<void> {
  try {
    await apiPost(`/api/meetings/templates/${id}/touch`, {});
  } catch {
    /* ثبت استفاده بحرانی نیست */
  }
}

// ---------------- انواع مشترک فرم رویداد ----------------

export type { CreateMeetingInput, UpdateMeetingInput, MeetingGuest, MealType, ReminderInput, SmsRecipient, SmsMessage, SmsReminder, Contact, OrgUnit, MeetingTemplate };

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
  // کل مجموعهٔ مجاز در چانک‌های صفحه‌بندی‌شده (هیچ موردی پنهان نمی‌ماند) —
  // فیلتر/مرتب‌سازی همچنان روی کل مجموعه در سرور اجرا می‌شود
  return fetchAllAssignmentsPaged({ ...filter, includeArchived: true });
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
  autoSmsReminder: boolean;
  autoSmsReminderLead: number;
  /** عناوین جلسات پرتکرار برای نوع سند «مصوبه» — انتخاب سریع در فرم تکلیف جدید */
  councilTitles: string[];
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
    /** نرخ تحقق به‌موقع این مجری (٪) — تا بایگانی‌شده نداشته باشد null */
    onTime: number | null;
  }[];
  /** روند هفتگی ثبت/خاتمه — ۸ هفتهٔ اخیر تا امروز (بازهٔ شمسی بسته) */
  trend: { from: string; to: string; created: number; closed: number }[];
  /** توزیع کل/فعال هر نوع سند */
  byDocType: { docType: string; total: number; active: number }[];
  /** آخرین رخدادهای چرخهٔ تکالیف در دامنهٔ دید کاربر */
  activity: {
    id: string;
    at: number;
    action: string;
    detail: string;
    assignmentTitle: string;
    actorName: string | null;
  }[];
  /** گزارش‌های مدیریتی استخراجی — هر فهرست حداکثر ۵ ردیف اولویت‌دار */
  insights: {
    pendingExt: { id: string; title: string; executor: string; days: number | null; meta?: string }[];
    pendingClosure: { id: string; title: string; executor: string; days: number | null; meta?: string }[];
    stale: { id: string; title: string; executor: string; days: number | null; meta?: string }[];
    topOverdue: { id: string; title: string; executor: string; days: number | null; meta?: string }[];
    criticalActive: { id: string; title: string; executor: string; days: number | null; meta?: string }[];
    followUpsWeek: { id: string; title: string; executor: string; days: number | null; meta?: string }[];
    topReminders: { id: string; title: string; executor: string; days: number | null; meta?: string }[];
    cycle: {
      closureSubmitted: number;
      closureApproved: number;
      closureRejected: number;
      closureDefectRate: number | null;
      extApproved: number;
      extRejected: number;
    };
  };
  /** فقط نقش‌های دفتر — برای سایر کاربران null */
  reminders: {
    pending: number;
    sentToday: number;
    failed: number;
  } | null;
  generatedAt: number;
  todayKey: string;
}

export async function fetchStats(): Promise<AdminStats> {
  return apiGet<AdminStats>("/api/stats");
}


// ---------------- کنترل دسترسی (RBAC داینامیک) ----------------

export interface AccessPermState {
  kind: "on" | "off" | "locked_on" | "locked_off";
  effective: boolean;
  domain: string | null;
  domainLabel: string | null;
  domainLockedReason?: string;
  reason?: string;
}

export interface AccessOverview {
  version: number;
  roles: { role: string; label: string; userCount: number }[];
  groups: { key: string; title: string; order: number }[];
  permissions: { id: string; group: string; groupTitle: string; title: string; description: string }[];
  matrix: Record<string, Record<string, AccessPermState>>;
  affectedCounts: Record<string, number>;
}

export interface AccessUserRow {
  id: string;
  name: string;
  username: string | null;
  roleTitle: string;
  role: string;
  isActive: boolean;
  deleted: boolean;
  /** تعداد اورراید مجوز ثبت‌شده برای این کاربر (استثنای نقش) */
  overrideCount: number;
  lastRoleChange: {
    at: number;
    from: string | null;
    to: string;
    actorName: string | null;
    reason: string | null;
  } | null;
}

export interface EffectivePermission {
  id: string;
  title: string;
  group: string;
  groupTitle: string;
  description: string;
  domain: string;
  domainLabel: string;
  lockedOn: boolean;
}

/** وضعیت کامل یک مجوز برای یک کاربر — مبنای ویرایشگر اورراید */
export interface EffectivePermissionState {
  id: string;
  title: string;
  group: string;
  groupTitle: string;
  description: string;
  /** مؤثر نهایی: اورراید کاربر اگر ثبت شده باشد، وگرنه مجوز نقش */
  effective: boolean;
  /** مجوز نقش بدون درنظرگرفتن اورراید */
  baseEffective: boolean;
  override: { enabled: boolean; reason: string; at: number } | null;
  domain: string | null;
  domainLabel: string | null;
  domainLockedReason?: string;
  lockedOn: boolean;
}

export interface EffectiveAccess {
  user: { id: string; name: string; roleTitle: string; isActive: boolean };
  role: string | null;
  roleLabel: string | null;
  permissions: EffectivePermission[];
  /** وضعیت همهٔ مجوزهای کاتالوگ برای این کاربر — برای ویرایش اورراید */
  states: EffectivePermissionState[];
  overrideCount: number;
  constraints: string[];
  pending: readonly string[];
}

export interface AccessAuditRow {
  id: string;
  action: string;
  actorName: string | null;
  actorRole: string | null;
  targetUserName: string | null;
  targetRole: string | null;
  permissionId: string | null;
  permissionTitle: string | null;
  before: { role?: string; enabled?: boolean } | null;
  after: { role?: string; enabled?: boolean } | null;
  reason: string | null;
  at: number;
}

/** ماتریس نقش‌ها و مجوزها + وضعیت قفل‌ها */
export async function fetchAccessOverview(): Promise<AccessOverview> {
  return apiGet<AccessOverview>("/api/access/roles");
}

/** تغییر مجوزهای غیرقفل یک نقش — با نسخهٔ انتطاری و دلیل */
export async function patchRolePermissions(
  role: string,
  changes: { permissionId: string; enabled: boolean }[],
  version: number,
  reason: string,
): Promise<{ version: number; applied: number }> {
  return apiPatch<{ version: number; applied: number }>(`/api/access/roles/${role}/permissions`, {
    changes,
    version,
    reason,
  });
}

/**
 * اعطا/سلب مجوز برای کاربر خاص (اورراید مقدم بر مجوز نقش) — با نسخهٔ انتظاری و
 * دلیل الزامی؛ بازگشت به مجوز نقش = حذف اورراید. نشست‌های کاربر هدف باطل می‌شود.
 */
export async function patchUserPermissions(
  userId: string,
  changes: { permissionId: string; enabled: boolean }[],
  version: number,
  reason: string,
): Promise<{
  target: { id: string; name: string; role: string; roleLabel: string | null };
  applied: number;
  cleared: number;
  sessionsRevoked: number;
  version: number;
}> {
  return apiPatch(`/api/access/users/${userId}/permissions`, {
    changes,
    version,
    reason,
  });
}

/** فهرست مدیریتی کاربران و نقش‌ها (فقط معاون) */
export async function fetchAccessUsers(params?: {
  q?: string;
  userRole?: string;
  active?: boolean;
}): Promise<{ users: AccessUserRow[] }> {
  const sp = new URLSearchParams();
  if (params?.q) sp.set("q", params.q);
  if (params?.userRole) sp.set("userRole", params.userRole);
  if (params?.active !== undefined) sp.set("active", String(params.active));
  const qs = sp.toString();
  return apiGet<{ users: AccessUserRow[] }>(`/api/access/users${qs ? `?${qs}` : ""}`);
}

/** تخصیص نقش کاربر — با دلیل؛ نشست‌های هدف باطل می‌شود */
export async function assignUserRole(
  id: string,
  role: string,
  reason: string,
): Promise<{
  target: { id: string; name: string; role: string; roleLabel: string };
  before: string | null;
  after: string;
  sessionsRevoked: number;
  version: number;
}> {
  return apiPatch(`/api/access/users/${id}/role`, { role, reason });
}

/** دسترسی مؤثر — بدون userId برای خود کاربر؛ با userId فقط برای معاون */
export async function fetchEffective(userId?: string): Promise<EffectiveAccess> {
  return apiGet<EffectiveAccess>(userId ? `/api/access/effective/${userId}` : "/api/access/effective");
}

/** تاریخچهٔ تغییرات دسترسی (فقط‌خواندنی) */
export async function fetchAccessAudit(take = 50, skip = 0): Promise<{ rows: AccessAuditRow[]; total: number }> {
  return apiGet<{ rows: AccessAuditRow[]; total: number }>(`/api/access/audit?take=${take}&skip=${skip}`);
}

// ---------------- نسخهٔ اپ موبایل (انتشار و اجبار به‌روزرسانی) ----------------

/** نسخهٔ فعال اپ موبایل — همان چیزی که گیت به‌روزرسانی اپ می‌خواند */
export interface AppReleaseCurrent {
  version: string;
  minVersion: string;
  apkUrl: string;
  notes: string;
  force: boolean;
  publishedAt: string;
}

/** یک ردیف تاریخچهٔ انتشار */
export interface AppReleaseHistoryItem {
  version: string;
  minVersion: string;
  force: boolean;
  active: boolean;
  apkUrl: string;
  publishedAt: string;
  publishedByName: string | null;
}

export async function fetchAppReleaseState(): Promise<{
  current: AppReleaseCurrent | null;
  history: AppReleaseHistoryItem[];
}> {
  return apiGet("/api/settings/app-release");
}

export async function publishAppRelease(input: {
  version: string;
  minVersion: string;
  apkUrl: string;
  notes: string;
  force: boolean;
}): Promise<{ current: AppReleaseCurrent }> {
  return apiPost("/api/settings/app-release", input);
}
