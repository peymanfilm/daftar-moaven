// ساخت آیکون‌های برنامهٔ اندروید از لوگوی کارساز
//
// پوشهٔ android/ در مخزن نگه داشته نمی‌شود و در CI با `cap add android` از نو
// ساخته می‌شود؛ در نتیجه آیکون پیش‌فرض Capacitor داخل APK می‌رفت. این اسکریپت
// آیکون‌های همهٔ چگالی‌ها را از public/icon-512.png (آیکون کامل) و لوگوی
// برداری (لایهٔ رویی آیکون تطبیقی) می‌سازد.
//
// اگر پلتفرم اندروید یا کتابخانهٔ sharp نبود، بی‌صدا رد می‌شود.

import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const root = process.cwd();
const res = join(root, "android", "app", "src", "main", "res");

if (!existsSync(res)) {
  console.log("[android-app-icons] پلتفرم اندروید وجود ندارد — رد شد.");
  process.exit(0);
}

let sharp;
try {
  sharp = (await import("sharp")).default;
} catch {
  console.log("[android-app-icons] sharp نصب نیست — رد شد (آیکون پیش‌فرض باقی می‌ماند).");
  process.exit(0);
}

const source = join(root, "public", "icon-512.png");
if (!existsSync(source)) {
  console.log("[android-app-icons] public/icon-512.png پیدا نشد — رد شد.");
  process.exit(0);
}

/** لایهٔ رویی آیکون تطبیقی: فقط نشان سفید، بدون پس‌زمینه (۱۰۸dp با ناحیهٔ امن ۷۲dp) */
const foregroundSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 108 108" width="108" height="108">
  <g transform="translate(6.5 11.4) scale(0.38)" fill="none" stroke="#FFFFFF" stroke-width="34" stroke-linecap="round" stroke-linejoin="round">
    <path d="M200 52 L132 140 Q128 172 154 172 L62 172" />
    <path d="M50 114 L58 126 L78 98" stroke-width="30" />
  </g>
</svg>`;

const densities = [
  { dir: "mipmap-mdpi", launcher: 48, foreground: 108 },
  { dir: "mipmap-hdpi", launcher: 72, foreground: 162 },
  { dir: "mipmap-xhdpi", launcher: 96, foreground: 216 },
  { dir: "mipmap-xxhdpi", launcher: 144, foreground: 324 },
  { dir: "mipmap-xxxhdpi", launcher: 192, foreground: 432 },
];

/** ماسک دایره‌ای برای آیکون گرد */
function circleMask(size) {
  return Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}"><circle cx="${size / 2}" cy="${size / 2}" r="${size / 2}" fill="#fff"/></svg>`,
  );
}

let written = 0;
for (const d of densities) {
  const dir = join(res, d.dir);
  mkdirSync(dir, { recursive: true });

  // آیکون کامل (اندروید ۷ و پایین‌تر)
  await sharp(source)
    .resize(d.launcher, d.launcher, { fit: "cover" })
    .png()
    .toFile(join(dir, "ic_launcher.png"));
  written += 1;

  // آیکون گرد
  const round = await sharp(source)
    .resize(d.launcher, d.launcher, { fit: "cover" })
    .composite([{ input: circleMask(d.launcher), blend: "dest-in" }])
    .png()
    .toBuffer();
  writeFileSync(join(dir, "ic_launcher_round.png"), round);
  written += 1;

  // لایهٔ رویی آیکون تطبیقی (اندروید ۸+)
  await sharp(Buffer.from(foregroundSvg))
    .resize(d.foreground, d.foreground)
    .png()
    .toFile(join(dir, "ic_launcher_foreground.png"));
  written += 1;
}

// رنگ پس‌زمینهٔ آیکون تطبیقی = رنگ برند
const valuesDir = join(res, "values");
mkdirSync(valuesDir, { recursive: true });
writeFileSync(
  join(valuesDir, "ic_launcher_background.xml"),
  `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <color name="ic_launcher_background">#2F7DF6</color>
</resources>
`,
  "utf8",
);

console.log(`[android-app-icons] ${written} فایل آیکون ساخته شد.`);
