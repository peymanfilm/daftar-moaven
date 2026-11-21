import type { Prisma } from "@prisma/client";

/** روابطی که همیشه همراه تکلیف برگردانده می‌شوند */
export const assignmentInclude = {
  // نام رونوشت‌خوان زمان ثبت — برای حفظ سابقه حتی پس از حذف نرمِ کاربر
  cc: { include: { user: { select: { name: true, roleTitle: true } } } },
  // مجریان چندگانه با نام/سمت زمان ثبت — ترتیب انتخاب با order حفظ می‌شود
  executors: {
    orderBy: { order: "asc" as const },
    include: { user: { select: { id: true, name: true, roleTitle: true } } },
  },
  extRequest: true,
  noteDoc: true,
  verbalDoc: true,
  councilDoc: true,
  memoDoc: { include: { recipients: true } },
  createdBy: { select: { id: true, name: true, roleTitle: true } },
  // مجری نخست زمان ثبت/ارجاع — مرجع پایدار با «شخص»، نه با «مدیرِ فعلیِ اداره کل»
  mainDg: { select: { id: true, name: true, roleTitle: true } },
} satisfies Prisma.AssignmentInclude;

/** روابط + تاریخچهٔ رویدادها (فقط برای صفحهٔ جزئیات) */
export const assignmentDetailInclude = {
  ...assignmentInclude,
  events: {
    orderBy: { at: "desc" },
    include: { actor: { select: { id: true, name: true, roleTitle: true, userRole: true } } },
  },
} satisfies Prisma.AssignmentInclude;

export type AssignmentDetail = Prisma.AssignmentGetPayload<{
  include: typeof assignmentDetailInclude;
}>;

export type AssignmentWithRelations = Prisma.AssignmentGetPayload<{ include: typeof assignmentInclude }>;
