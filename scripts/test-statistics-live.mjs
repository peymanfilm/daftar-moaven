// آزمون زندهٔ زنجیرهٔ سبک جدید (ریز داده با تجمیع خودکار)
//
// اجرا: سرور روی BASE بالا باشد، سپس
//   node scripts/test-statistics-live.mjs
//
// پوشش: ورود گروهی مقادیر، ثبت ریز داده، تجمیع خودکار کل/تفکیک/والد/کشورها،
// تاریخچهٔ نسخه‌ها، و کنترل دسترسی.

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
  const cookie = (res.headers.getSetCookie?.() ?? []).map((c) => c.split(";")[0]).join("; ");
  return { status: res.status, body, cookie };
}

async function api(session, method, path, payload) {
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: { "content-type": "application/json", cookie: session.cookie },
    body: payload === undefined ? undefined : JSON.stringify(payload),
  });
  const body = await res.json().catch(() => null);
  return { status: res.status, body };
}

const todayKey = () => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
};

const boss = await login("rahimi");
check("L1", "ورود معاون", boss.status === 200, `status=${boss.status}`);
if (boss.status !== 200) {
  console.log("\nورود ناموفق — آزمون متوقف شد.");
  process.exit(1);
}
const director = await login("karimi");
check("L2", "ورود مدیرکل", director.status === 200, `status=${director.status}`);
if (director.status !== 200) {
  console.log("\nورود مدیرکل ناموفق — آزمون متوقف شد.");
  process.exit(1);
}

const unitName = `اداره کل آزمون سبک جدید ${Date.now().toString(36)}`;
const createdUnit = await api(boss, "POST", "/api/org-units", { name: unitName });
check("A1", "معاون اداره کل می‌سازد", createdUnit.status === 201 || createdUnit.status === 200, `status=${createdUnit.status}`);
const unitId = createdUnit.body?.data?.unit?.id;
if (!unitId) {
  console.log("شناسه اداره دریافت نشد:", JSON.stringify(createdUnit.body));
  process.exit(1);
}

const directorId = director.body?.data?.user?.id;
const grant = await api(boss, "POST", "/api/statistics/grants", {
  userId: directorId,
  unitId,
  kind: "membership",
  canWrite: true,
  reason: "آزمون سبک جدید ثبت ریز داده",
});
check("A2", "تخصیص نوشتنی به مدیرکل", grant.status === 200 || grant.status === 201, `status=${grant.status}`);

const topicRes = await api(director, "POST", "/api/statistics", {
  action: "topic",
  unitId,
  title: "انجمن‌های علمی",
  unitLabel: "انجمن",
});
check("B1", "ساخت موضوع", topicRes.status === 201 || topicRes.status === 200, `status=${topicRes.status}`);
const topicId = topicRes.body?.data?.topic?.id;
if (!topicId) {
  console.log("شناسه موضوع دریافت نشد:", JSON.stringify(topicRes.body));
  process.exit(1);
}

// ویژگی‌ها — همان چیزی که کاربر در textarea تورفته می‌نویسد
const attributesRes = await api(director, "POST", "/api/statistics/aggregate", {
  action: "attributes",
  topicId,
  attributes: [
    {
      name: "وضعیت فعالیت",
      values: [
        { label: "فعال", parentLabel: null },
        { label: "غیرفعال", parentLabel: null },
      ],
    },
    {
      name: "محل استقرار",
      values: [
        { label: "داخل ایران", parentLabel: null },
        { label: "خارج از ایران", parentLabel: null },
        { label: "افغانستان", parentLabel: "خارج از ایران" },
        { label: "عراق", parentLabel: "خارج از ایران" },
        { label: "پاکستان", parentLabel: "خارج از ایران" },
      ],
    },
  ],
});
check("B2", "ذخیرهٔ ساختار ویژگی", attributesRes.status === 201 || attributesRes.status === 200, `status=${attributesRes.status}`);

const detail = await api(director, "GET", `/api/statistics/aggregate?topicId=${topicId}`);
const attributes = detail.body?.data?.attributes ?? [];
const idOf = (attributeName, label) => {
  const attribute = attributes.find((item) => item.name === attributeName);
  return attribute?.values.find((value) => value.label === label)?.id;
};
const statusAttr = attributes.find((a) => a.name === "وضعیت فعالیت")?.id;
const locationAttr = attributes.find((a) => a.name === "محل استقرار")?.id;
check("B3", "شناسه ویژگی‌ها و مقادیر برگشت", Boolean(statusAttr && locationAttr && idOf("محل استقرار", "افغانستان")), `attrs=${attributes.length}`);

