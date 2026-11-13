// GET  /api/notifs — فهرست اعلان‌ها از دید کاربر جاری
// POST /api/notifs — ثبت اعلان سراسری (فقط رئیس/مسئول دفتر)

import { handler, ok, parseBody, parseQuery } from "@/server/http";
import { createNotifSchema, notifListQuerySchema } from "@/server/validators";
import { createNotif, listNotifs } from "@/server/services/notifs";
import { requireUser } from "@/server/auth";
import { assertPermission } from "@/server/access";
import { serializeNotif } from "@/server/serializers";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const GET = handler(async (req: Request) => {
  const user = await requireUser();
  const filter = parseQuery(req, notifListQuerySchema);
  const notifs = await listNotifs(filter, user.id);
  return ok({ notifs: notifs.map((n) => serializeNotif(n, user.id)) });
});

export const POST = handler(async (req: Request) => {
  const user = await requireUser();
  await assertPermission(user, "settings.manage");
  const input = await parseBody(req, createNotifSchema);
  const notif = await createNotif({ ...input, authorId: user.id });
  return ok({ notif: serializeNotif({ ...notif, reads: [] }, user.id) }, 201);
});
