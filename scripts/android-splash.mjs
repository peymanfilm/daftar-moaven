// ساخت تصاویر اسپلش اندروید
//
// styles.xml به `@drawable/splash` ارجاع می‌دهد. فایل‌های splash.png در
// .gitignore ریشه نادیده گرفته می‌شوند و در مخزن نیستند؛ در نتیجه بیلد CI با
// خطای «resource drawable/splash not found» می‌شکست. این اسکریپت همهٔ
// اندازه‌ها را از لوگوی برند می‌سازد تا بیلد به فایل‌های ذخیره‌نشده وابسته نباشد.
//
// اگر پلتفرم اندروید یا sharp نبود، بی‌صدا رد می‌شود.

import { existsSync, mkdirSync } from "node:fs";
import { join } from "node:path";

const root = process.cwd();
const res = join(root, "android", "app", "src", "main", "res");

if (!existsSync(res)) {
  console.log("[android-splash] پلتفرم اندروید وجود ندارد — رد شد.");
  process.exit(0);
}

let sharp;
try {
  sharp = (await import("sharp")).default;
} catch {
  console.log("[android-splash] sharp نصب نیست — رد شد.");
  process.exit(0);
}

const logoSource = join(root, "public", "icon-512.png");
if (!existsSync(logoSource)) {
  console.log("[android-splash] public/icon-512.png پیدا نشد — رد شد.");
  process.exit(0);
}

/** رنگ پس‌زمینهٔ اسپلش — هم‌رنگ توکن --bg در تم تاریک */
const BACKGROUND = { r: 4, g: 13, b: 29, alpha: 1 };

const sizes = {
  mdpi: { port: [320, 480], land: [480, 320] },
  hdpi: { port: [480, 800], land: [800, 480] },
  xhdpi: { port: [720, 1280], land: [1280, 720] },
  xxhdpi: { port: [960, 1600], land: [1600, 960] },
  xxxhdpi: { port: [1280, 1920], land: [1920, 1280] },
};

/** یک تصویر اسپلش با لوگوی وسط‌چین */
async function makeSplash(width, height, file) {
  const logoSize = Math.round(Math.min(width, height) * 0.32);
  const logo = await sharp(logoSource)
    .resize(logoSize, logoSize, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .png()
    .toBuffer();

  mkdirSync(join(file, ".."), { recursive: true });
  await sharp({ create: { width, height, channels: 4, background: BACKGROUND } })
    .composite([{ input: logo, gravity: "center" }])
    .png()
    .toFile(file);
}

let count = 0;
for (const [density, dims] of Object.entries(sizes)) {
  const portDir = join(res, `drawable-port-${density}`);
  const landDir = join(res, `drawable-land-${density}`);
  await makeSplash(dims.port[0], dims.port[1], join(portDir, "splash.png"));
  await makeSplash(dims.land[0], dims.land[1], join(landDir, "splash.png"));
  count += 2;
}

// نسخهٔ پیش‌فرض و نسخهٔ شب (برای دستگاه‌هایی که پوشهٔ چگالی را انتخاب نمی‌کنند)
await makeSplash(480, 800, join(res, "drawable", "splash.png"));
await makeSplash(480, 800, join(res, "drawable-night", "splash.png"));
count += 2;

console.log(`[android-splash] ${count} تصویر اسپلش ساخته شد.`);
