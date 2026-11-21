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
  ackCircular,
  addFollowUp,
  createAssignment,
  createAttachment,
  deleteAssignment,
  deleteAttachment,
  isStakeholder,
  listAttachments,
  listFollowUps,
  recordProgress,
  requestExtension,
  resolveClosure,
  resolveExtension,
  reopenAssignment,
  sendReminder,
  setAssignmentMission,
  setRecipientAction,
  submitClosure,
  terminateAssignment,
  updateAssignment,
  updateMemoPlanSteps,
} from "./mutations";
