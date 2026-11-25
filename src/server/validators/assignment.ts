// ---------------- تکالیف ----------------

import { z } from "zod";
import { dateKey, id, ids, minute } from "./common";

export const docTypeEnum = z.enum(["verbal", "note", "council", "memo"]);
export const importanceEnum = z.enum(["normal", "urgent", "critical"]);
export const memoAckStatusEnum = z.enum(["not_acknowledged", "acknowledged", "declined"]);

/** یک مخاطب ابلاغیه — برای مخاطب خارجی personId خالی و نام مستقل می‌آید */
export const circularRecipientSchema = z.object({
  personId: z.string(),
  name: z.string().nullish(),
  role: z.string().nullish(),
  ackStatus: memoAckStatusEnum,
});

/** یک مرحله از اجرای مصوبه */
export const councilStepSchema = z.object({
  id: z.string().max(60),
  title: z.string().trim().min(1, "عنوان مرحله لازم است").max(200),
  done: z.boolean().default(false),
});

/** یک بند ابلاغیه — بندهای مجزای یک ابلاغیه */
export const directiveClauseSchema = z.object({
  id: z.string().max(60),
  text: z.string().trim().min(2, "متن بند را وارد کنید").max(4000),
});

/** اطلاعات اختصاصی مصوبه (docType=council) */
export const councilInfoSchema = z.object({
  /** موضوع مصوبه — اگر پر شود عنوان تکلیف هم همین است؛ جدا از عنوان جلسه */
  subject: z.string().trim().max(400).optional(),
  text: z.string().trim().max(4000).default(""),
  adoptedDateKey: dateKey,
  authority: z.string().trim().max(200).default(""),
  /** ارتباط اختیاری با رویداد — ثبت مصوبه بدون رویداد ممکن است */
  meetingId: id.nullish(),
  /** نام طرح مرتبط — آزاد؛ طرح خارج از فهرست پروژه‌ها هم با تایپ آزاد ثبت می‌شود */
  planTitle: z.string().trim().max(200).optional(),
  steps: z.array(councilStepSchema).max(50).default([]),
  obstacles: z.string().trim().max(2000).nullish(),
  finalResult: z.string().trim().max(2000).nullish(),
});
/** اطلاعات اختصاصی مکاتبه (docType=note) — تاریخ‌ها در قالب dateKey شمسی */
export const corrInfoSchema = z.object({
  sender: z.string().trim().max(200).default(""),
  receiver: z.string().trim().max(200).default(""),
  corrKind: z.enum(["incoming", "outgoing", "internal"]),
  /** بدون نیاز به پاسخ، هرگز تأخیردار محسوب نمی‌شود */
  needsReply: z.boolean().default(false),
  replyNote: z.string().trim().max(1000).nullish(),
  replyDateKey: dateKey.nullish(),
});
/** اطلاعات اختصاصی ابلاغیه (docType=memo) — تاریخ‌ها در قالب dateKey شمسی */
export const circularInfoSchema = z.object({
  description: z.string().min(1),
  publishDateKey: dateKey,
  source: z.string().min(1),
  result: z.string().nullish(),
  completionDateKey: dateKey.nullish(),
  /** ابلاغیهٔ اطلاع‌رسانی (false) هرگز تأخیردار محسوب نمی‌شود */
  needsAction: z.boolean().default(true),
  /** ابلاغیه نیازمند تدوین/اجرای طرح است — طرح با مراحل (فازبندی) پیگیری می‌شود */
  planTitle: z.string().trim().max(200).optional(),
  steps: z.array(councilStepSchema).max(50).optional(),
  /** بندهای ابلاغیه — هر ابلاغیه می‌تواند چند بند مجزا داشته باشد (اختیاری) */
  clauses: z.array(directiveClauseSchema).max(50, "حداکثر ۵۰ بند در هر ابلاغیه مجاز است").optional(),
  recipients: z.array(circularRecipientSchema).default([]),
});

/** اطلاعات اختصاصی دستور شفاهی (docType=verbal) — تاریخ در قالب dateKey شمسی */
export const verbalInfoSchema = z.object({
  issuerLabel: z.string().min(1),
  issuerPersonId: id.nullish(),
  receiverLabel: z.string().min(1),
  receiverPersonId: id.nullish(),
  registrantPersonId: id.nullish(),
  issueDateKey: dateKey,
  issueTime: minute,
  executionResult: z.string().nullish(),
  completionDateKey: dateKey.nullish(),
});
export const assignmentStatusEnum = z.enum([
  "active",
  "awaiting_ext",
  "awaiting_closure",
  "archived",
]);

