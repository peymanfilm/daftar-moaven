// GET /api/contacts/google/callback — بازگشت OAuth گوگل

import { NextResponse } from "next/server";
import { handleCallback, isGoogleConfigured } from "@/server/services/google-contacts";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request): Promise<NextResponse> {
  const url = new URL(req.url);
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const error = url.searchParams.get("error");

  if (!isGoogleConfigured()) {
    return NextResponse.redirect(new URL("/admin?contactsGoogle=not-configured", url.origin));
  }
  if (error || !code || !state) {
    return NextResponse.redirect(new URL("/admin?contactsGoogle=failed", url.origin));
  }

  try {
    await handleCallback(code, state, url.origin);
    return NextResponse.redirect(new URL("/admin?contactsGoogle=connected", url.origin));
  } catch {
    return NextResponse.redirect(new URL("/admin?contactsGoogle=failed", url.origin));
  }
}
