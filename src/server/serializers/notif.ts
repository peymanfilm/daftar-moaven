// ---------------- اعلان ----------------

import type { Notif, NotifRead } from "@prisma/client";

type NotifWithReads = Notif & { reads: NotifRead[] };

/** اعلان از دید یک کاربر مشخص (read به‌ازای هر کاربر) */
export function serializeNotif(n: NotifWithReads, userId: string) {
  return {
    id: n.id,
    kind: n.kind,
    title: n.title,
    body: n.body,
    at: n.at.getTime(),
    read: n.reads.some((r) => r.userId === userId),
  };
}
