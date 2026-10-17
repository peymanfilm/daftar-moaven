// بازتولید باگ کاربر: postcss بدون from (مثل کپی قدیمی Next روی ویندوز)
// استفاده: node scripts/test-tw-hook.mjs [--with-hook]
// --with-hook: اول postcss.config.mjs واقعی پروژه را import می‌کند تا globalThis.__tw_resolve نصب شود
import path from "node:path";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const postcss = require("postcss");

const withHook = process.argv.includes("--with-hook");
if (withHook) {
  await import("../postcss.config.mjs");
  console.log("hook installed:", typeof globalThis.__tw_resolve);
}

const pluginModule = await import("@tailwindcss/postcss");
const plugin = pluginModule.default ?? pluginModule;

const css = `@import "tailwindcss";\n@import "tw-animate-css";\n@theme { --color-x: #ff0000; }\n.a { color: var(--color-x); }\n`;
try {
  const out = await postcss([plugin()]).process(css, { from: "" });
  console.log("RESULT: OK — css length:", out.css.length);
} catch (e) {
  console.log("RESULT: FAILED —", String(e.message).split("\n")[0]);
}
