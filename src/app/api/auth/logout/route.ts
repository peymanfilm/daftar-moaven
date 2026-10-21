// POST /api/auth/logout — پایان نشست جاری

import { handler, ok } from "@/server/http";
import { destroySession } from "@/server/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const POST = handler(async () => {
  await destroySession();
  return ok({ loggedOut: true });
});
