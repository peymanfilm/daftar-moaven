import type { ActorInfo } from "./common";
import { dateUTCToKey } from "../date";

type FollowUpRow = {
  id: string;
  assignmentId: string;
  note: string;
  progress: number | null;
  dueDate: Date | null;
  createdAt: Date;
  createdBy?: ActorInfo;
};

export function serializeFollowUp(f: FollowUpRow) {
  return {
    id: f.id,
    note: f.note,
    progress: f.progress ?? null,
    dueDateKey: f.dueDate ? dateUTCToKey(f.dueDate) : null,
    createdAt: f.createdAt.getTime(),
    createdByName: f.createdBy?.name ?? null,
    createdByRole: f.createdBy?.roleTitle ?? null,
  };
}
