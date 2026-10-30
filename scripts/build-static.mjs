// ساخت خروجی استاتیک وب برای WebView اندروید (Capacitor)
//
// چرا این اسکریپت؟ نوشتن `STATIC_EXPORT=1 next build` فقط در شل‌های bash کار
// می‌کند و در cmd/PowerShell ویندوز با خطای «STATIC_EXPORT is not recognized»
// شکست می‌خورد. اینجا متغیر در همان پروسه ست می‌شود تا روی همهٔ سیستم‌عامل‌ها
// یکسان کار کند.
//
// نکتهٔ مهم: آدرس سرور نسخهٔ اندروید در زمان همین بیلد از
// `NEXT_PUBLIC_API_BASE` خوانده و داخل باندل «پخت» می‌شود؛ پس قبل از اجرا
// مقدار آن در `.env` باید دامنهٔ پروداکشن باشد.

import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

const nextEntry = join(process.cwd(), "node_modules", "next", "dist", "bin", "next");

/** مقدار NEXT_PUBLIC_API_BASE را هم از محیط و هم از فایل .env می‌خواند (فقط برای هشدار) */
function apiBaseFromEnv(): string {
  if (process.env.NEXT_PUBLIC_API_BASE?.trim()) return process.env.NEXT_PUBLIC_API_BASE.trim();
  for (const file of [".env.local", ".env"]) {
    if (!existsSync(file)) continue;
    const line = readFileSync(file, "utf8")
      .split(/\r?\n/)
      .find((l) => l.trim().startsWith("NEXT_PUBLIC_API_BASE"));
    if (line) return line.split("=").slice(1).join("=").trim().replace(/^["']|["']$/g, "");
  }
  return "";
}

if (!apiBaseFromEnv()) {
  console.warn(
    "[build:static] هشدار: NEXT_PUBLIC_API_BASE خالی است؛ اپ اندروید آدرس سرور را نخواهد داشت.",
  );
}

const res = spawnSync(process.execPath, [nextEntry, "build"], {
  stdio: "inherit",
  env: { ...process.env, STATIC_EXPORT: "1" },
});

process.exit(res.status ?? 1);
