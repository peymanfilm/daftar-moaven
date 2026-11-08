// تزریق تنظیمات امضای APK در پروژهٔ اندروید Capacitor
//
// قالب پیش‌فرض Capacitor هیچ signingConfig ندارد؛ در نتیجه `assembleRelease`
// یک APK «امضانشده» می‌سازد که روی گوشی نصب نمی‌شود. این اسکریپت
// android/keystore.properties را می‌خواند و بلوک امضا را در
// android/app/build.gradle تزریق می‌کند (idempotent — دوباره تزریق نمی‌کند).
//
// استفاده: node scripts/android-signing.mjs

import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const MARKER = "// KARSAZ_SIGNING";
const root = process.cwd();
const gradlePath = join(root, "android", "app", "build.gradle");
const propsPath = join(root, "android", "keystore.properties");

if (!existsSync(gradlePath) || !existsSync(propsPath)) {
  console.log("[android-signing] پلتفرم اندروید یا keystore.properties نیست — رد شد.");
  process.exit(0);
}

const props = {};
for (const line of readFileSync(propsPath, "utf8").split(/\r?\n/)) {
  const m = line.match(/^\s*([A-Za-z0-9_.]+)\s*=\s*(.*)\s*$/);
  if (m) props[m[1]] = m[2].trim();
}

for (const key of ["storeFile", "storePassword", "keyAlias", "keyPassword"]) {
  if (!props[key]) {
    console.error(`[android-signing] کلید ${key} در keystore.properties نیست.`);
    process.exit(1);
  }
}

let gradle = readFileSync(gradlePath, "utf8");

if (gradle.includes(MARKER)) {
  console.log("[android-signing] تنظیمات امضا از قبل تزریق شده است.");
  process.exit(0);
}

// فرار دادن کاراکترهای خاص رشتهٔ Groovy
const q = (v) => `"${v.replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"`;

const signingBlock = `    ${MARKER}
    signingConfigs {
        release {
            storeFile file(${q(props.storeFile)})
            storePassword ${q(props.storePassword)}
            keyAlias ${q(props.keyAlias)}
            keyPassword ${q(props.keyPassword)}
        }
    }
`;

const buildTypesIdx = gradle.indexOf("buildTypes {");
if (buildTypesIdx < 0) {
  console.error("[android-signing] بلوک buildTypes در build.gradle پیدا نشد.");
  process.exit(1);
}

const releaseIdx = gradle.indexOf("release {", buildTypesIdx);
if (releaseIdx < 0) {
  console.error("[android-signing] بلوک release در buildTypes پیدا نشد.");
  process.exit(1);
}

// ۱) signingConfigs را پیش از buildTypes (از ابتدای خط) اضافه کن
const lineStart = gradle.lastIndexOf("\n", buildTypesIdx) + 1;
gradle = gradle.slice(0, lineStart) + signingBlock + gradle.slice(lineStart);

// ۲) داخل release، به signingConfigs.release وصل کن
const releaseIdx2 = gradle.indexOf("release {", gradle.indexOf("buildTypes {"));
const insertAt = releaseIdx2 + "release {".length;
gradle =
  gradle.slice(0, insertAt) +
  "\n            signingConfig signingConfigs.release" +
  gradle.slice(insertAt);

writeFileSync(gradlePath, gradle, "utf8");
console.log("[android-signing] تنظیمات امضا با موفقیت به build.gradle اضافه شد.");
