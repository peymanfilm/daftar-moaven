// کمکی‌ها و عملیات‌های حاشیه‌ای چرخهٔ تکلیف — جابه‌جایی‌شده از mutations.lifecycle.ts
// (فقط جابه‌جایی، بدون تغییر منطق؛ exportها از mutations.lifecycle.ts با همان نام دوباره صادر می‌شوند)
import { prisma } from "@/lib/db";
import { ApiError } from "../../http";
import { dateUTCToKey } from "../../date";
import { createNotif } from "../notifs";
import type { AuthUser } from "../../auth";
import { assignmentInclude } from "./includes";
import { getAssignment } from "./queries";
import { assertCanAct, assertDecisionMaker } from "./mutations.shared";

/** بازگشایی تکلیف بایگانی‌شده */
export async function reopenAssignment(id: string, user: AuthUser) {
  const current = await getAssignment(id);
  await assertDecisionMaker(user);
  if (current.status !== "archived") throw ApiError.badRequest("این تکلیف بایگانی نشده است");

  return prisma.assignment.update({
    where: { id },
    data: {
      status: "active",
      closedDate: null,
      finalApprover: null,
      delayDays: null,
      events: { create: { action: "reopen", detail: "بازگشایی و احیای تکلیف", actorId: user.id } },
    },
    include: assignmentInclude,
  });
}

/** ارسال تذکر پیگیری */
export async function sendReminder(id: string, user: AuthUser) {
  const current = await getAssignment(id);
  await assertDecisionMaker(user);
  if (current.status === "archived") throw ApiError.conflict("تکلیف بایگانی‌شده نیاز به تذکر ندارد");

  const updated = await prisma.assignment.update({
    where: { id },
    data: {
      remindersSent: { increment: 1 },
      events: { create: { action: "reminder", detail: "تذکر پیگیری ارسال شد", actorId: user.id } },
    },
    include: assignmentInclude,
  });

  await createNotif({
    kind: "reminder",
    title: "تذکر پیگیری",
    body: `تذکر پیگیری «${current.title}» ارسال شد.`,
    authorId: user.id,
  });

  return updated;
}

/** پیوند/بازکردن پیوند تکلیف به ماموریت */
export async function setAssignmentMission(
  id: string,
  missionId: string | null,
  user: AuthUser,
) {
  const current = await getAssignment(id);
  assertCanAct(current, user);
  return prisma.assignment.update({
    where: { id },
    data: {
      missionId,
      events: {
        create: {
          action: "mission_link",
          detail: missionId ? "پیوند به ماموریت" : "پیوند ماموریت باز شد",
          actorId: user.id,
        },
      },
    },
    include: assignmentInclude,
  });
}

/** حذف تکلیف — فقط دبیرخانه (معاون/مسئول دفتر). حذف سخت با cascade وابستگی‌ها؛
 *  سازوکار حذف نرم/بازیابی در مرحلهٔ مستقل بررسی می‌شود. */
export async function deleteAssignment(id: string): Promise<void> {
  await getAssignment(id);
  await prisma.assignment.delete({ where: { id } });
}

/** تاریخ یک ستون @db.Date را به dateKey شمسی تبدیل می‌کند (کمکی داخلی) */
export function dateKeyOf(date: Date): string {
  return dateUTCToKey(date) as string;
}
