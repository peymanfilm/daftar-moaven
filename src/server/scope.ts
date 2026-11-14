// دامنهٔ دید و مجوزها — منبع واحد قواعد دسترسی
//
// نقش‌های نهایی:
//   boss      → معاون (عنوان «رئیس» هم همان مجوزها را دارد)
//   secretary → مسئول دفتر
//   director  → مدیرکل
//
// قاعدهٔ کلی: معاون و مسئول دفتر دید سازمانی دارند؛ مدیرکل فقط کار خودش را
// می‌بیند و فقط چیزی را مدیریت می‌کند که خودش ساخته یا به او اختصاص یافته است.

import type { Prisma } from "@prisma/client";
import { ApiError } from "./http";

/** نقش‌هایی که دید سازمانی کامل دارند (معاون و مسئول دفتر) — مبنای دامنهٔ داده؛ گیت مجوز جداگانه است */
export const OFFICE_ROLES = ["boss", "secretary"] as const;

export type Viewer = { id: string; userRole: string };

export function isOffice(role: string): boolean {
  return (OFFICE_ROLES as readonly string[]).includes(role);
}

/** سازگاری با فراخوانی‌های قبلی */
export const seesEverything = isOffice;
export const canManage = isOffice;

// ─────────────────────────── رویدادها ───────────────────────────

export function meetingVisibility(user: Viewer): Prisma.MeetingWhereInput {
  if (isOffice(user.userRole)) return {};
  return {
    OR: [
      { createdById: user.id },
      { owners: { some: { userId: user.id } } },
      { participants: { some: { userId: user.id } } },
      { required: { some: { userId: user.id } } },
    ],
  };
}

/** گردانندهٔ رویداد (owners) — فقط برای نمایش، نه مجوز مدیریت */
export function isMeetingOwner(
  meeting: { owners: { userId: string }[] },
  user: Viewer,
): boolean {
  return meeting.owners.some((o) => o.userId === user.id);
}

/** نسخهٔ غیرپرتابی قاعدهٔ manage رویداد — برای allowed_actions سمت UI */
export function canManageMeetingRecord(
  meeting: { createdById?: string | null; owners: { userId: string }[] },
  user: Viewer,
): boolean {
  return isOffice(user.userRole) || meeting.createdById === user.id;
}

/** دعوت‌شدهٔ رویداد (سازنده/گرداننده/شرکت‌کننده/مخاطب‌الزامی) — مبنای پاسخ‌دادن به دعوت */
export function isMeetingInvitee(
  meeting: {
    createdById?: string | null;
    owners: { userId: string }[];
    participants: { userId: string }[];
    required: { userId: string }[];
  },
  user: Viewer,
): boolean {
  return (
    isOffice(user.userRole) ||
    meeting.createdById === user.id ||
    isMeetingOwner(meeting, user) ||
    meeting.participants.some((p) => p.userId === user.id) ||
    meeting.required.some((r) => r.userId === user.id)
  );
}

/**
 * کنترل دسترسی رویداد:
 *   view   → دفتر، سازنده، گرداننده، مهمان یا دعوت‌شده
 *   manage → دفتر یا **سازنده**؛ شرکت‌کننده بودن مجوز مدیریت نیست
 */
export function assertMeetingAccess(
  meeting: {
    createdById?: string | null;
    owners: { userId: string }[];
    participants: { userId: string }[];
    required: { userId: string }[];
  },
  user: Viewer,
  mode: "view" | "manage" = "view",
): void {
  if (isOffice(user.userRole)) return;

  const isCreator = meeting.createdById === user.id;
  if (mode === "manage") {
    if (!isCreator) {
      throw ApiError.forbidden("فقط سازندهٔ رویداد یا دفتر می‌تواند آن را تغییر دهد");
    }
    return;
  }

  const involved =
    isCreator ||
    isMeetingOwner(meeting, user) ||
    meeting.participants.some((p) => p.userId === user.id) ||
    meeting.required.some((r) => r.userId === user.id);
  if (!involved) throw ApiError.forbidden("این رویداد به شما مربوط نیست");
}

// ─────────────────────────── تکالیف ───────────────────────────