const plan = [
  [15, "فعال", "داخل ایران"],
  [2, "غیرفعال", "داخل ایران"],
  [8, "فعال", "افغانستان"],
  [2, "غیرفعال", "افغانستان"],
  [2, "فعال", "عراق"],
  [1, "غیرفعال", "پاکستان"],
];
const records = [];
for (const [count, status, location] of plan) {
  for (let i = 0; i < count; i += 1) {
    records.push({
      label: `${location} - ${status} ${i + 1}`,
      values: { [statusAttr]: idOf("وضعیت فعالیت", status), [locationAttr]: idOf("محل استقرار", location) },
    });
  }
}
check("C1", "۳۰ رکورد ساخته شد", records.length === 30, `count=${records.length}`);

const saveRes = await api(director, "POST", "/api/statistics/aggregate", {
  action: "records",
  topicId,
  expectedRevision: detail.body?.data?.topic?.revision ?? 0,
  referenceDate: todayKey(),
  records,
  description: "آزمون سبک جدید",
  source: "آزمون",
});
check("C2", "ثبت ریز داده", saveRes.status === 201, `status=${saveRes.status}`);

const dims = saveRes.body?.data?.dimensions ?? [];
const flat = new Map();
const walk = (nodes) => {
  for (const node of nodes) {
    flat.set(node.name, node.value);
    walk(node.children ?? []);
  }
};
for (const dim of dims) walk(dim.categories);

check("D1", "کل = ۳۰ (خودکار)", saveRes.body?.data?.total === 30, `total=${saveRes.body?.data?.total}`);
check("D2", "فعال ۲۵ / غیرفعال ۵", flat.get("فعال") === 25 && flat.get("غیرفعال") === 5, `فعال=${flat.get("فعال")} غیرفعال=${flat.get("غیرفعال")}`);
check("D3", "داخل ۱۷ / خارج ۱۳", flat.get("داخل ایران") === 17 && flat.get("خارج از ایران") === 13, `داخل=${flat.get("داخل ایران")} خارج=${flat.get("خارج از ایران")}`);
check("D4", "کشورها ۱۰/۲/۱ (والد خودکار)", flat.get("افغانستان") === 10 && flat.get("عراق") === 2 && flat.get("پاکستان") === 1, `اف=${flat.get("افغانستان")} عر=${flat.get("عراق")} پک=${flat.get("پاکستان")}`);
check("D5", "جمع فرزندان = والد", (flat.get("افغانستان") ?? 0) + (flat.get("عراق") ?? 0) + (flat.get("پاکستان") ?? 0) === flat.get("خارج از ایران"), `sum vs ${flat.get("خارج از ایران")}`);


// نسخهٔ دوم: اصلاح، نسخه قبلی باید حفظ شود
const detail2 = await api(director, "GET", `/api/statistics/aggregate?topicId=${topicId}`);
const secondRecords = records.slice(0, 28);
const save2 = await api(director, "POST", "/api/statistics/aggregate", {
  action: "records",
  topicId,
  expectedRevision: detail2.body?.data?.topic?.revision ?? 1,
  referenceDate: todayKey(),
  records: secondRecords,
  description: "اصلاح",
  source: "آزمون",
});
check("E1", "ثبت نسخهٔ دوم (اصلاح)", save2.status === 201, `status=${save2.status}`);

const history = await api(director, "GET", `/api/statistics?topicId=${topicId}`);
const reports = history.body?.data?.topic?.reports ?? [];
check("E2", "تاریخچه دو نسخه را حفظ کرد", reports.length >= 2, `reports=${reports.length}`);
check("E3", "گزارش جاری = آخرین نسخه", history.body?.data?.currentReport?.total === 28, `current=${history.body?.data?.currentReport?.total}`);

const forbidden = await api(boss, "POST", "/api/statistics/aggregate", {
  action: "records",
  topicId,
  expectedRevision: history.body?.data?.topic?.revision ?? 2,
  referenceDate: todayKey(),
  records: secondRecords,
  description: "نباید ثبت شود",
  source: "",
});
check("F1", "معاون با دسترسی نظارت نمی‌نویسد", forbidden.status === 403 || forbidden.status === 404, `status=${forbidden.status}`);

const sparse = await api(director, "GET", `/api/statistics/aggregate?topicId=${topicId}`);
const allValues = (sparse.body?.data?.attributes ?? []).flatMap((a) => a.values.map((v) => v.label));
check("G1", "همهٔ مقدارهای مجاز برگشت می‌خورند (۲+۵)", allValues.length === 7, `values=${allValues.length}`);

const failed = results.filter((item) => !item.pass);
console.log(`\n${results.length - failed.length}/${results.length} موفق`);
if (failed.length) {
  console.log("شکست‌ها:", failed.map((item) => `${item.id}:${item.detail}`).join(" | "));
  process.exit(1);
}
console.log(`\nادارهٔ آزمون: ${unitName} (${unitId})`);
console.log(`موضوع: ${topicId}`);

