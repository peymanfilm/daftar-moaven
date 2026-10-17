import fs from "node:fs";
import path from "node:path";

// فیکس خطای «Can't resolve 'tailwindcss' in 'C:\Projects\Meeting'»
// علت: وقتی postcss بدون opts.from صدا زده شود (نسخه‌های قدیمی‌تر dev سرور)،
// Tailwind مسیر resolve را از dirname(cwd) — یعنی پوشه والد پروژه — حدس می‌زند
// و پکیج‌ها را پیدا نمی‌کند. این هوک resolve را همیشه از ریشه همین پروژه انجام می‌دهد.
// (از process.cwd استفاده می‌کنیم چون new URL('.', import.meta.url) را Turbopack به‌عنوان import می‌بیند)
const projectDir = process.cwd();

if (typeof globalThis.__tw_resolve !== "function") {
  globalThis.__tw_resolve = (id) => {
    try {
      // مسیرهای نسبی و مطلق را به resolver داخلی Tailwind می‌سپاریم
      if (
        id.startsWith(".") ||
        path.isAbsolute(id) ||
        id.startsWith("\\\\") ||
        /^[a-zA-Z]:[\\/]/.test(id)
      ) {
        return null;
      }
      // نام پکیج = یک یا دو سگمنت اول (برای اسکوپ‌دار مثل @scope/pkg)
      const seg = id.split("/");
      const pkgName = seg[0].startsWith("@") ? seg.slice(0, 2).join("/") : seg[0];
      // جستجوی فیزیکی node_modules از ریشه پروژه به سمت بالا — بدون محدودیت exports
      let dir = projectDir;
      let pkgDir = null;
      for (let i = 0; i < 8; i++) {
        const cand = path.join(dir, "node_modules", ...pkgName.split("/"));
        if (fs.existsSync(cand)) {
          pkgDir = cand;
          break;
        }
        const parent = path.dirname(dir);
        if (parent === dir) break;
        dir = parent;
      }
      if (!pkgDir) return null;
      const rest = id.slice(pkgName.length).replace(/^\//, "");
      // زیرمسیر مثل tailwindcss/theme.css — فایل فیزیکی
      if (rest) {
        const abs = path.join(pkgDir, ...rest.split("/"));
        return fs.existsSync(abs) ? abs : null;
      }
      // پکیج کامل — ورودی css را از package.json می‌خوانیم
      const pkgJson = JSON.parse(fs.readFileSync(path.join(pkgDir, "package.json"), "utf8"));
      const candidates = [
        pkgJson.style,
        pkgJson.exports?.["."]?.style,
        "index.css",
      ].filter(Boolean);
      for (const rel of candidates) {
        const abs = path.join(pkgDir, ...String(rel).replace(/^\.\//, "").split("/"));
        if (fs.existsSync(abs) && fs.statSync(abs).isFile()) return abs;
      }
      return null;
    } catch {
      return null; // ناموفق → resolver داخلی Tailwind امتحان می‌شود
    }
  };
}

const config = {
  plugins: ["@tailwindcss/postcss"],
};

export default config;
