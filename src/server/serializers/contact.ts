// ---------------- مخاطبین / واحدها / پیامک ----------------

import type { Contact } from "@prisma/client";

export function serializeContact(c: Contact) {
  return {
    id: c.id,
    name: c.name,
    mobile: c.mobile,
    position: c.position,
    org: c.org,
    notes: c.notes,
    createdAt: c.createdAt.getTime(),
  };
}
