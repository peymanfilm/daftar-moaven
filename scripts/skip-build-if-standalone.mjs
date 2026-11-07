#!/usr/bin/env node
// اگر خروجی standalone از قبل موجود باشد، بیلد را «رد» می‌کند (خروج ۰) تا
// پلتفرم‌های PaaS که خودشان `npm run build` را اجرا می‌کنند، بیلد سنگین
// Next.js را روی سخت‌افزار ضعیف تکرار نکنند (روی سرویس ۰.۵ گیگ RAM چابکان،
// مرحلهٔ TypeScript بعد از ۴۵ دقیقه هنوز تمام نشده بود!).
//
// استفاده در package.json:
//   "build": "node scripts/skip-build-if-standalone.mjs || next build"
// اگر standalone نباشد، این اسکریپت با خروج ۱ زنجیرهٔ || را ادامه می‌دهد
// و بیلد واقعی اجرا می‌شود (رفتار لوکال و CI دست‌نخورده می‌ماند).
import { existsSync } from "node:fs";

if (existsSync(".next/standalone/server.js")) {
  console.log(
    "[skip-build] .next/standalone/server.js از قبل موجود است — بیلد رد شد (خروجی prebuilt استفاده می‌شود).",
  );
  process.exit(0);
}
process.exit(1);
