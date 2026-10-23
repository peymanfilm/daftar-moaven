// هوک بارگذار ماژول — اجازهٔ اجرای مستقیم ماژول‌های TypeScript پروژه با Node
//
// پروژه از importهای بدون پسوند استفاده می‌کند (`./digits`) که در ESM خالص
// حل نمی‌شوند. این هوک فقط برای *آزمون‌های محلی* است و پسوند `.ts` را اضافه
// می‌کند؛ کد برنامه و بیلد Next.js هیچ وابستگی به آن ندارند.
//
// اجرا:  node --import ./scripts/ts-loader.mjs scripts/test-domain.mjs

import { register } from "node:module";
import { pathToFileURL } from "node:url";

register("./ts-resolve-hooks.mjs", pathToFileURL(import.meta.filename));