const assignmentShape = {
  docType: docTypeEnum,
  letterNo: z.string(),
  regDate: dateKey,
  title: z.string().min(2, "موضوع را وارد کنید"),
  /** مجریان — چندنفره (مدیرکل‌ها + دفتر)؛ برای سازگاری با APK قدیم، mainDgId تکی هم پذیرفته می‌شود */
  mainDgId: id.nullish(),
  mainDgIds: z.array(id).max(20, "حداکثر ۲۰ مجری قابل انتخاب است").optional(),
  cc: ids,
  importance: importanceEnum,
  deadlineDate: dateKey,
  deadlineMin: minute,
  expectedAction: z.string().min(2, "شرح اقدام مورد انتظار را وارد کنید"),
  missionId: id.nullish(),
  followUpDate: dateKey.nullish(),
  followUpLabel: z.string().nullish(),
  docContext: z.string().nullish(),
  orderMin: minute.nullish(),
  /** اطلاعات اختصاصی مکاتبه — فقط برای docType=note */
  corr: corrInfoSchema.nullish(),
  /** اطلاعات اختصاصی مصوبه — فقط برای docType=council */
  council: councilInfoSchema.nullish(),
  /** اطلاعات اختصاصی ابلاغیه — فقط برای docType=memo */
  circular: circularInfoSchema.nullish(),
  /** اطلاعات اختصاصی دستور شفاهی — فقط برای docType=verbal */
  verbal: verbalInfoSchema.nullish(),
};

export const createAssignmentSchema = z
  .object({
    ...assignmentShape,
    letterNo: assignmentShape.letterNo.default("—"),
    cc: assignmentShape.cc.default([]),
    importance: assignmentShape.importance.default("normal"),
  })
  .superRefine((val, ctx) => {
    // حداقل یک مجری — از mainDgIds چندنفره یا mainDgId تکی (APK قدیم)
    const ids = val.mainDgIds ?? (val.mainDgId ? [val.mainDgId] : []);
    if (ids.length === 0) {
      ctx.addIssue({ code: "custom", path: ["mainDgIds"], message: "حداقل یک مجری انتخاب کنید" });
    }
  });

/** ثبت اقدام یک مخاطب ابلاغیه — مستقل از رؤیت */
export const recipientActionSchema = z.object({
  personId: z.string().min(1),
  actionStatus: z.enum(["pending", "done"]),
  note: z.string().trim().max(500).nullish(),
});
/** رؤیت یک مخاطب ابلاغیه — ثبت توسط فرد یا دبیرخانه */
export const circularAckSchema = z.object({
  personId: z.string().min(1),
  ackStatus: memoAckStatusEnum,
  note: z.string().nullish(),
});

/** فیلترهای فهرست تکالیف (query string) */
export const assignmentListQuerySchema = z.object({
  status: assignmentStatusEnum.optional(),
  mainDgId: id.optional(),
  missionId: id.optional(),
  docType: docTypeEnum.optional(),
  importance: importanceEnum.optional(),
  /** جست‌وجوی متنی در موضوع/شماره/شرح اقدام/آخرین اقدام/نام مجری نخست/زمینهٔ سند — روی کل مجموعهٔ مجاز */
  q: z.string().trim().max(120).optional(),
  /** بازهٔ مهلت (شمسی dateKey) — شامل هر دو سر بازه */
  from: dateKey.optional(),
  to: dateKey.optional(),
  /** واحد سازمانی — همان عنوان سازمانی مسئول اصلی (roleTitle) */
  unit: z.string().trim().max(120).optional(),
  sort: z.enum(["deadline", "created", "priority", "title", "status", "progress"]).optional(),
  sortDir: z.enum(["asc", "desc"]).optional(),
  /** فقط موارد دارای تأخیر (فعال و مهلت گذشته) */
  overdue: z
    .union([z.literal("true"), z.literal("false")])
    .transform((v) => v === "true")
    .optional(),
  /** فقط موارد نزدیک به موعد (تا ۴۸ ساعت آینده) */
  dueSoon: z
    .union([z.literal("true"), z.literal("false")])
    .transform((v) => v === "true")
    .optional(),
  includeArchived: z
    .union([z.literal("true"), z.literal("false")])
    .transform((v) => v === "true")
    .optional(),
  /** صفحه‌بندی سمت سرور — فیلتر/مرتب‌سازی روی کل مجموعهٔ مجاز اعمال می‌شود، نه فقط صفحهٔ جاری */
  page: z.coerce.number().int().min(1).max(10_000).default(1),
  pageSize: z.coerce.number().int().min(1).max(200).default(50),
  /** شمارنده‌های کلی (وضعیت/اهمیت/تأخیر/نزدیک موعد) — فقط صفحهٔ اول درخواست می‌شود */
  includeFacets: z
    .union([z.literal("true"), z.literal("false")])
    .transform((v) => v === "true")
    .optional(),
});

/** افزودن پیوست/مستند مرجع به تکلیف (لینک یا ارجاع متنی — بدون آپلود فایل) */
export const attachmentCreateSchema = z
  .object({
    kind: z.enum(["link", "reference"]).default("reference"),
    title: z.string().trim().min(2, "عنوان مستند را وارد کنید").max(160),
    url: z.string().trim().url("آدرس معتبر نیست").max(600).nullish(),
    refNo: z.string().trim().max(120).nullish(),
    note: z.string().trim().max(400).nullish(),
  })
  .refine((v) => (v.kind === "link" ? !!v.url : !!v.refNo || !!v.url), {
    message: "برای پیوست لینکی، آدرس الزامی است",
    path: ["url"],
  });

