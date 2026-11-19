// آزمون زندهٔ زنجیرهٔ کامل آمار روی سرور و بانک واقعی
//
// پیش‌شرط: سرور روی BASE و PostgreSQL روی همان DATABASE_URL پروژه بالا باشد.
// این آزمون دادهٔ نمونه می‌سازد و در پایان همان‌ها را پاک می‌کند تا بانک
// به وضعیت اولیه برگردد.

const BASE = process.env.BASE ?? "http://localhost:3000";
const PASSWORD = process.env.SEED_PASSWORD ?? "1234";

const results = [];
function check(id, title, pass, detail = "") {
  results.push({ id, title, pass, detail });
  console.log(`${pass ? "PASS" : "FAIL"}  ${id}  ${title}${detail ? `  [${detail}]` : ""}`);
}

async function login(username) {
  const res = await fetch(`${BASE}/api/auth/verify`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ username, password: PASSWORD }),
  });
  const body = await res.json().catch(() => null);
  const cookie = res.headers.getSetCookie?.() ?? [];
  return { status: res.status, body, cookie: cookie.map((c) => c.split(";")[0]).join("; ") };
}

async function api(session, method, path, payload) {
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: {
      "content-type": "application/json",
      ...(session?.cookie ? { cookie: session.cookie } : {}),
    },
    ...(payload ? { body: JSON.stringify(payload) } : {}),
  });
  const body = await res.json().catch(() => null);
  return { status: res.status, body };
}

const UNIT_NAME = "اداره کل آزمون آمار";
const UNIT2_NAME = "اداره کل دوم آزمون";
const TOPIC_TITLE = "انجمن‌های علمی";

const DIMENSIONS = [
  {
    id: "d-activity", name: "وضعیت فعالیت", exhaustive: true,
    categories: [
      { id: "c-active", name: "فعال", value: 25, exhaustive: true, children: [] },
      { id: "c-inactive", name: "غیرفعال", value: 5, exhaustive: true, children: [] },
    ],
  },
  {
    id: "d-location", name: "محل استقرار", exhaustive: true,
    categories: [
      { id: "c-inside", name: "داخل ایران", value: 17, exhaustive: true, children: [] },
      {
        id: "c-outside", name: "خارج از ایران", value: 13, exhaustive: true,
        children: [
          { id: "c-af", name: "افغانستان", value: 10, exhaustive: true, children: [] },
          { id: "c-iq", name: "عراق", value: 2, exhaustive: true, children: [] },
          { id: "c-pk", name: "پاکستان", value: 1, exhaustive: true, children: [] },
        ],
      },
    ],
  },
];

/** پاک‌سازی داده‌های آزمون از اجرای قبلی — اداره‌های هم‌نام */
async function cleanup(boss) {
  const units = await api(boss, "GET", "/api/org-units");
  for (const unit of units.body?.data?.units ?? []) {
    if (unit.name !== UNIT_NAME && unit.name !== UNIT2_NAME) continue;
    const grants = await api(boss, "GET", "/api/statistics/grants");
    for (const g of grants.body?.data?.grants ?? []) {
      if (g.unitId !== unit.id) continue;
      await api(boss, "POST", "/api/statistics/grants", {
        userId: g.userId, unitId: g.unitId, kind: g.kind, canWrite: g.canWrite,
        revoke: true, reason: "پاک‌سازی آزمون آمار",
      });
    }
  }
}

export { BASE, PASSWORD, results, check, login, api, UNIT_NAME, UNIT2_NAME, TOPIC_TITLE, DIMENSIONS, cleanup };
