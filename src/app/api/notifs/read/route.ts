// POST /api/notifs/read — علامت‌زدن اعلان‌ها به‌عنوان خوانده‌شده
//   body: { ids: [...] }  → چند اعلان مشخص
//   body: { all: true }   → همهٔ اعلان‌ها

import { z } from "zod";
import { handler, ok, parseBody } from "@/server/http";
import { markAllNotifsRead, markNotifsRead } from "@/server/services/notifs";
import { requireUser } from "@/server/auth";
import { ids } from "@/server/validators";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const readBodySchema = z.union([
  z.object({ all: z.literal(true) }),
  z.object({ ids: ids.min(1) }),
]);

export const POST = handler(async (req: Request) => {
  const user = await requireUser();
  const body = await parseBody(req, readBodySchema);
  const count =
    "all" in body ? await markAllNotifsRead(user.id) : await markNotifsRead(user.id, body.ids);
  return ok({ marked: count });
});
