// ناحیهٔ دسترسی مؤثر — از access.ts جدا شده (طرح تقسیم، ردیف ۲۱)
import type { UserRole } from "@prisma/client";
import { prisma } from "@/lib/db";
import { ApiError } from "../../http";
import {
  DOMAIN_LABEL,
  PERMISSIONS,
  PERMISSION_GROUP_LABEL,
  ROLE_LABEL,
  PENDING_CAPABILITIES,
  isBaseRole,
  permissionState,
  type BaseRole,
} from "../../permissions";
import {
  assertAssignmentVisible,
  assertExtensionRequester,
  assertCanActOnAssignment,
  assertMeetingAccess,
} from "../../scope";

// ─────────────────────────── دسترسی مؤثر ───────────────────────────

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

/** وضعیت کامل یک مجوز برای یک کاربر — مبنای ویرایشگر اورراید در پنل */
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
  /** اورراید ثبت‌شده برای همین کاربر (اگر هست) */
  override: { enabled: boolean; reason: string; at: number } | null;
  /** دامنهٔ مؤثر با قاعدهٔ fallback (تعریف‌نشده + فعال ⇒ ALL) */
  domain: string | null;
  domainLabel: string | null;
  domainLockedReason?: string;
  /** حفاظت کنسول — برای نقش معاون خاموش‌نشدنی است */
  lockedOn: boolean;
}

export interface EffectiveAccess {
  user: { id: string; name: string; roleTitle: string; isActive: boolean };
  role: string | null;
  roleLabel: string | null;
  permissions: EffectivePermission[];
  /** وضعیت همهٔ مجوزهای کاتالوگ برای این کاربر — برای ویرایش اورراید */
  states: EffectivePermissionState[];
  /** شمار اوررایدهای فعال ثبت‌شده برای این کاربر */
  overrideCount: number;
  /** محدودیت‌های مهم به زبان ساده — دامنه‌های قفل‌شدهٔ نقش */
  constraints: string[];
  /** قابلیت‌های پیاده‌سازی‌نشده — هرگز به‌عنوان قابلیت فعال معرفی نمی‌شوند */
  pending: readonly string[];
}

const CONSTRAINTS: Partial<Record<BaseRole, string[]>> = {
  director: [
    "فقط تکالیف و درخواست‌های تمدید اختصاص‌یافته به خودتان را می‌بینید.",
    "فقط رویدادهایی را می‌بینید که ساختهٔ شماست یا برای شما ثبت شده یا شرکت‌کنندهٔ آن هستید.",
    "ثبت رویداد فقط برای خودتان مجاز است؛ ثبت برای معاون یا مدیرکل دیگر ممنوع است.",
    "ویرایش و حذف فقط برای رویدادها و پاسخ‌های ساختهٔ خودتان است.",
    "مشاهدهٔ جلسه، مجوز مشاهدهٔ تکالیف مرتبط با آن نیست.",
    "پاسخ و پیشرفت مدیرکل دیگر در تکالیف مشترک برای شما نمایش داده نمی‌شود.",
  ],
  secretary: [
    "تصمیم دربارهٔ درخواست تمدید (تأیید/رد) با دارندهٔ مجوز «تأیید تمدید» است — به‌صورت پیش‌فرض فقط معاون و با اعطای همان مجوز از پنل، نقش‌های دیگر.",
    "فهرست مدیریتی نقش کاربران با مجوز «فهرست مدیریتی کاربران» باز می‌شود؛ فهرست کاربران برای شما بدون شمارهٔ همراه نمایش داده می‌شود.",
  ],
  boss: [
    "همهٔ مجوزها برای همهٔ نقش‌ها قابل اعطا/سلب است — به‌ازای هر کاربر هم می‌توانید اورراید ثبت کنید.",
    "مجوزهای کنسول مدیریت دسترسی برای نقش شما حفاظت‌شده‌اند و خاموش‌نشدنی‌اند تا مدیریت دسترسی هرگز از بین نرود.",
    "اگر مجوزی از نقش خودتان را خاموش کنید، همان محدودیت برای خودتان هم اعمال می‌شود.",
  ],
};

