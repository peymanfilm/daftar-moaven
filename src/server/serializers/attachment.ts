// ---------------- پیوست/مستند و پیگیری ----------------

import type { ActorInfo } from "./common";

type AttachmentRow = {
  id: string;
  assignmentId: string;
  kind: "link" | "reference";
  title: string;
  url: string | null;
  refNo: string | null;
  note: string | null;
  createdAt: Date;
  createdBy?: ActorInfo;
};

export function serializeAttachment(a: AttachmentRow) {
  return {
    id: a.id,
    kind: a.kind,
    title: a.title,
    url: a.url ?? null,
    refNo: a.refNo ?? null,
    note: a.note ?? null,
    createdAt: a.createdAt.getTime(),
    createdByName: a.createdBy?.name ?? null,
    createdByRole: a.createdBy?.roleTitle ?? null,
  };
}
