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

// ---------------------------------------------------------------------------
// NODE_ENV اجباری production
// ---------------------------------------------------------------------------
// اگر NODE_ENV روی development (یا هر مقدار غیراستاندارد) باشد، Next هشدار
// «non-standard NODE_ENV» می‌دهد و بیلد با workerهای ناسازگار اجرا می‌شود؛
// نتیجهٔ واقعیِ آن در static export این است که صفحات خودکار Next
// (`_global-error` و `_not-found`) با خطای
// «Cannot read properties of null (reading 'useContext')» prerender نمی‌شوند و
// کل build استاتیک — یعنی مبنای APK اندروید — شکست می‌خورد.
// این مقدار به‌صورت صریح اینجا ست می‌شود تا بیلد مستقل از شل کاربر باشد.
const buildEnv = {
  ...process.env,
  NODE_ENV: "production",
  STATIC_EXPORT: "1",
  NEXT_PUBLIC_API_BASE: apiBase,
};

console.log(`[build-static] شروع بیلد استاتیک — API: ${apiBase}`);
if (process.env.NODE_ENV && process.env.NODE_ENV !== "production") {
  console.log(
    `[build-static] توجه: NODE_ENV محیط «${process.env.NODE_ENV}» بود؛ برای بیلد به production تغییر کرد.`,
  );
}

const result = spawnSync(
  process.execPath,
  ["--max-old-space-size=2048", "./node_modules/next/dist/bin/next", "build"],
  {
    stdio: "inherit",
    env: buildEnv,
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
