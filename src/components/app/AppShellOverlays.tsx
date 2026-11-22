"use client";

// لایهٔ صفحات تمام‌صفحه روی پوسته — استخراج‌شده از MainApp (بدون تغییر رفتار)

import type { DocType } from "@/lib/types";
import { CreateMeetingScreen } from "./CreateMeetingScreen";
import { MeetingDetailScreen } from "./MeetingDetailScreen";
import { NewAssignmentOverlay } from "@/components/assignments/NewAssignmentOverlay";
import { AssignmentDetailOverlay } from "@/components/assignments/AssignmentDetailOverlay";
import type { Overlay } from "./app-shell-routing";

export function OverlayLayer({
  overlay,
  setOverlay,
  openEditAssignment,
}: {
  overlay: Overlay;
  setOverlay: (o: Overlay) => void;
  openEditAssignment: (id: string) => void;
}) {
  return (
    <>
      {overlay?.kind === "create" && (
        <div className="absolute inset-0 z-40 bg-cbg">
          <CreateMeetingScreen
            editId={overlay.editId}
            initialMissionId={overlay.missionId}
            fromId={overlay.fromId}
            onDone={() => setOverlay(null)}
          />
        </div>
      )}
      {overlay?.kind === "detail" && (
        <div className="absolute inset-0 z-40 bg-cbg">
          <MeetingDetailScreen
            meetingId={overlay.meetingId}
            onDone={() => setOverlay(null)}
            onEdit={(id) => setOverlay({ kind: "create", editId: id })}
            onDuplicate={(id) => setOverlay({ kind: "create", fromId: id })}
          />
        </div>
      )}
      {overlay?.kind === "assignment-new" && (
        <div className="absolute inset-0 z-40 bg-cbg">
          <NewAssignmentOverlay editId={overlay.editId} initialDocType={overlay.docType as DocType | undefined} onDone={() => setOverlay(null)} />
        </div>
      )}
      {overlay?.kind === "assignment-detail" && (
        <div className="absolute inset-0 z-40 bg-cbg">
          <AssignmentDetailOverlay
            assignmentId={overlay.assignmentId}
            onEditAssignment={openEditAssignment}
            onDone={() => setOverlay(null)}
          />
        </div>
      )}
    </>
  );
}
