"use client";

// دیالوگ‌های تب تکالیف — ایجاد/ویرایش تکلیف، ورود از اکسل، منوی اقدام‌ها،
// دیالوگ اقدام چرخهٔ کارتابل و جزئیات تکلیف. از AssignmentsTab به‌صورت
// مکانیکی منتقل شده است (شناسه‌ها دست‌نخورده).

import type { Dispatch, SetStateAction } from "react";
import type { Assignment, DocType } from "@/lib/types";
import type { ServerUser } from "@/lib/endpoints";
import { AdminDialog } from "../ui";
import {
  AssignmentDetailDialog,
  CreateAssignmentDialog,
  AssignmentActionDialog,
  ActionsMenuDialog,
  type ActionKind,
} from "../assignments";
import { AssignmentImportWorkspace } from "@/components/shared/AssignmentImportWorkspace";

export function AssignmentsTabDialogs({
  me,
  users,
  docType,
  createOpen,
  setCreateOpen,
  importOpen,
  setImportOpen,
  menuTarget,
  setMenuTarget,
  action,
  setAction,
  editTarget,
  setEditTarget,
  detailId,
  detail,
  closeDetail,
  reload,
  openEdit,
}: {
  me: ServerUser;
  users: ServerUser[];
  docType: DocType | "";
  createOpen: boolean;
  setCreateOpen: Dispatch<SetStateAction<boolean>>;
  importOpen: boolean;
  setImportOpen: Dispatch<SetStateAction<boolean>>;
  menuTarget: Assignment | null;
  setMenuTarget: Dispatch<SetStateAction<Assignment | null>>;
  action: { a: Assignment; kind: ActionKind } | null;
  setAction: Dispatch<SetStateAction<{ a: Assignment; kind: ActionKind } | null>>;
  editTarget: Assignment | null;
  setEditTarget: Dispatch<SetStateAction<Assignment | null>>;
  detailId: string | null;
  detail: Assignment | null;
  closeDetail: () => void;
  reload: () => Promise<void>;
  openEdit: (a: Assignment) => Promise<void>;
}) {
  return (
    <>
      {createOpen && (
        <CreateAssignmentDialog
          users={users}
          onClose={() => setCreateOpen(false)}
          onDone={() => {
            setCreateOpen(false);
            void reload();
          }}
        />
      )}

      {importOpen && (
        <AdminDialog open onClose={() => setImportOpen(false)} title="ورود تکالیف از اکسل" wide>
          <AssignmentImportWorkspace initialType={docType || undefined} actorId={me.id} onDone={() => void reload()} />
        </AdminDialog>
      )}

      {menuTarget && (
        <ActionsMenuDialog
          a={menuTarget}
          actions={menuTarget.actions}
          onClose={() => setMenuTarget(null)}
          onPick={(kind) => {
            setMenuTarget(null);
            setAction({ a: menuTarget, kind });
          }}
        />
      )}

      {action && (
        <AssignmentActionDialog
          action={action}
          onClose={() => setAction(null)}
          onDone={() => {
            setAction(null);
            void reload();
          }}
        />
      )}

      {editTarget && (
        <CreateAssignmentDialog
          users={users}
          editing={editTarget}
          onClose={() => setEditTarget(null)}
          onDone={() => {
            setEditTarget(null);
            void reload();
          }}
        />
      )}

      {detailId && detail && (
        <AssignmentDetailDialog
          a={detail}
          users={users}
          onClose={closeDetail}
          onEdit={(a) => {
            closeDetail();
            void openEdit(a);
          }}
          onOpenActions={(a) => {
            closeDetail();
            setMenuTarget(a);
          }}
        />
      )}
    </>
  );
}
