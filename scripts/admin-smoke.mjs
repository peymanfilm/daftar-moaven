// آزمون دودی پنل مدیریت — مکان‌ها، آمار، اعلان سراسری و کنترل دسترسی
// اجرا:  node scripts/admin-smoke.mjs  [baseUrl]
// پیش‌نیاز: سرور dev بالا باشد (پیش‌فرض http://localhost:3000 — همان `npm run dev`)
// و دیتابیس با کاربران دمو seed شده باشد:  npm run db:seed:demo

const BASE = process.argv[2] ?? process.env.TEST_BASE_URL ?? "http://localhost:3000";

/** نشست سبک با کوکی‌جار دستی (بدون وابستگی خارجی) */
class Session {
  constructor() {
    this.cookies = new Map();
  }
  header() {
    return [...this.cookies].map(([k, v]) => `${k}=${v}`).join("; ");
  }
  absorb(res) {
    for (const raw of res.headers.getSetCookie?.() ?? []) {
      const [pair] = raw.split(";");
      const idx = pair.indexOf("=");
      const name = pair.slice(0, idx).trim();
      const value = pair.slice(idx + 1).trim();
      if (value === "" || value === "deleted") this.cookies.delete(name);
      else this.cookies.set(name, value);
    }
  }
  async req(path, method = "GET", body) {
    const headers = {};
    const cookie = this.header();
    if (cookie) headers.cookie = cookie;
    if (body !== undefined) headers["content-type"] = "application/json";

    const res = await fetch(`${BASE}${path}`, {
      method,
      headers,
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
    });
    this.absorb(res);
    const text = await res.text();
    let json = null;
    try {
      json = JSON.parse(text);
    } catch {
      /* پاسخ غیر-JSON */
    }
    return { status: res.status, json, text };
  }
}

async function login(username, password = "1234") {
  const s = new Session();
  const verify = await s.req("/api/auth/verify", "POST", { username, password });
  if (verify.status !== 200) throw new Error(`ورود ناموفق (${username}): ${verify.text}`);
  return s;
}

let pass = 0;
let fail = 0;

// پاک‌سازی بازماندهٔ اجراهای قبلی (نام‌های آزمون) تا تست تکرارپذیر بماند
{
  const { PrismaClient } = await import("@prisma/client");
  const prisma = new PrismaClient();
  try {
    await prisma.location.deleteMany({ where: { name: { startsWith: "اتاق آزمون پنل" } } });
    await prisma.notif.deleteMany({ where: { title: "آزمون پنل مدیریت" } });
  } finally {
    await prisma.$disconnect();
  }
}

function check(label, ok, detail = "") {
  if (ok) {
    pass += 1;
    console.log(`  ✔ ${label}${detail ? ` — ${detail}` : ""}`);
  } else {
    fail += 1;
    console.log(`  ✖ ${label}${detail ? ` — ${detail}` : ""}`);
  }
}

console.log("=== ۱) کنترل دسترسی پنل ===");
const boss = await login("abedinejad");
const secretary = await login("mehabadi");
const expert = await login("kaydian");
const director = await login("abedi");

const anonStats = await new Session().req("/api/stats");
check("GET /api/stats بدون ورود → 401", anonStats.status === 401, `status=${anonStats.status}`);

const expertStats = await expert.req("/api/stats");
// از فاز نقش‌محور: آمار برای همه باز است ولی محدود به دامنهٔ دید خودشان
check("کارشناس آمار محدود به خودش → 200", expertStats.status === 200, `status=${expertStats.status}`);

const directorStats = await director.req("/api/stats");
check("مدیرکل آمار محدود به خودش → 200", directorStats.status === 200, `status=${directorStats.status}`);

console.log("\n=== ۲) آمار مدیریتی ===");
const stats = await boss.req("/api/stats");
check("رئیس آمار را می‌بیند → 200", stats.status === 200, `status=${stats.status}`);
const s = stats.json?.data;
check("ساختار آمار تکالیف درست است", typeof s?.assignments?.total === "number", `total=${s?.assignments?.total}`);
check("ساختار آمار جلسات درست است", typeof s?.meetings?.total === "number", `total=${s?.meetings?.total}`);
check("بار کاری آرایه است", Array.isArray(s?.workload), `rows=${s?.workload?.length}`);
check("نرخ تحقق عددی است", typeof s?.assignments?.onTimeRate === "number", `${s?.assignments?.onTimeRate}٪`);

