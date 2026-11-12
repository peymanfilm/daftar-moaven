// GET /api/sms/device/agent — دانلود اسکریپت عامل گوشی (Termux) با پیکربندی آماده
// آدرس سرور و توکن دستگاه داخل اسکریپت جای‌گذاری می‌شود (نقش دفتر).

import { handler, ApiError } from "@/server/http";
import { NextResponse } from "next/server";
import { requireUser } from "@/server/auth";
import { assertPermission } from "@/server/access";
import { getOrCreateSmsDeviceToken } from "@/server/sms";
import { buildDeviceAgentScript } from "@/server/device-agent";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const GET = handler(async (req: Request): Promise<NextResponse> => {
  await assertPermission(await requireUser(), "settings.manage");

  const token = await getOrCreateSmsDeviceToken();
  const url = new URL(req.url);
  const proto = req.headers.get("x-forwarded-proto") ?? url.protocol.replace(":", "");
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host") ?? url.host;
  const base = `${proto}://${host}`;

  const script = buildDeviceAgentScript(base, token);
  return new NextResponse(script, {
    status: 200,
    headers: {
      "content-type": "text/x-shellscript; charset=utf-8",
      "content-disposition": 'attachment; filename="sms-device-agent.sh"',
      "cache-control": "no-store",
    },
  });
});
