// GET  /api/assignments — فهرست تکالیف با فیلتر
// POST /api/assignments — ثبت و ابلاغ دستور جدید

import { handler, ok, parseBody, parseQuery } from "@/server/http";
import { assignmentListQuerySchema, createAssignmentSchema } from "@/server/validators";
import { createAssignment, listAssignments } from "@/server/services/assignments";
import { requireUser } from "@/server/auth";
import { assertPermission } from "@/server/access";
import { maskResponseForViewer } from "@/server/scope";
import { serializeAssignment } from "@/server/serializers";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const GET = handler(async (req: Request) => {
  const user = await requireUser();
  await assertPermission(user, "assignments.read");
  const q = parseQuery(req, assignmentListQuerySchema);
  const assignments = await listAssignments({
    status: q.status,
    mainDgId: q.mainDgId,
    missionId: q.missionId,
    includeArchived: q.includeArchived,
    docType: q.docType,
    importance: q.importance,
    q: q.q,
    fromKey: q.from,
    toKey: q.to,
    unit: q.unit,
    overdue: q.overdue,
    dueSoon: q.dueSoon,
    sort: q.sort,
  }, user);
  // پاسخ مجری اصلی برای غیر-دفتری‌های غیرمجری ماسک می‌شود (پاسخ دیگران محرمانه است)
  return ok({ assignments: assignments.map((a) => maskResponseForViewer(serializeAssignment(a), user)) });
});

export const POST = handler(async (req: Request) => {
  // ایجاد/ابلاغ تکلیف فقط برای معاون و مسئول دفتر است
  const user = await requireUser();
  await assertPermission(user, "assignments.create");
  const input = await parseBody(req, createAssignmentSchema);
  const assignment = await createAssignment(input, user.id);
  return ok({ assignment: serializeAssignment(assignment) }, 201);
});
