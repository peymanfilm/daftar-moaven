// POST /api/assignments/:id/ack — ثبت رؤیت/رد یک مخاطب ابلاغیه
//urers خودِ مخاطب یا دبیرخانه (رئیس/مسئول دفتر) مجاز به ثبت است

import { handler, ok, parseBody } from "@/server/http";
import { circularAckSchema } from "@/server/validators";
import { ackCircular } from "@/server/services/assignments";
import { requireUser } from "@/server/auth";
import { assertPermission } from "@/server/access";
import { serializeAssignment } from "@/server/serializers";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const POST = handler(async (req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const user = await requireUser();
  await assertPermission(user, "responses.create");
  const { id } = await params;
  const input = await parseBody(req, circularAckSchema);
  const assignment = await ackCircular(id, input, user);
  if (!assignment) throw new Error("تکلیف یافت نشد");
  return ok({ assignment: serializeAssignment(assignment) });
});
