// ساخت خروجی استاتیک وب برای WebView اندروید (Capacitor)
//
// با STATIC_EXPORT=1، فایل next.config.ts خروجی `export` می‌دهد و پوشهٔ `out/`
// ساخته می‌شود؛ همان چیزی که Capacitor داخل APK می‌گذارد.
// نسخهٔ اندروید route محلی ندارد و به سرور واقعی (NEXT_PUBLIC_API_BASE) وصل می‌شود،
// پس آدرس API باید در زمان بیلد داخل بسته پخته شود.
//
// استفاده: npm run build:static

import { spawnSync } from "node:child_process";
import { existsSync, rmSync } from "node:fs";
import { join } from "node:path";

const root = process.cwd();
const outDir = join(root, "out");

// آدرس API: از محیط خوانده می‌شود؛ پیش‌فرض دامنهٔ پروداکشن پروژه
const apiBase =
  (process.env.NEXT_PUBLIC_API_BASE ?? "").trim() || "https://ghestet.ir";

// خروجی قبلی پاک شود تا فایل کهنه داخل APK نرود
if (existsSync(outDir)) {
  rmSync(outDir, { recursive: true, force: true });
}

console.log(`[build-static] شروع بیلد استاتیک — API: ${apiBase}`);

const result = spawnSync(
  process.execPath,
  ["--max-old-space-size=2048", "./node_modules/next/dist/bin/next", "build"],
  {
    stdio: "inherit",
    env: {
      ...process.env,
      STATIC_EXPORT: "1",
      NEXT_PUBLIC_API_BASE: apiBase,
    },
  },
);

if (result.status !== 0) {
  console.error("[build-static] بیلد استاتیک شکست خورد.");
  process.exit(result.status ?? 1);
}

if (!existsSync(join(outDir, "index.html"))) {
  console.error("[build-static] پوشهٔ out/index.html ساخته نشد — خروجی استاتیک ناقص است.");
  process.exit(1);
}

console.log("[build-static] خروجی استاتیک آماده است: out/");
