// GET  /api/contacts/google — وضعیت اتصال (پیکربندی/اتصال)
// POST /api/contacts/google — اقدامات: connect-url | preview | disconnect
//
// فقط با رضایت صریح کاربر و پیکربندی سرور فعال می‌شود؛ همگام‌سازی دائمی وجود ندارد.

import { handler, ok } from "@/server/http";
import { requireUser } from "@/server/auth";
import { assertPermission } from "@/server/access";
import {
  buildAuthUrl,
  disconnect,
  fetchGoogleContacts,
  googleNotConfiguredError,
  isGoogleConfigured,
  isConnected,
} from "@/server/services/google-contacts";
import { z } from "zod";
import { ApiError, parseBody } from "@/server/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const GET = handler(async () => {
  await requireUser();
  return ok({
    configured: isGoogleConfigured(),
    connected: isGoogleConfigured() ? await isConnected() : false,
    notConfiguredMessage: isGoogleConfigured() ? null : googleNotConfiguredError(),
  });
});

const actionSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("connect-url"), origin: z.string().url() }),
  z.object({ action: z.literal("preview") }),
  z.object({ action: z.literal("disconnect") }),
]);

export const POST = handler(async (req: Request) => {
  // اتصال/قطع اتصال فقط توسط دفتر (مدیریت مرجع سازمانی)
  const user = await requireUser();
  await assertPermission(user, "settings.manage");
  const body = await parseBody(req, actionSchema);

  if (body.action === "connect-url") {
    if (!isGoogleConfigured()) throw ApiError.badRequest(googleNotConfiguredError());
    return ok({ url: await buildAuthUrl(body.origin) });
  }
  if (body.action === "preview") {
    if (!isGoogleConfigured()) throw ApiError.badRequest(googleNotConfiguredError());
    if (!(await isConnected())) throw ApiError.badRequest("ابتدا به حساب گوگل متصل شوید");
    const items = await fetchGoogleContacts();
    return ok({ items, count: items.length });
  }
  await disconnect();
  return ok({ disconnected: true });
});
