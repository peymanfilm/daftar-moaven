// کنترل دسترسی پنل — از admin-api.ts جدا شده (طرح تقسیم، ردیف ۱۸)
import { apiGet, apiPatch } from "../api";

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
