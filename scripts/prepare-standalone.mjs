// آماده‌سازی خروجی standalone برای اجرا در پروداکشن
//
// Next.js در حالت `output: "standalone"` پوشه‌های `public/` و `.next/static`
// را خودش داخل `.next/standalone` کپی نمی‌کند؛ در نتیجه `node .next/standalone/server.js`
// بدون این‌ها فونت‌ها، آواتارها و فایل‌های JS/CSS را ۴۰۴ می‌دهد.
// این اسکریپت هر دو را کپی می‌کند. اگر خروجی standalone نبود (مثلاً بیلد
// استاتیک اندروید با STATIC_EXPORT=1) بی‌صدا رد می‌شود.

import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

const root = process.cwd();
const standalone = join(root, ".next", "standalone");

if (!existsSync(standalone)) {
  console.log("[prepare-standalone] خروجی standalone وجود ندارد — رد شد (بیلد استاتیک/Capacitor).");
  process.exit(0);
}

const jobs = [
  { from: join(root, "public"), to: join(standalone, "public") },
  { from: join(root, ".next", "static"), to: join(standalone, ".next", "static") },
  { from: join(root, "prisma"), to: join(standalone, "prisma") },
];

let copied = 0;
for (const { from, to } of jobs) {
  if (!existsSync(from)) {
    console.warn(`[prepare-standalone] پیدا نشد و رد شد: ${from}`);
    continue;
  }
  rmSync(to, { recursive: true, force: true });
  mkdirSync(dirname(to), { recursive: true });
  cpSync(from, to, { recursive: true });
  copied += 1;
  console.log(`[prepare-standalone] کپی شد: ${from} → ${to}`);
}

// بازنویسی اسکریپت start در package.json خروجی standalone تا فرمان prisma
// از طریق node (نه PATH) اجرا شود و مسیر سرور نسبت به پوشهٔ standalone باشد.
const standalonePkgPath = join(standalone, "package.json");
if (existsSync(standalonePkgPath)) {
  try {
    const pkg = JSON.parse(readFileSync(standalonePkgPath, "utf8"));
    pkg.scripts = pkg.scripts || {};
    pkg.scripts.start =
      "node ../../node_modules/prisma/build/index.js migrate deploy && node server.js";
    writeFileSync(standalonePkgPath, JSON.stringify(pkg, null, 2) + "\n");
    console.log("[prepare-standalone] اسکریپت start در package.json standalone بازنویسی شد.");
  } catch (err) {
    console.warn("[prepare-standalone] بازنویسی package.json ناموفق:", err?.message || err);
  }
}

console.log(
  copied > 0
    ? "[prepare-standalone] آماده است — اجرا: node .next/standalone/server.js"
    : "[prepare-standalone] چیزی برای کپی نبود.",
);
