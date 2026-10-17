// دکتر نصب — قبل از dev اجرا می‌شود (predev) و کامل بودن وابستگی‌ها را چک می‌کند
// اگر پکیجی جا افتاده باشد، پیام فارسی + دستور دقیق ترمیم نشان می‌دهد
import { existsSync } from "node:fs";
import { join } from "node:path";

const required = [
  "tailwindcss",
  "@tailwindcss/postcss",
  "next",
  "react",
  "react-dom",
  "typescript",
  "@capacitor/core",
];

const missing = required.filter(
  (p) => !existsSync(join(process.cwd(), "node_modules", p, "package.json")),
);

if (missing.length === 0) {
  console.log("[OK] نصب وابستگی‌ها کامل است — در حال اجرای dev ...");
  process.exit(0);
}

console.error("========================================================");
console.error("نصب وابستگی‌ها ناقص است! این پکیج‌ها در node_modules نیستند:");
for (const m of missing) console.error("   - " + m);
console.error("");
console.error("ترمیم: در همین پوشه (کنار package.json) این دستورها را اجرا کن:");
console.error("");
console.error("   rmdir /s /q node_modules");
console.error("   npm ci --registry=https://registry.npmmirror.com --no-audit --no-fund");
console.error("");
console.error("نکته: اگر PowerShell استفاده می‌کنی، خط اول را با این جایگزین کن:");
console.error("   Remove-Item -Recurse -Force node_modules");
console.error("");
console.error("سپس دوباره:  npm run dev");
console.error("(اگر npm ci خطای شبکه داد، پروکسی/فیلترشکن روشن کن و دوباره تلاش کن)");
console.error("========================================================");
process.exit(1);
