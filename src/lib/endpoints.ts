// نقطه‌های پایانی API — تنها جایی که شکل «قرارداد سرور» به «مدل کلاینت» ترجمه می‌شود
//
// کلاینت با نام‌های خودش کار می‌کند (`dateKey`, `ccDgIds`, `owners`, `personId`) و
// این لایه آن‌ها را به نام‌های سرویس (Prisma/API) تبدیل می‌کند تا کامپوننت‌ها
// هرگز درگیر جزئیات سرور نشوند.

import { apiDelete, apiGet, apiPatch, apiPost, apiPut } from "./api";
import type {
  Assignment,
  AssignmentEvent,
  Contact,
  ExtRequest,
  Meeting,
  MeetingTemplate,
  Mission,
  NewAssignmentInput,
  Notif,
  OrgUnit,
  Person,
  ReminderInput,
  SmsMessage,
  SmsRecipient,
  SmsReminder,
  Settings,
  TripStop,
} from "./types";

// بازنشر انواع مشترک برای مصرف در اجزای موبایل
export type { Contact, OrgUnit, SmsRecipient, SmsReminder, SmsMessage, MeetingTemplate };

// ---------------- کاربران (سرور) ----------------

export type ServerRole = "boss" | "director" | "expert" | "secretary";

export interface ServerUser {
  id: string;
  name: string;
  roleTitle: string;
  userRole: ServerRole;
  /** نام کاربری ورود — فقط برای رئیس/مسئول دفتر برگردانده می‌شود */
  username?: string;
  /** فقط برای رئیس/مسئول دفتر برگردانده می‌شود */
  phone?: string;
  color: string;
  photo: string | null;
  outOfOffice: boolean;
  isActive?: boolean;
  /** حذف نرم — برای کاربران بایگانی‌شده true */
  deleted?: boolean;
  /**
   * شناسهٔ مجوزهای مؤثر — خروجی policy engine سرور (فاز ۳: مبنای منو و guard).
   * فقط از /api/auth/me پر می‌شود؛ منبع حقیقت سرور است.
   */
  permissions?: string[];
}

/** نقش سازمانی سرور → نوع نمایشی کلاینت (`kind`) */
const ROLE_TO_KIND: Record<ServerRole, Person["kind"]> = {
  boss: "boss",
  director: "director",
  expert: "expert",
  secretary: "secretary",
};

export function toPerson(u: ServerUser): Person {
  return {
    id: u.id,
    name: u.name,
    role: u.roleTitle,
    color: u.color,
    photo: u.photo ?? undefined,
    kind: ROLE_TO_KIND[u.userRole],
    outOfOffice: u.outOfOffice,
  };
}

export interface UsersResult {
  users: ServerUser[];
  /** کاربر جاری — از /api/auth/me */
  me: ServerUser | null;
}

export async function fetchUsers(): Promise<ServerUser[]> {
  const data = await apiGet<{ users: ServerUser[] }>("/api/users");
  return data.users;
}

/** کاربر واردشده + شناسهٔ مجوزهای مؤثر (مبنای منو و guard — فاز ۳) */
export async function fetchMe(): Promise<ServerUser | null> {
  const data = await apiGet<{ user: ServerUser | null; permissions?: string[] }>("/api/auth/me");
  if (!data.user) return null;
  // fail-closed: اگر سرور permissions نداد، خالی در نظر گرفته می‌شود
  return { ...data.user, permissions: data.permissions ?? [] };
}

// ---------------- احراز هویت ----------------

/** درخواست کد یکبارمصرف — برای فازهای بعدی (پنل پیامک) نگه داشته شده است */
export async function requestOtp(phone: string): Promise<{ sent: boolean; devCode: string | null }> {
  return apiPost<{ sent: boolean; devCode: string | null }>("/api/auth/otp", { phone });
}

/** ورود اصلی سامانه: نام کاربری + رمز عبور (مجوزهای مؤثر هم برمی‌گردد) */
export async function loginWithCredentials(input: {
  username: string;
  password: string;
}): Promise<ServerUser> {
  const data = await apiPost<{ user: ServerUser; permissions?: string[] }>("/api/auth/verify", input);
  return { ...data.user, permissions: data.permissions ?? [] };
}

export async function logoutSession(): Promise<void> {
  await apiPost<{ loggedOut: boolean }>("/api/auth/logout");
}

// ---------------- رویدادها ----------------

export async function fetchMeetings(): Promise<Meeting[]> {
  const data = await apiGet<{ meetings: Meeting[] }>("/api/meetings");
  return data.meetings;
}