/** ثبت پیگیری روی تکلیف */
export const followUpCreateSchema = z.object({
  note: z.string().trim().min(2, "متن پیگیری را وارد کنید").max(1000),
  progress: z.number().int().min(0).max(100).nullish(),
  dueDateKey: dateKey.nullish(),
});


/** پیوند/بازکردن پیوند تکلیف به ماموریت */
export const linkMissionSchema = z.object({
  missionId: id.nullable(),
});

export const progressSchema = z.object({
  progress: z.number().int().min(0).max(100),
  lastAction: z.string().min(1, "خلاصهٔ اقدام را وارد کنید"),
});

export const extRequestSchema = z.object({
  newDate: dateKey,
  newMin: minute,
  reason: z.string().min(3, "دلیل تمدید را وارد کنید"),
});

export const resolveExtensionSchema = z.object({ approve: z.boolean() });

export const resolveClosureSchema = z.object({
  approve: z.boolean(),
  defectNote: z.string().optional(),
});

/**
 * ویرایش تکلیف — همهٔ فیلدها اختیاری‌اند (PATCH واقعی).
 * کلاینت فرم کامل می‌فرستد، اما ثبت پاسخ یا تغییر موعد هم باید بدون ارسال کل
 * سند ممکن باشد؛ فیلدهای ارسال‌شده همان‌طور اعتبارسنجی می‌شوند.
 */
export const updateAssignmentSchema = z.object(assignmentShape).partial();
export type CreateAssignmentInput = z.infer<typeof createAssignmentSchema>;
export type UpdateAssignmentInput = z.infer<typeof updateAssignmentSchema>;

/** ویرایش طرح و مراحل (فازبندی) ابلاغیه — مجریان (مدیرکل‌ها) و دفتر روی تکلیف docType=memo */
export const memoPlanStepsSchema = z.object({
  planTitle: z.string().trim().max(200).default(""),
  steps: z.array(councilStepSchema).max(50).default([]),
});
export type MemoPlanStepsInput = z.infer<typeof memoPlanStepsSchema>;

/**
 * یک ابلاغیهٔ اداره‌کل‌محور — فرم «ثبت ابلاغیه» (وب) و ورود گروهی اکسل.
 * هر ابلاغیه متعلق به یک مالک (اداره کل یا دفتر) است و بندهای آن پویا ثبت می‌شوند؛
 * هر بند فقط سه فیلد دارد: موضوع ابلاغیه، شرح اقدام مورد انتظار، مهلت اقدام —
 * و به‌صورت یک تکلیف مستقل (docType=memo) با شناسهٔ جدا ثبت می‌شود.
 * تاریخ‌ها dateKey شمسی و بدون ساعت.
 */
export const memoDirectiveSchema = z.object({
  /** مالک ابلاغیه — شناسه کاربر مدیرکل یا دفتر؛ نخستین و الزامی‌ترین فیلد فرم */
  ownerId: id,
  /** تاریخ ابلاغ — شمسی، بدون ساعت؛ برای همهٔ بندهای ابلاغیه یکسان */
  publishDateKey: dateKey,
  /** بندهای ابلاغیه — حداقل یک بند؛ هر بند یک تکلیف مستقل می‌شود */
  clauses: z
    .array(
      z.object({
        /** موضوع ابلاغیه — عنوان تکلیفِ بند */
        subject: z.string().trim().min(2, "موضوع ابلاغیه را وارد کنید").max(400),
        /** شرح اقدام مورد انتظار */
        expectedAction: z.string().trim().min(2, "شرح اقدام مورد انتظار را وارد کنید").max(4000),
        /** مهلت اقدام — شمسی، بدون ساعت */
        deadlineDateKey: dateKey,
      }),
    )
    .min(1, "حداقل یک بند برای ابلاغیه وارد کنید")
    .max(50, "حداکثر ۵۰ بند در هر ابلاغیه مجاز است"),
});

/** ثبت گروهی ابلاغیه‌ها — هر عضو یک ابلاغیهٔ کامل است؛ همهٔ بندها در یک تراکنش */
export const memoDirectiveBatchSchema = z.object({
  directives: z
    .array(memoDirectiveSchema)
    .min(1, "حداقل یک ابلاغیه وارد کنید")
    .max(50, "حداکثر ۵۰ ابلاغیه در هر بار ثبت مجاز است"),
});

/** جایگزینی بندهای یک ابلاغیهٔ موجود — ویرایش بندها بدون بازنشانی رسید گیرندگان */
export const memoClausesSchema = z.object({
  clauses: z.array(directiveClauseSchema).max(50, "حداکثر ۵۰ بند در هر ابلاغیه مجاز است").default([]),
  /** به‌روزرسانی اختیاری تاریخ ابلاغ — هم‌زمان با ویرایش بندها */
  publishDateKey: dateKey.nullish(),
});
export type MemoDirectiveInput = z.infer<typeof memoDirectiveSchema>;
export type MemoClausesInput = z.infer<typeof memoClausesSchema>;