export async function effectiveForUser(user: {
  id: string;
  name: string;
  roleTitle: string;
  userRole: string;
  isActive?: boolean;
}): Promise<EffectiveAccess> {
  const role = user.userRole;
  const known = isBaseRole(role);
  const permissions: EffectivePermission[] = [];
  const states: EffectivePermissionState[] = [];
  const constraints = known ? (CONSTRAINTS[role as BaseRole] ?? []) : [];
  let overrideCount = 0;

  if (known) {
    const [roleRows, overrideRows] = await Promise.all([
      prisma.rolePermission.findMany({ where: { role: role as UserRole } }),
      prisma.userPermissionOverride.findMany({ where: { userId: user.id } }),
    ]);
    const rowMap = new Map(roleRows.map((r) => [r.permissionId, r.enabled]));
    const overrideMap = new Map(overrideRows.map((o) => [o.permissionId, o]));
    for (const def of PERMISSIONS) {
      const st = permissionState(role as BaseRole, def, rowMap.get(def.id));
      const o = overrideMap.get(def.id) ?? null;
      const effective = o ? o.enabled : st.effective;
      // fallback دامنه: تعریف‌نشده در کاتالوگ + فعال ⇒ کامل
      const domain = st.domain ?? (effective ? "ALL" : null);
      const state: EffectivePermissionState = {
        id: def.id,
        title: def.title,
        group: def.group,
        groupTitle: PERMISSION_GROUP_LABEL[def.group],
        description: def.description,
        effective,
        baseEffective: st.effective,
        override: o
          ? { enabled: o.enabled, reason: o.reason, at: o.updatedAt.getTime() }
          : null,
        domain,
        domainLabel: domain ? DOMAIN_LABEL[domain] : null,
        domainLockedReason: st.domainLockedReason,
        lockedOn: st.kind === "locked_on",
      };
      states.push(state);
      if (o?.enabled) overrideCount++;
      if (!effective || !domain) continue;
      permissions.push({
        id: def.id,
        title: def.title,
        group: def.group,
        groupTitle: PERMISSION_GROUP_LABEL[def.group],
        description: def.description,
        domain,
        domainLabel: DOMAIN_LABEL[domain],
        lockedOn: state.lockedOn,
      });
    }
  }

  return {
    user: { id: user.id, name: user.name, roleTitle: user.roleTitle, isActive: user.isActive ?? true },
    role: known ? role : null,
    roleLabel: known ? ROLE_LABEL[role as BaseRole] : null,
    permissions,
    states,
    overrideCount,
    constraints,
    pending: PENDING_CAPABILITIES,
  };
}

// ─────────────────────────── ارزیابی روی رکورد مشخص ───────────────────────────

export interface RecordCheckInput {
  permissionId: string;
  meetingId?: string;
  assignmentId?: string;
}

export interface RecordCheckResult {
  allowed: boolean;
  reason?: string;
  domain?: string | null;
  domainLabel?: string | null;
}

/**
 * تفکیک «مجوز کلی» از «مجوز روی رکورد خاص»:
 *   ابتدا مجوز نقش، سپس همان قواعد مالکیت/رابطهٔ scope.ts روی رکورد واقعی.
 */
export async function checkOnRecord(
  user: { id: string; name: string; userRole: string; isActive?: boolean },
  input: RecordCheckInput,
): Promise<RecordCheckResult> {
  const { assertPermission } = await import("../../access");
  let decision: RecordCheckResult;
  try {
    const d = await assertPermission(user, input.permissionId);
    decision = { allowed: true, domain: d.domain ?? null, domainLabel: d.domainLabel ?? null };
  } catch (error) {
    return { allowed: false, reason: error instanceof ApiError ? error.message : "دسترسی مجاز نیست" };
  }

  try {
    if (input.meetingId) {
      const meeting = await prisma.meeting.findUnique({
        where: { id: input.meetingId },
        select: {
          id: true,
          createdById: true,
          owners: { select: { userId: true } },
          participants: { select: { userId: true } },
          required: { select: { userId: true } },
        },
      });
      if (!meeting) return { allowed: false, reason: "رویداد یافت نشد" };
      const mode = input.permissionId === "meetings.read" ? "view" : "manage";
      assertMeetingAccess(meeting, user, mode);
    }
    if (input.assignmentId) {
      if (input.permissionId === "extensions.request") {
        const a = await prisma.assignment.findUnique({
          where: { id: input.assignmentId },
          select: { id: true, mainDgId: true, executors: { select: { userId: true } } },
        });
        if (!a) return { allowed: false, reason: "تکلیف یافت نشد" };
        assertExtensionRequester(a, user);
      } else if (input.permissionId === "extensions.approve" || input.permissionId === "extensions.reject") {
        // گیت مجوز extensions.approve/reject پیش‌تر با assertPermission ارزیابی شده است
      } else if (input.permissionId.startsWith("responses.")) {
        const a = await prisma.assignment.findUnique({
          where: { id: input.assignmentId },
          select: { id: true, mainDgId: true, executors: { select: { userId: true } } },
        });
        if (!a) return { allowed: false, reason: "تکلیف یافت نشد" };
        assertCanActOnAssignment(a, user);
      } else {
        await assertAssignmentVisible(input.assignmentId, user);
      }
    }
  } catch (error) {
    return {
      allowed: false,
      reason: error instanceof ApiError ? error.message : "این رکورد به شما مربوط نیست",
      domain: decision.domain ?? null,
      domainLabel: decision.domainLabel ?? null,
    };
  }

  return decision;
}

