// GET  /api/meetings/templates — فهرست الگوهای رویداد پرتکرار (کتابخانهٔ مشترک)
// POST /api/meetings/templates — ساخت الگوی جدید (از فرم یا از روی رویداد قبلی)

import { handler, ok, parseBody } from "@/server/http";
import { meetingTemplateCreateSchema } from "@/server/validators";
import { createTemplate, listTemplates } from "@/server/services/meeting-templates";
import { requireUser } from "@/server/auth";
import { assertPermission } from "@/server/access";
import { serializeTemplate } from "@/server/serializers";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const GET = handler(async (req: Request) => {
  const user = await requireUser();
  await assertPermission(user, "meetings.read");
  const q = new URL(req.url).searchParams.get("q") ?? undefined;
  const templates = await listTemplates(q);
  return ok({ templates: templates.map((t) => serializeTemplate(t)) });
});

export const POST = handler(async (req: Request) => {
  const user = await requireUser();
  await assertPermission(user, "meetings.update");
  const input = await parseBody(req, meetingTemplateCreateSchema);
  const template = await createTemplate(input, user);
  return ok({ template: serializeTemplate(template) }, 201);
});
