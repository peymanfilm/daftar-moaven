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

/** نقش‌هایی که دید سازمانی کامل دارند (معاون و مسئول دفتر) */
export const OFFICE_ROLES = ["boss", "secretary"] as const;

/** تصمیم‌گیرندهٔ تمدید — فقط معاون */
export const EXTENSION_DECIDER_ROLE = "boss";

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
      // مجری اصلی
      { mainDgId: user.id },
      // رونوشت (تکلیف مشترک)
      { cc: { some: { userId: user.id } } },
      // مخاطب ابلاغیهٔ داخلی
      { memoDoc: { recipients: { some: { personId: user.id, isInternal: true } } } },
    ],
  };
}

/** آیا کاربر می‌تواند پیشرفت/پایان این تکلیف را ثبت کند؟ (مجری اصلی یا دفتر) */
export function canActOnAssignment(
  assignment: { mainDgId: string },
  user: Viewer,
): boolean {
  return isOffice(user.userRole) || assignment.mainDgId === user.id;
}

export function assertCanActOnAssignment(
  assignment: { mainDgId: string },
  user: Viewer,
): void {
  if (!canActOnAssignment(assignment, user)) {
    throw ApiError.forbidden("فقط مجری اصلی این تکلیف می‌تواند پاسخ ثبت کند");
  }
}

/** درخواست تمدید فقط توسط مجری اصلیِ همان تکلیف */
export function assertExtensionRequester(
  assignment: { mainDgId: string },
  user: Viewer,
): void {
  if (assignment.mainDgId !== user.id) {
    throw ApiError.forbidden("درخواست تمدید فقط برای تکلیف اختصاص‌یافته به خودتان مجاز است");
  }
}

/** تصمیم تمدید فقط با معاون است — مسئول دفتر حق تأیید/رد ندارد */
export function assertExtensionDecider(user: Viewer): void {
  if (user.userRole !== EXTENSION_DECIDER_ROLE) {
    throw ApiError.forbidden("تصمیم دربارهٔ تمدید فقط برای معاون مجاز است");
  }
}

/** تصمیم‌های دبیرخانه (اختتام، خاتمه، بازگشایی) برای معاون و مسئول دفتر */
export function assertOfficeDecision(user: Viewer): void {
  if (!isOffice(user.userRole)) {
    throw ApiError.forbidden("این تصمیم فقط برای معاون یا مسئول دفتر مجاز است");
  }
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
 * ماسک پاسخ مجری اصلی برای غیر-دفتری‌هایی که خودِ مجری نیستند (رونوشت/مخاطب ابلاغیه):
 * اشتراک در تکلیف یا جلسه، مجوز مشاهدهٔ پاسخ دیگران نیست. پاسخ مستقل به‌ازای هر
 * مدیرکل در مدل فعلی وجود ندارد (محدودیت ساختاری ثبت شده) — حداقلِ کاری که باید
 * انجام شود این است که مقدار پاسخِ مجری اصلی به دیگران نمایش داده نشود.
 */
export function maskResponseForViewer<T extends { progress: number; lastAction: string; mainDgId: string }>(
  dto: T,
  viewer?: Viewer | null,
): T {
  if (!viewer || isOffice(viewer.userRole) || dto.mainDgId === viewer.id) return dto;
  return { ...dto, progress: 0, lastAction: "" };
}
