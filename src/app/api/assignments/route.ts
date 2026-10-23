// GET  /api/assignments — فهرست تکالیف با فیلتر
// POST /api/assignments — ثبت و ابلاغ دستور جدید

import { handler, ok, parseBody, parseQuery } from "@/server/http";
import { assignmentListQuerySchema, createAssignmentSchema } from "@/server/validators";
import { createAssignment, listAssignments } from "@/server/services/assignments";
import { requireUser } from "@/server/auth";
import { serializeAssignment } from "@/server/serializers";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const GET = handler(async (req: Request) => {
  await requireUser();
  const filter = parseQuery(req, assignmentListQuerySchema);
  const assignments = await listAssignments(filter);
  return ok({ assignments: assignments.map(serializeAssignment) });
});

export const POST = handler(async (req: Request) => {
  const user = await requireUser();
  const input = await parseBody(req, createAssignmentSchema);
  const assignment = await createAssignment(input, user.id);
  return ok({ assignment: serializeAssignment(assignment) }, 201);
});
