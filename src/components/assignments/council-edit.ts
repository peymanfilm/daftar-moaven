import { updateAssignment } from "@/lib/admin-api/assignments";
import type { Assignment } from "@/lib/types";

export async function updateCouncilFromSession(assignment: Assignment, sessionTitle: string, sessionDateKey: string, resolution: {
  subject: string;
  text: string;
  executors: string[];
  cc: string[];
  deadlineDate: string;
}) {
  const subject = resolution.subject.trim();
  const text = resolution.text.trim();
  await updateAssignment(assignment.id, {
    title: subject,
    docContext: sessionTitle.trim(),
    regDate: sessionDateKey,
    mainDgIds: resolution.executors,
    cc: resolution.cc,
    deadlineDate: resolution.deadlineDate,
    ...(assignment.followUpDateKey === assignment.deadlineDateKey ? { followUpDate: resolution.deadlineDate } : {}),
    expectedAction: text,
    council: {
      ...assignment.council,
      steps: assignment.council?.steps ?? [],
      subject,
      text,
      authority: sessionTitle.trim(),
      adoptedDateKey: sessionDateKey,
    },
  });
}
