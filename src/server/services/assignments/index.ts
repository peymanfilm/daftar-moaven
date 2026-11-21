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

export {
  createAssignment,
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
  updateAssignment,
} from "./mutations";

export {
  ackCircular,
  addFollowUp,
  createAttachment,
  deleteAttachment,
  isStakeholder,
  listAttachments,
  listFollowUps,
  setRecipientAction,
  updateMemoPlanSteps,
} from "./records";
