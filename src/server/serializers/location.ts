// ---------------- مکان ----------------

import type { Location } from "@prisma/client";

export function serializeLocation(l: Location) {
  return {
    id: l.id,
    name: l.name,
    kind: l.kind,
    capacity: l.capacity,
    isActive: l.isActive,
    sort: l.sort,
    createdAt: l.createdAt.getTime(),
  };
}
