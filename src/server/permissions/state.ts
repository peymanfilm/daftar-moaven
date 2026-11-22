// وضعیت مجوز برای هر نقش: ترکیب کاتالوگ با مقدار جدول دیتابیس و حفاظت کنسول.

import type { AccessDomain, BaseRole, PermissionDef } from "./model";

export type PermissionStateKind = "on" | "off" | "locked_on" | "locked_off"; // locked_off فقط رزرو تاریخی نوع است و دیگر تولید نمی‌شود

export interface PermissionStateInfo {
  kind: PermissionStateKind;
  /** مؤثر برای ارزیابی — حفاظت کنسول همیشه بر جدول مقدم است */
  effective: boolean;
  domain: AccessDomain | null;
  domainLockedReason?: string;
  reason?: string;
}

/**
 * وضعیت یک مجوز برای یک نقش:
 *   • rowEnabled: مقدار جدول دیتابیس (undefined = نبود ردیف → پیش‌فرض کاتالوگ)
 *   • حفاظت کنسول (lockedOn) همیشه از کاتالوگ اعمال می‌شود؛ جدول هرگز آن را باز نمی‌کند
 */
export function permissionState(role: BaseRole, def: PermissionDef, rowEnabled?: boolean): PermissionStateInfo {
  const domain = def.domain[role] ?? null;
  const domainLockedReason = def.domainLocked?.[role];
  if (def.lockedOn?.[role]) {
    return { kind: "locked_on", effective: true, domain, domainLockedReason, reason: def.lockedOn[role] };
  }
  const enabled = rowEnabled ?? def.defaults.includes(role);
  return { kind: enabled ? "on" : "off", effective: enabled, domain, domainLockedReason };
}