/** تکالیفی که کاربر مجاز به دیدنشان است */
export function assignmentVisibility(user: Viewer): Prisma.AssignmentWhereInput {
  if (isOffice(user.userRole)) return {};
  return {
    OR: [
      // مجری نخست (سازگاری با ستون قدیمی)
      { mainDgId: user.id },
      // هر یک از مجریان چندگانه
      { executors: { some: { userId: user.id } } },
      // رونوشت (تکلیف مشترک)
      { cc: { some: { userId: user.id } } },
      // مخاطب ابلاغیهٔ داخلی
      { memoDoc: { recipients: { some: { personId: user.id, isInternal: true } } } },
    ],
  };
}

/** آیا این کاربر جزو مجریانِ تکلیف است؟ (مجری نخست + مجریان چندگانه) */
export function isExecutorOf(
  assignment: { mainDgId: string; executors?: { userId: string }[] },
  user: Viewer,
): boolean {
  return assignment.mainDgId === user.id || Boolean(assignment.executors?.some((e) => e.userId === user.id));
}

/** آیا کاربر می‌تواند پیشرفت/پایان این تکلیف را ثبت کند؟ (هر یک از مجریان یا دفتر) */
export function canActOnAssignment(
  assignment: { mainDgId: string; executors?: { userId: string }[] },
  user: Viewer,
): boolean {
  return isOffice(user.userRole) || isExecutorOf(assignment, user);
}

export function assertCanActOnAssignment(
  assignment: { mainDgId: string; executors?: { userId: string }[] },
  user: Viewer,
): void {
  if (!canActOnAssignment(assignment, user)) {
    throw ApiError.forbidden("فقط مجریِ این تکلیف می‌تواند پاسخ ثبت کند");
  }
}

/** درخواست تمدید فقط توسط یکی از مجریانِ همان تکلیف */
export function assertExtensionRequester(
  assignment: { mainDgId: string; executors?: { userId: string }[] },
  user: Viewer,
): void {
  if (!isExecutorOf(assignment, user)) {
    throw ApiError.forbidden("درخواست تمدید فقط برای تکلیف اختصاص‌یافته به خودتان مجاز است");
  }
}

/** تصمیم تمدید فقط با دارندهٔ مجوز extensions.approve — گیت مجوز در مسیر فراخوانی اعمال می‌شود */

/**
 * تصمیم‌های دبیرخانه‌ای (حذف فیزیکی رویداد و مانند آن) — مجوز مرتبط باید با
 * دامنهٔ کامل دارا باشد؛ مجوزِ دامنه‌دارِ محدود (مثل حذف رویداد ساختهٔ خود مدیرکل)
 * کافی نیست. گیت مجوز + دامنه از کاتالوگ و اورراید کاربر ارزیابی می‌شود.
 */
export async function assertOfficeDecision(user: Viewer, permissionId: string): Promise<void> {
  const { hasFullDomain } = await import("./access");
  if (await hasFullDomain(user, permissionId)) return;
  throw ApiError.forbidden("این تصمیم فقط برای معاون یا مسئول دفتر مجاز است");
}

/** بررسی دسترسی به یک تکلیف مشخص — ۴۰۳ در صورت بی‌ربط بودن */
export async function assertAssignmentVisible(id: string, user: Viewer): Promise<void> {
  if (isOffice(user.userRole)) return;
  const { prisma } = await import("@/lib/db");
  const count = await prisma.assignment.count({
    where: { AND: [{ id }, assignmentVisibility(user)] },
  });
  if (!count) throw ApiError.forbidden("این تکلیف به شما مربوط نیست");
}

/**
 * ماسک پاسخ برای غیر-دفتری‌هایی که خود جزو مجریان نیستند (رونوشت/مخاطب ابلاغیه):
 * اشتراک در تکلیف یا جلسه، مجوز مشاهدهٔ پاسخ دیگران نیست. پاسخ مستقل به‌ازای هر
 * مجری در مدل فعلی وجود ندارد (محدودیت ساختاری ثبت شده) — حداقلِ کاری که باید
 * انجام شود این است که مقدار پاسخِ مجریان به دیگران نمایش داده نشود.
 */
export function maskResponseForViewer<
  T extends { progress: number; lastAction: string; mainDgId: string; mainDgIds?: string[] },
>(dto: T, viewer?: Viewer | null): T {
  if (
    !viewer ||
    isOffice(viewer.userRole) ||
    dto.mainDgId === viewer.id ||
    Boolean(dto.mainDgIds?.includes(viewer.id))
  ) {
    return dto;
  }
  return { ...dto, progress: 0, lastAction: "" };
}
