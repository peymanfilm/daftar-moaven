// ============================================================================
// تزریق مجوزهای لازم اندروید در AndroidManifest — بخشی از زنجیرهٔ cap:sync
//
// پوشهٔ android/ در مخزن نگه داشته نمی‌شود (CI با `npx cap add android`
// می‌سازد)؛ پس مجوزهایی که افزونه‌ها خودشان اضافه نمی‌کنند باید بعد از
// ساخت پلتفرم به مانیفست تزریق شوند. این اسکریپت idempotent است — اجرای
// مکرر تغییر اضافه ایجاد نمی‌کند.
//
//   • READ_CONTACTS — انتخاب مهمانان بیرونی از دفترچهٔ گوشی
//     (@capacitor-community/contacts در DeviceContactsSheet)
//   • REQUEST_INSTALL_PACKAGES — نصب به‌روزرسانی از داخل خود اپ
//     (پلاگین محلی AppUpdater)
// ============================================================================

import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const manifestPath = resolve(root, "android/app/src/main/AndroidManifest.xml");

if (!existsSync(manifestPath)) {
  console.warn("[android-permissions] AndroidManifest پیدا نشد — پلتفرم اندروید ساخته نشده؟ رد شد.");
  process.exit(0);
}

const REQUIRED_PERMISSIONS = [
  "android.permission.READ_CONTACTS",
  "android.permission.WRITE_CONTACTS",
  "android.permission.REQUEST_INSTALL_PACKAGES",
];

let manifest = readFileSync(manifestPath, "utf8");
let changed = false;

for (const perm of REQUIRED_PERMISSIONS) {
  const tag = `<uses-permission android:name="${perm}" />`;
  if (manifest.includes(`android:name="${perm}"`)) continue;
  // درج درست پس از بازشدن <manifest ...> — پیش از اولین <application
  const insertAt = manifest.search(/<application[\s>]/);
  if (insertAt === -1) {
    console.error("[android-permissions] تگ <application> در مانیفست پیدا نشد — الگوی غیرمنتظره.");
    process.exit(1);
  }
  manifest = manifest.slice(0, insertAt) + `    ${tag}\n    ` + manifest.slice(insertAt);
  changed = true;
  console.log(`[android-permissions] اضافه شد: ${perm}`);
}

if (changed) {
  writeFileSync(manifestPath, manifest, "utf8");
  console.log("[android-permissions] مانیفست به‌روزرسانی شد.");
} else {
  console.log("[android-permissions] همهٔ مجوزها از قبل موجود بودند.");
}
