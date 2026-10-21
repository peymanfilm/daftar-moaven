// هوک حل مسیر — افزودن پسوند `.ts` به importهای نسبیِ بدون پسوند
//
// فقط برای آزمون‌های محلی دامنه (فاز ۷). کد برنامه دست‌نخورده است.

import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";

export async function resolve(specifier, context, nextResolve) {
  // فقط مسیرهای نسبی بدون پسوند (./x یا ../x) نیاز به اصلاح دارند
  if ((specifier.startsWith("./") || specifier.startsWith("../")) && !/\.[a-z]+$/i.test(specifier)) {
    const parent = context.parentURL ?? "";
    try {
      const candidate = new URL(`${specifier}.ts`, parent);
      if (existsSync(fileURLToPath(candidate))) {
        return nextResolve(`${specifier}.ts`, context);
      }
    } catch {
      /* در صورت خطا، مسیر اصلی امتحان می‌شود */
    }
  }
  return nextResolve(specifier, context);
}
