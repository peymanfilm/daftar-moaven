import type { OrgUnit } from "@prisma/client";

export function serializeOrgUnit(u: OrgUnit) {
  return {
    id: u.id,
    name: u.name,
    isActive: u.isActive,
  };
}
