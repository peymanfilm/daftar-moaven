// منطق دامنهٔ تکالیف — چرخهٔ کامل اقدام، جدا از لایهٔ HTTP
// پوشهٔ assignments: تفکیک فایل services/assignments.ts بر اساس شیت «طرح تقسیم»؛
// این فایل barrel است و همان سطح export قبلی را حفظ می‌کند تا مسیر
// «@/server/services/assignments» برای همهٔ مصرف‌کنندگان بدون تغییر بماند.

export { assignmentDetailInclude, assignmentInclude } from "./includes";
export type { AssignmentDetail } from "./includes";

export {
  assignmentFacets,
  getAssignment,
  getAssignmentDetail,
  listAssignments,
} from "./queries";
export type { AssignmentFacets } from "./queries";

// عملیات‌های نوشتن (mutations) بر اساس خانوادهٔ عملیات به فایل‌های خواهر تفکیک شد؛
// کنترل‌های دسترسی مشترک در mutations.shared.ts است و مسیر exportها تغییر نکرده است.
export { createAssignment, updateAssignment } from "./mutations.create";

export {
  deleteAssignment,
  recordProgress,
  requestExtension,
  resolveClosure,
  resolveExtension,
  reopenAssignment,
  sendReminder,
  setAssignmentMission,
  submitClosure,
  terminateAssignment,
} from "./mutations.lifecycle";

export { ackCircular, setRecipientAction } from "./mutations.recipients";

export {
  addFollowUp,
  createAttachment,
  deleteAttachment,
  isStakeholder,
  listAttachments,
  listFollowUps,
  updateMemoClauses,
  updateMemoPlanSteps,
} from "./mutations.docs";