/** فقط رویدادهای یک بازهٔ شمسی — داشبورد تنها «امروز» را لازم دارد؛ واکشی کل فهرست برای آن اتلاف است */
export async function fetchMeetingsRange(fromKey: string, toKey: string): Promise<Meeting[]> {
  const data = await apiGet<{ meetings: Meeting[] }>(
    `/api/meetings?from=${encodeURIComponent(fromKey)}&to=${encodeURIComponent(toKey)}`,
  );
  return data.meetings;
}

/** مدل کلاینت → بدنهٔ POST/PATCH سرور */
function meetingPayload(m: Partial<Meeting>) {
  return {
    ...(m.title !== undefined ? { title: m.title } : {}),
    ...(m.dateKey !== undefined ? { date: m.dateKey } : {}),
    ...(m.start !== undefined ? { start: m.start } : {}),
    ...(m.end !== undefined ? { end: m.end } : {}),
    ...(m.type !== undefined ? { type: m.type } : {}),
    ...(m.location !== undefined ? { location: m.location } : {}),
    ...(m.note !== undefined ? { note: m.note } : {}),
    ...(m.owners !== undefined ? { owners: m.owners } : {}),
    // مدل کلاینت participants را با personId نگه می‌دارد؛ قرارداد سرور userId است —
    // بدون این تبدیل، ویرایش/ثبت از موبایل با خطای «داده‌های ورودی نامعتبر» رد می‌شد
    ...(m.participants !== undefined
      ? {
          participants: m.participants.map((p) => ({
            userId: p.personId,
            status: p.status,
            ...(p.role ? { role: p.role } : {}),
          })),
        }
      : {}),
    ...(m.requiredParticipants !== undefined ? { required: m.requiredParticipants } : {}),
    ...(m.missionId !== undefined ? { missionId: m.missionId ?? null } : {}),
    ...(m.term !== undefined ? { term: m.term ?? null } : {}),
    ...(m.courseName !== undefined ? { courseName: m.courseName ?? null } : {}),
    ...(m.className !== undefined ? { className: m.className ?? null } : {}),
    ...(m.sessionNumber !== undefined ? { sessionNumber: m.sessionNumber ?? null } : {}),
    ...(m.recurring !== undefined
      ? {
          recurrence: m.recurring
            ? {
                pattern: m.recurring.pattern,
                daysOfWeek: m.recurring.daysOfWeek,
                dayOfMonth: m.recurring.dayOfMonth,
                endDate: m.recurring.endDateKey,
                occurrences: m.recurring.occurrences,
              }
            : null,
        }
      : {}),
    ...(m.agenda !== undefined ? { agenda: m.agenda ?? null } : {}),
    ...(m.mealEnabled !== undefined ? { mealEnabled: m.mealEnabled } : {}),
    ...(m.mealType !== undefined ? { mealType: m.mealType ?? null } : {}),
    ...(m.mealNotes !== undefined ? { mealNotes: m.mealNotes ?? null } : {}),
    ...(m.locationAddress !== undefined ? { locationAddress: m.locationAddress ?? null } : {}),
    ...(m.locationNotes !== undefined ? { locationNotes: m.locationNotes ?? null } : {}),
    ...(m.organizerUnitId !== undefined ? { organizerUnitId: m.organizerUnitId ?? null } : {}),
    ...(m.hostUnitId !== undefined ? { hostUnitId: m.hostUnitId ?? null } : {}),
    ...(m.relatedUnitIds !== undefined ? { relatedUnitIds: m.relatedUnitIds } : {}),
    ...(m.guests !== undefined
      ? {
          guests: (m.guests ?? []).map((g) => ({
            name: g.name,
            position: g.position ?? null,
            org: g.org ?? null,
            mobile: g.mobile ?? null,
            role: g.role,
            contactId: g.contactId ?? null,
          })),
        }
      : {}),
  };
}

export async function createMeeting(m: Omit<Meeting, "id" | "createdAt">): Promise<Meeting> {
  const data = await apiPost<{ meeting: Meeting }>("/api/meetings", meetingPayload(m));
  return data.meeting;
}

export async function patchMeeting(id: string, patch: Partial<Meeting>): Promise<Meeting> {
  const data = await apiPatch<{ meeting: Meeting }>(`/api/meetings/${id}`, meetingPayload(patch));
  return data.meeting;
}

export async function cancelMeeting(id: string, reason?: string): Promise<Meeting> {
  const data = await apiDelete<{ meeting: Meeting }>(`/api/meetings/${id}`, {
    body: reason ? { reason } : {},
  });
  return data.meeting;
}

/** حذف فیزیکی و دائمی — فقط دفتر؛ تأیید دوم عنوان رویداد */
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
): Promise<{ recipients: SmsRecipient[]; smsConfigured: boolean; smsMode: SmsMode; deviceOnline: boolean }> {
  return apiGet<{ recipients: SmsRecipient[]; smsConfigured: boolean; smsMode: SmsMode; deviceOnline: boolean }>(
    `/api/meetings/${meetingId}/sms/invite`,
  );
}

