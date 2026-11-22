// ناحیهٔ ماتریس و مجوزهای نقش — از access.ts جدا شده (طرح تقسیم، ردیف ۲۱)
import { prisma } from "@/lib/db";
import {
  DOMAIN_LABEL,
  PERMISSIONS,
  PERMISSION_GROUP_LABEL,
  ROLE_LABEL,
  permissionState,
  type BaseRole,
  type PermissionStateInfo,
} from "../../permissions";

// ─────────────────────────── ماتریس و مجوزهای نقش ───────────────────────────

export interface AccessOverview {
  version: number;
  roles: { role: BaseRole; label: string; userCount: number }[];
  groups: { key: string; title: string; order: number }[];
  permissions: {
    id: string;
    group: string;
    groupTitle: string;
    title: string;
    description: string;
  }[];
  /** نقش → مجوز → وضعیت (روشن/خاموش/قفل) + دامنه + دلیل */
  matrix: Record<
    string,
    Record<
      string,
      {
        kind: PermissionStateInfo["kind"];
        effective: boolean;
        domain: string | null;
        domainLabel: string | null;
        domainLockedReason?: string;
        reason?: string;
      }
    >
  >;
  /** شمار کاربران فعال هر نقش — برای «تعداد کاربران تحت تأثیر» پیش از ذخیره */
  affectedCounts: Record<string, number>;
}

export async function getAccessOverview(): Promise<AccessOverview> {
  const [rows, state, users] = await Promise.all([
    prisma.rolePermission.findMany(),
    prisma.accessState.findUnique({ where: { id: "singleton" } }),
    prisma.user.groupBy({ by: ["userRole"], where: { isActive: true, deletedAt: null }, _count: { _all: true } }),
  ]);
  const rowMap = new Map(rows.map((r) => [`${r.role}:${r.permissionId}`, r.enabled]));
  const counts: Record<string, number> = {};
  for (const u of users) counts[u.userRole] = u._count._all;

  const baseRoles: BaseRole[] = ["boss", "secretary", "director"];
  const matrix: AccessOverview["matrix"] = {};
  for (const role of baseRoles) {
    matrix[role] = {};
    for (const def of PERMISSIONS) {
      const st = permissionState(role, def, rowMap.get(`${role}:${def.id}`));
      // fallback دامنه: اگر کاتالوگ برای این نقش دامنه‌ای تعریف نکرده باشد و
      // مجوز فعال باشد، دامنهٔ کامل (ALL) نمایش و اعمال می‌شود
      const domain = st.domain ?? (st.effective ? "ALL" : null);
      matrix[role][def.id] = {
        kind: st.kind,
        effective: st.effective,
        domain,
        domainLabel: domain ? DOMAIN_LABEL[domain] : null,
        domainLockedReason: st.domainLockedReason,
        reason: st.reason,
      };
    }
  }

  return {
    version: state?.version ?? 1,
    roles: baseRoles.map((role) => ({ role, label: ROLE_LABEL[role], userCount: counts[role] ?? 0 })),
    groups: (Object.keys(PERMISSION_GROUP_LABEL) as (keyof typeof PERMISSION_GROUP_LABEL)[]).map((key, i) => ({
      key,
      title: PERMISSION_GROUP_LABEL[key],
      order: i,
    })),
    permissions: PERMISSIONS.map((def) => ({
      id: def.id,
      group: def.group,
      groupTitle: PERMISSION_GROUP_LABEL[def.group],
      title: def.title,
      description: def.description,
    })),
    matrix,
    affectedCounts: counts,
  };
}

