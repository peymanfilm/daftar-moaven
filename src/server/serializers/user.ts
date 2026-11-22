// ---------------- کاربر ----------------

import type { User } from "@prisma/client";

/** کمینهٔ فیلدهای لازم برای شکل‌دهی کاربر در API (ساختاری — بدون وابستگی به select) */
export interface UserShape {
  id: string;
  name: string;
  roleTitle: string;
  userRole: User["userRole"];
  username: string;
  phone: string;
  color: string;
  photo: string | null;
  outOfOffice: boolean;
  isActive: boolean;
  deletedAt?: Date | null;
}

export function serializeUser(u: UserShape) {
  return {
    id: u.id,
    name: u.name,
    roleTitle: u.roleTitle,
    userRole: u.userRole,
    username: u.username,
    phone: u.phone,
    color: u.color,
    photo: u.photo,
    outOfOffice: u.outOfOffice,
    isActive: u.isActive,
    deleted: Boolean(u.deletedAt),
  };
}

/** شکل عمومی کاربر (بدون شناسه‌های ورود/تماس) — برای نمایش در فهرست‌ها */
export function serializePublicUser(u: UserShape) {
  return {
    id: u.id,
    name: u.name,
    roleTitle: u.roleTitle,
    userRole: u.userRole,
    color: u.color,
    photo: u.photo,
    outOfOffice: u.outOfOffice,
  };
}

// استاندارد کردن کاربر از رکورد Prisma به UserShape
export function toUserShape(u: {
  id: string;
  name: string | null;
  roleTitle: string | null;
  userRole: any;
  username: string | null;
  phone: string | null;
  color: string;
  photo: string | null;
  outOfOffice: boolean | null;
  isActive: boolean | null;
  deletedAt?: Date | string | null;
}): UserShape {
  return {
    id: u.id,
    name: u.name ?? "",
    roleTitle: u.roleTitle ?? "",
    userRole: (u.userRole ?? "secretary") as UserShape["userRole"],
    username: u.username ?? "",
    phone: u.phone ?? "",
    color: u.color,
    photo: u.photo,
    outOfOffice: u.outOfOffice ?? false,
    isActive: u.isActive ?? true,
    deletedAt: (u.deletedAt as Date | null | undefined) ?? null,
  };
}
