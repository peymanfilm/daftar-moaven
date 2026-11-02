// GET   /api/assignments/:id — جزئیات تکلیف همراه تاریخچهٔ رویدادها
// PATCH /api/assignments/:id — ویرایش فیلدهای تکلیف

import { handler, ok, parseBody } from "@/server/http";
import { getAssignmentDetail, updateAssignment } from "@/server/services/assignments";
import { updateAssignmentSchema } from "@/server/validators";
import { requireRole, requireUser } from "@/server/auth";
import { serializeAssignment, serializeAssignmentEvent } from "@/server/serializers";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }> };

export const GET = handler(async (_req: Request, { params }: Params) => {
  await requireUser();
  const { id } = await params;
  const assignment = await getAssignmentDetail(id);
  const { events, ...rest } = assignment;
  return ok({
    assignment: serializeAssignment(rest),
    events: events.map(serializeAssignmentEvent),
  });
});

export const PATCH = handler(async (req: Request, { params }: Params) => {
  // ویرایش فیلدهای تکلیف (موضوع، مجری، مهلت و …) اقدام دبیرخانه است.
  // پیش‌تر هر کاربر واردشده می‌توانست هر تکلیفی را ویرایش کند (نقص کنترل دسترسی).
  await requireRole("boss", "secretary");
  const { id } = await params;
  const patch = await parseBody(req, updateAssignmentSchema, { noUnknown: true });
  const { cc, followUpDate, missionId, docContext, orderMin, mainDgId, ...rest } = patch;
  return ok({ assignment: serializeAssignment(await updateAssignment(id, patch)) });
});