console.log("\n=== ۳) مکان‌ها ===");
const list = await boss.req("/api/locations?includeInactive=true");
check("رئیس فهرست مکان‌ها را می‌بیند", list.status === 200, `count=${list.json?.data?.locations?.length}`);
const before = list.json?.data?.locations?.length ?? 0;

const expertList = await expert.req("/api/locations");
check("کارشناس فهرست مکان‌ها را می‌بیند (فقط فعال)", expertList.status === 200, `count=${expertList.json?.data?.locations?.length}`);

const expertCreate = await expert.req("/api/locations", "POST", {
  name: "اتاق آزمایشی کارشناس",
  kind: "room",
});
check("کارشناس نمی‌تواند مکان بسازد → 403", expertCreate.status === 403, `status=${expertCreate.status}`);

const created = await boss.req("/api/locations", "POST", {
  name: "اتاق آزمون پنل",
  kind: "room",
  capacity: 12,
});
check("رئیس مکان جدید می‌سازد → 201", created.status === 201, `status=${created.status}`);
const locId = created.json?.data?.location?.id;

const dup = await boss.req("/api/locations", "POST", { name: "اتاق آزمون پنل", kind: "room" });
check("نام تکراری مکان → 409", dup.status === 409, `status=${dup.status}`);

const renamed = await boss.req(`/api/locations/${locId}`, "PATCH", { name: "اتاق آزمون پنل (ویرایش)" });
check("ویرایش نام مکان → 200", renamed.status === 200, `name=${renamed.json?.data?.location?.name}`);

const deactivated = await secretary.req(`/api/locations/${locId}`, "DELETE");
check("مسئول دفتر مکان را غیرفعال می‌کند", deactivated.status === 200, `isActive=${deactivated.json?.data?.location?.isActive}`);

const reactivated = await boss.req(`/api/locations/${locId}`, "PATCH", { isActive: true });
check("فعال‌سازی مجدد مکان", reactivated.status === 200, `isActive=${reactivated.json?.data?.location?.isActive}`);

const after = await boss.req("/api/locations?includeInactive=true");
check(
  "شمار مکان‌ها یک واحد افزایش یافت",
  after.json?.data?.locations?.length === before + 1,
  `${before} → ${after.json?.data?.locations?.length}`,
);

console.log("\n=== ۴) اعلان سراسری ===");
const expertNotif = await expert.req("/api/notifs", "POST", {
  kind: "info",
  title: "آزمون",
  body: "نباید ثبت شود",
});
check("کارشناس نمی‌تواند اعلان بسازد → 403", expertNotif.status === 403, `status=${expertNotif.status}`);

const notif = await boss.req("/api/notifs", "POST", {
  kind: "info",
  title: "آزمون پنل مدیریت",
  body: "این اعلان برای تست ساخته شد.",
});
check("رئیس اعلان سراسری می‌سازد → 201", notif.status === 201, `status=${notif.status}`);

console.log("\n=== ۵) پاک‌سازی دادهٔ آزمون ===");
// غیرفعال‌سازی نرم (رفتار واقعی پنل) و سپس حذف کاملِ دادهٔ آزمون تا دیتابیس دمو تمیز بماند
const softDeleted = await boss.req(`/api/locations/${locId}`, "DELETE");
check("مکان آزمون غیرفعال شد (حذف نرم)", softDeleted.json?.data?.location?.isActive === false);

const { PrismaClient } = await import("@prisma/client");
const prisma = new PrismaClient();
try {
  await prisma.location.deleteMany({ where: { id: locId } });
  await prisma.notif.deleteMany({ where: { title: "آزمون پنل مدیریت" } });
  const gone = await prisma.location.count({ where: { id: locId } });
  check("دادهٔ آزمون پاک شد", gone === 0);
} finally {
  await prisma.$disconnect();
}

console.log("\n────────");
console.log(`موفق: ${pass}   ناموفق: ${fail}`);
process.exit(fail === 0 ? 0 : 1);
