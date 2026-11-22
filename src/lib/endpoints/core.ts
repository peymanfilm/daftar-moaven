// کاربران سرور، احراز هویت، اعلان‌ها و تنظیمات برنامه — از endpoints.ts جدا شده (طرح تقسیم، ردیف ۱۵)
import { apiGet, apiPatch, apiPost } from "../api";
import type { Notif, Person, Settings } from "../types";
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

