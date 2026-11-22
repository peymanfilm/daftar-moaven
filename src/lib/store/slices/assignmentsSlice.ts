// اسلایس تکالیف — از store.ts جدا شده (طرح تقسیم، ردیف ۲۰)
import { toast } from "sonner";
import {
  ackCircular,
  createAssignment as apiCreateAssignment,
  reopenAssignment as apiReopenAssignment,
  terminateAssignment as apiTerminateAssignment,
  recordAssignmentProgress,
  requestAssignmentExtension,
  resolveAssignmentClosure,
  resolveAssignmentExtension,
  sendAssignmentReminder,
  submitAssignmentClosure,
  updateAssignment,
} from "../../endpoints";
import { replaceById, reportError } from "./helpers";
import type { Assignment } from "../../types";
import type { AppSliceCreator, AssignmentsSliceState } from "./types";

export const createAssignmentsSlice: AppSliceCreator<AssignmentsSliceState> = (set, get) => ({
  assignments: [],

      // -----------------------------------------------------------------
      // تکالیف
      // -----------------------------------------------------------------

      addAssignment: async (input) => {
        try {
          const created = await apiCreateAssignment(input);
          // سرور هنوز اطلاعات اختصاصی ابلاغیه/دستور شفاهی را ذخیره نمی‌کند؛
          // روی پاسخ برگشتی برمی‌گردانیم تا صفحات اختصاصی همان رویداد ببینند.
          const merged: Assignment = {
            ...created,
            ...(input.circular ? { circular: input.circular } : {}),
            ...(input.verbal ? { verbal: input.verbal } : {}),
          };
          set((s) => ({ assignments: [merged, ...s.assignments], lastSyncAt: Date.now() }));
        } catch (error) {
          reportError(error, set);
        }
      },

      editAssignment: async (id, input) => {
        // به‌روزرسانی خوش‌بینانهٔ محلی + تلاش برای همگام‌سازی روی سرور
        const patch = {
          docType: input.docType,
          letterNo: input.letterNo,
          regDateKey: input.regDateKey,
          title: input.title,
          // مجریان چندگانه — mainDgId همچنان «مجری نخست» برای سازگاری ردیف‌ها
          mainDgId: input.mainDgIds[0] ?? "",
          mainDgIds: input.mainDgIds,
          ccDgIds: input.ccDgIds,
          importance: input.importance,
          deadlineDateKey: input.deadlineDateKey,
          deadlineMin: input.deadlineMin,
          expectedAction: input.expectedAction,
          ...(input.followUpDateKey ? { followUpDateKey: input.followUpDateKey, followUpLabel: input.followUpLabel } : {}),
          ...(input.docContext ? { docContext: input.docContext } : {}),
          ...(input.orderMin !== undefined ? { orderMin: input.orderMin } : {}),
          ...(input.corr ? { corr: input.corr } : {}),
          ...(input.council ? { council: input.council } : {}),
          ...(input.circular ? { circular: input.circular } : {}),
          ...(input.verbal ? { verbal: input.verbal } : {}),
          updatedAt: Date.now(),
        };
        set((s) => ({
          assignments: s.assignments.map((a) => (a.id === id ? { ...a, ...patch } : a)),
        }));
        try {
          const updated = await updateAssignment(id, input);
          set((s) => ({ assignments: replaceById(s.assignments, updated), lastSyncAt: Date.now() }));
        } catch (error) {
          // اگر سرور هنوز endpoint نداشت، حذف نکنیم؛ خوش‌بینانه محلی می‌ماند
          reportError(error, set);

        }
      },

      acknowledgeCircular: async (id, personId, note) => {
        set((s) => ({
          assignments: s.assignments.map((a) =>
            a.id === id && a.circular
              ? {
                  ...a,
                  circular: {
                    ...a.circular,
                    recipients: a.circular.recipients.map((r) =>
                      r.personId === personId
                        ? { ...r, ackStatus: "acknowledged" as const, acknowledgedAt: Date.now(), ackNote: note ?? r.ackNote }
                        : r,
                    ),
                  },
                }
              : a,
          ),
        }));
        try {
          const updated = await ackCircular(id, { personId, ackStatus: "acknowledged", note: note ?? null });
          set((s) => ({ assignments: replaceById(s.assignments, updated), lastSyncAt: Date.now() }));
        } catch (error) {
          reportError(error, set);
        }
      },

      unacknowledgeCircular: async (id, personId) => {
        set((s) => ({
          assignments: s.assignments.map((a) =>
            a.id === id && a.circular
              ? {
                  ...a,
                  circular: {
                    ...a.circular,
                    recipients: a.circular.recipients.map((r) =>
                      r.personId === personId
                        ? { ...r, ackStatus: "not_acknowledged" as const, acknowledgedAt: undefined, ackNote: undefined }
                        : r,
                    ),
                  },
                }
              : a,
          ),
        }));
        try {
          const updated = await ackCircular(id, { personId, ackStatus: "not_acknowledged", note: null });
          set((s) => ({ assignments: replaceById(s.assignments, updated), lastSyncAt: Date.now() }));
        } catch (error) {
          reportError(error, set);
        }
      },

      updateAssignmentProgress: async (id, progress, lastAction) => {
        const before = get().assignments.find((a) => a.id === id);
        set((s) => ({
          assignments: s.assignments.map((a) =>
            a.id === id
              ? {
                  ...a,
                  progress,
                  lastAction,
                  updatedAt: Date.now(),
                  status: progress >= 100 ? "awaiting_closure" : a.status,
                }
              : a,
          ),
        }));
        try {
          const updated = await recordAssignmentProgress(id, progress, lastAction);
          set((s) => ({ assignments: replaceById(s.assignments, updated), lastSyncAt: Date.now() }));
        } catch (error) {
          if (before) set((s) => ({ assignments: replaceById(s.assignments, before) }));
          reportError(error, set);
        }
      },

      requestExtension: async (id, req) => {
        try {
          const updated = await requestAssignmentExtension(id, req);
          set((s) => ({ assignments: replaceById(s.assignments, updated), lastSyncAt: Date.now() }));
        } catch (error) {
          reportError(error, set);
        }
      },

      resolveExtension: async (id, approve) => {
        try {
          const updated = await resolveAssignmentExtension(id, approve);
          set((s) => ({ assignments: replaceById(s.assignments, updated), lastSyncAt: Date.now() }));
          toast.success(approve ? "تمدید تایید شد" : "درخواست تمدید رد شد");
        } catch (error) {
          reportError(error, set);
        }
      },

      submitClosure: async (id) => {
        try {
          const updated = await submitAssignmentClosure(id);
          set((s) => ({ assignments: replaceById(s.assignments, updated), lastSyncAt: Date.now() }));
        } catch (error) {
          reportError(error, set);
        }
      },

      resolveClosure: async (id, approve, defectNote) => {
        try {
          const updated = await resolveAssignmentClosure(id, approve, defectNote);
          set((s) => ({ assignments: replaceById(s.assignments, updated), lastSyncAt: Date.now() }));
          toast.success(approve ? "تکلیف بایگانی شد" : "اختتام رد شد و نقص ثبت گردید");
        } catch (error) {
          reportError(error, set);
        }
      },

      terminateAssignment: async (id) => {
        try {
          const updated = await apiTerminateAssignment(id);
          set((s) => ({ assignments: replaceById(s.assignments, updated), lastSyncAt: Date.now() }));
        } catch (error) {
          reportError(error, set);
        }
      },

      reopenAssignment: async (id) => {
        try {
          const updated = await apiReopenAssignment(id);
          set((s) => ({ assignments: replaceById(s.assignments, updated), lastSyncAt: Date.now() }));
        } catch (error) {
          reportError(error, set);
        }
      },

      sendReminder: async (id) => {
        try {
          const updated = await sendAssignmentReminder(id);
          set((s) => ({ assignments: replaceById(s.assignments, updated), lastSyncAt: Date.now() }));
        } catch (error) {
          reportError(error, set);
        }
      },
});

