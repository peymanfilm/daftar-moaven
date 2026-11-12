// GET   /api/assignments/:id — جزئیات تکلیف همراه تاریخچهٔ رویدادها
// PATCH /api/assignments/:id — ویرایش فیلدهای تکلیف
// DELETE /api/assignments/:id — حذف تکلیف (فقط دبیرخانه)

import { handler, ok, parseBody } from "@/server/http";
import { deleteAssignment, getAssignmentDetail, updateAssignment } from "@/server/services/assignments";
import { updateAssignmentSchema } from "@/server/validators";
import { requireUser } from "@/server/auth";
import { assertPermission, computeAssignmentActions } from "@/server/access";
import { assertAssignmentVisible, maskResponseForViewer } from "@/server/scope";
import { serializeAssignment, serializeAssignmentEvent } from "@/server/serializers";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }> };

export const GET = handler(async (_req: Request, { params }: Params) => {
  const user = await requireUser();
  await assertPermission(user, "assignments.read");
  const { id } = await params;
  await assertAssignmentVisible(id, user);
  const assignment = await getAssignmentDetail(id);
  const { events, ...rest } = assignment;
  // مدیرکل فقط پاسخ خودش را می‌بیند؛ اقدامات دفتر (تمددید/اختتام/تذکر) برایش شفاف می‌ماند.
  const isOfficeUser = user.userRole === "boss" || user.userRole === "secretary";
  const visibleEvents = isOfficeUser
    ? events
    : events.filter(
        (e) =>
          e.actorId === null ||
          e.actorId === user.id ||
          (e.actor ? ["boss", "secretary"].includes(e.actor.userRole) : false),
      );
  return ok({
    assignment: {
      ...maskResponseForViewer(serializeAssignment(rest), user),
      actions: await computeAssignmentActions(user, rest),
    },
    events: visibleEvents.map(serializeAssignmentEvent),
  });
});

export const PATCH = handler(async (req: Request, { params }: Params) => {
  // ویرایش فیلدهای تکلیف (موضوع، مجری، مهلت و …) اقدام دبیرخانه است.
  // پیش‌تر هر کاربر واردشده می‌توانست هر تکلیفی را ویرایش کند (نقص کنترل دسترسی).
  const user = await requireUser();
  await assertPermission(user, "assignments.update");
  const { id } = await params;
  const patch = await parseBody(req, updateAssignmentSchema);
  const { cc, followUpDate, missionId, docContext, orderMin, mainDgId, ...rest } = patch;
  // ثبت‌کنندهٔ دستور شفاهی همیشه از نشست سرور گرفته می‌شود
  return ok({ assignment: serializeAssignment(await updateAssignment(id, patch, user.id)) });
});

export const DELETE = handler(async (_req: Request, { params }: Params) => {
  // حذف تکلیف فقط برای معاون و مسئول دفتر؛ مدیرکل حق حذف ندارد
  await assertPermission(await requireUser(), "assignments.delete");
  const { id } = await params;
  await deleteAssignment(id);
  return ok({ deleted: true });
});
