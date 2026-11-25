// اعتبارسنجی ورودی همهٔ endpointها با zod — تنها مرجع قرارداد API

export { dateKey, minute, phone, username, id, ids } from "./common";
export { otpRequestSchema, loginSchema, otpLoginSchema } from "./auth";
export { userRoleEnum, createUserSchema, updateUserSchema, userListQuerySchema } from "./user";
export {
  assignableRoleEnum,
  rolePermissionPatchSchema,
  roleAssignSchema,
  accessUserListQuerySchema,
  auditQuerySchema,
  accessCheckSchema,
} from "./access";
export {
  locationKindEnum,
  createLocationSchema,
  updateLocationSchema,
  locationListQuerySchema,
} from "./location";
export {
  meetingTypeEnum,
  participantStatusEnum,
  participantRoleEnum,
  mealTypeEnum,
  guestInputSchema,
  recurrenceSchema,
  createMeetingSchema,
  updateMeetingSchema,
  cancelMeetingSchema,
  purgeMeetingSchema,
  participantResponseSchema,
  meetingListQuerySchema,
  templateParticipantSchema,
  meetingTemplateCreateSchema,
  templateTouchSchema,
} from "./meeting";
export {
  contactCreateSchema,
  contactUpdateSchema,
  contactImportSchema,
  contactListQuerySchema,
} from "./contact";
export { orgUnitCreateSchema } from "./org-unit";
export {
  smsInviteSchema,
  smsCancelNotifySchema,
  deviceReportSchema,
  deviceTokenActionSchema,
  smsPanelSettingsSchema,
  smsTestSchema,
  remindersSchema,
} from "./sms";
export {
  stopInput,
  createMissionSchema,
  updateMissionSchema,
  missionListQuerySchema,
} from "./mission";
export {
  docTypeEnum,
  importanceEnum,
  memoAckStatusEnum,
  circularRecipientSchema,
  councilStepSchema,
  councilInfoSchema,
  corrInfoSchema,
  circularInfoSchema,
  verbalInfoSchema,
  assignmentStatusEnum,
  createAssignmentSchema,
  updateAssignmentSchema,
  recipientActionSchema,
  circularAckSchema,
  assignmentListQuerySchema,
  attachmentCreateSchema,
  followUpCreateSchema,
  linkMissionSchema,
  progressSchema,
  extRequestSchema,
  resolveExtensionSchema,
  resolveClosureSchema,
  memoPlanStepsSchema,
  directiveClauseSchema,
  memoDirectiveSchema,
  memoDirectiveBatchSchema,
  memoClausesSchema,
} from "./assignment";
export { markReadSchema, notifListQuerySchema, createNotifSchema } from "./notif";
export { updateSettingsSchema } from "./settings";
export { appReleasePublishSchema } from "./app-release";

// ---------------- انواع استخراج‌شده ----------------

export type { LoginInput } from "./auth";
export type { CreateUserInput, UpdateUserInput } from "./user";
export type {
  GuestInput,
  MeetingTemplateCreateInput,
  CreateMeetingInput,
  UpdateMeetingInput,
} from "./meeting";
export type { ContactInput } from "./contact";
export type { CreateMissionInput, UpdateMissionInput } from "./mission";
export type {
  CreateAssignmentInput,
  UpdateAssignmentInput,
  MemoPlanStepsInput,
  MemoDirectiveInput,
  MemoClausesInput,
} from "./assignment";
export type { AppReleasePublishInput } from "./app-release";