/** enable: فعال‌سازی — regenerate: بازتولید توکن — disable: غیرفعال‌سازی */
export async function setSmsDevice(action: "enable" | "regenerate" | "disable"): Promise<SmsDeviceStatus> {
  return apiPost<SmsDeviceStatus>("/api/sms/device/token", { action });
}

/** آدرس مطلق دانلود اسکریپت عامل گوشی — در اندروید با مرورگر بیرونی باز می‌شود */
export function smsDeviceAgentUrl(): string {
  const base = process.env.NEXT_PUBLIC_API_BASE?.trim().replace(/\/+$/, "");
  return `${base || ""}/api/sms/device/agent`;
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

/** وضعیت کامل پیامک سامانه — برای برگهٔ تنظیمات پیامک */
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

export async function sendSmsInvites(
  meetingId: string,
  input: { userIds?: string[]; guestIds?: string[]; message?: string; resend?: boolean },
): Promise<SmsSendResult> {
  return apiPost<SmsSendResult>(`/api/meetings/${meetingId}/sms/invite`, input);
}

export async function sendCancelSms(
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

// ---------------- مخاطبین ----------------

export async function fetchContacts(q?: string): Promise<Contact[]> {
  const data = await apiGet<{ contacts: Contact[] }>("/api/contacts", {
    query: q ? { q } : undefined,
  });
  return data.contacts;
}

export type ContactInput = {
  name: string;
  mobile?: string | null;
  position?: string | null;
  org?: string | null;
  notes?: string | null;
};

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

export async function previewContactImport(
  items: ContactInput[],
): Promise<{ items: ImportPreviewItem[] }> {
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

// ---------------- اتصال گوگل (اختیاری) ----------------

export interface GoogleStatus {
  configured: boolean;
  connected: boolean;
  notConfiguredMessage: string | null;
}

export async function fetchGoogleStatus(): Promise<GoogleStatus> {
  return apiGet<GoogleStatus>("/api/contacts/google");
}

export async function googleConnectUrl(origin: string): Promise<{ url: string }> {
  return apiPost("/api/contacts/google", { action: "connect-url", origin });
}

export async function googlePreview(): Promise<{ items: ContactInput[]; count: number }> {
  return apiPost("/api/contacts/google", { action: "preview" });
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
  /** اعضای الگو — فقط شناسه و نقش؛ وضعیت پاسخ در رویداد جدید همیشه pending می‌شود */
  participants?: { userId: string; role?: MeetingTemplate["participants"][number]["role"] }[];
  /** مهمانان الگو هنوز شناسه ندارند — snapshot بدون id */
  guests?: Array<Omit<MeetingTemplate["guests"][number], "id"> & { id?: string }>;
};

export async function createMeetingTemplate(input: MeetingTemplateInput): Promise<MeetingTemplate> {
  const data = await apiPost<{ template: MeetingTemplate }>("/api/meetings/templates", {
    name: input.name,
    title: input.title,
    type: input.type,
    start: input.start,
    end: input.end,
    location: input.location,
    locationAddress: input.locationAddress ?? null,
    locationNotes: input.locationNotes ?? null,
    agenda: input.agenda ?? null,
    mealEnabled: input.mealEnabled ?? false,
    mealType: input.mealType ?? null,
    mealNotes: input.mealNotes ?? null,
    term: input.term ?? null,
    courseName: input.courseName ?? null,
    participants: input.participants ?? [],
    guests: input.guests ?? [],
    organizerUnitId: input.organizerUnitId ?? null,
    hostUnitId: input.hostUnitId ?? null,
    relatedUnitIds: input.relatedUnitIds ?? [],
  });
  return data.template;
}

export async function updateMeetingTemplate(id: string, input: MeetingTemplateInput): Promise<MeetingTemplate> {
  const data = await apiPatch<{ template: MeetingTemplate }>(`/api/meetings/templates/${id}`, {
    name: input.name,
    title: input.title,
    type: input.type,
    start: input.start,
    end: input.end,
    location: input.location,
    locationAddress: input.locationAddress ?? null,
    locationNotes: input.locationNotes ?? null,
    agenda: input.agenda ?? null,
    mealEnabled: input.mealEnabled ?? false,
    mealType: input.mealType ?? null,
    mealNotes: input.mealNotes ?? null,
    term: input.term ?? null,
    courseName: input.courseName ?? null,
    participants: input.participants ?? [],
    guests: input.guests ?? [],
    organizerUnitId: input.organizerUnitId ?? null,
    hostUnitId: input.hostUnitId ?? null,
    relatedUnitIds: input.relatedUnitIds ?? [],
  });
  return data.template;
}

export async function deleteMeetingTemplate(id: string): Promise<void> {
  await apiDelete(`/api/meetings/templates/${id}`);
}

/** ثبت استفاده از الگو — پس از ساخت موفق رویداد از روی الگو (بی‌صدا، بدون توقف) */
export async function touchMeetingTemplate(id: string): Promise<void> {
  try {
    await apiPost(`/api/meetings/templates/${id}/touch`, {});
  } catch {
    /* ثبت استفاده بحرانی نیست */
  }
}

export async function restoreMeeting(id: string): Promise<Meeting> {
  const data = await apiPost<{ meeting: Meeting }>(`/api/meetings/${id}/restore`);
  return data.meeting;
}

/** ثبت «انجام شد» — جلسه برگزار و تمام شده است */
export async function completeMeeting(id: string): Promise<Meeting> {
  const data = await apiPost<{ meeting: Meeting }>(`/api/meetings/${id}/complete`);
  return data.meeting;
}

// ---------------- مکان‌ها ----------------

export interface LocationItem {
  id: string;
  name: string;
  kind: "room" | "hall" | "external" | "online" | "other";
}

export async function fetchLocations(): Promise<LocationItem[]> {
  const data = await apiGet<{ locations: LocationItem[] }>("/api/locations", {
    query: { includeInactive: "false" },
  });
  return data.locations;
}

export async function respondToMeeting(
  meetingId: string,
  status: "accepted" | "pending" | "declined",
): Promise<Meeting> {
  const data = await apiPost<{ meeting: Meeting }>(`/api/meetings/${meetingId}/response`, { status });
  return data.meeting;
}

// ---------------- ماموریت‌ها ----------------

export async function fetchMissions(): Promise<Mission[]> {
  const data = await apiGet<{ missions: Mission[] }>("/api/missions");
  return data.missions;
}

export async function createMission(
  input: Omit<Mission, "id" | "createdAt" | "closed">,
): Promise<Mission> {
  const data = await apiPost<{ mission: Mission }>("/api/missions", {
    title: input.title,
    destination: input.destination,
    startDate: input.startDateKey,
    endDate: input.endDateKey,
    note: input.note,
  });
  return data.mission;
}

export async function patchMission(id: string, patch: Partial<Mission>): Promise<Mission> {
  const data = await apiPatch<{ mission: Mission }>(`/api/missions/${id}`, {
    ...(patch.title !== undefined ? { title: patch.title } : {}),
    ...(patch.destination !== undefined ? { destination: patch.destination } : {}),
    ...(patch.startDateKey !== undefined ? { startDate: patch.startDateKey } : {}),
    ...(patch.endDateKey !== undefined ? { endDate: patch.endDateKey } : {}),
    ...(patch.note !== undefined ? { note: patch.note } : {}),
    ...(patch.closed !== undefined ? { isClosed: patch.closed } : {}),
  });
  return data.mission;
}

export async function deleteMission(id: string): Promise<void> {
  await apiDelete<{ deleted: boolean }>(`/api/missions/${id}`);
}
export async function addTripStop(missionId: string, stop: Omit<TripStop, "id">): Promise<void> {
  await apiPost<{ ok: boolean }>(`/api/missions/${missionId}/stops`, {
    kind: stop.kind,
    title: stop.title,
    location: stop.location,
    date: stop.dateKey,
    startMin: stop.startMin,
    endMin: stop.endMin,
    note: stop.note,
    sort: 0,
  });
}

export async function removeTripStop(missionId: string, stopId: string): Promise<void> {
  await apiDelete<{ deleted: boolean }>(`/api/missions/${missionId}/stops?stopId=${encodeURIComponent(stopId)}`);
}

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

// ---------------- اعلان‌ها و تنظیمات ----------------

export async function fetchNotifs(): Promise<Notif[]> {
  const data = await apiGet<{ notifs: Notif[] }>("/api/notifs");
  return data.notifs;
}

export async function markNotifsRead(ids: string[]): Promise<void> {
  await apiPost<{ marked: number }>("/api/notifs/read", { ids });
}

export async function markAllNotifsRead(): Promise<void> {
  await apiPost<{ marked: number }>("/api/notifs/read", { all: true });
}

export async function fetchSettings(): Promise<Settings> {
  const data = await apiGet<{ settings: Settings }>("/api/settings");
  return data.settings;
}

export async function patchSettings(patch: Partial<Settings>): Promise<Settings> {
  const data = await apiPatch<{ settings: Settings }>("/api/settings", patch);
  return data.settings;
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
