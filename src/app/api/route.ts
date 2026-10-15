import { NextResponse } from "next/server";

// برای سازگاری با خروجی استاتیک (STATIC_EXPORT=1 برای WebView اندروید) — پاسخ ثابت است
export const dynamic = "force-static";

export async function GET() {
  return NextResponse.json({ message: "Hello, world!" });
}