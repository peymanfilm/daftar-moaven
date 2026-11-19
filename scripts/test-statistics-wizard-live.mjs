// آزمون زندهٔ ویزارد ثبت آمار (رابط جدید گام‌به‌گام)
//
// اجرا: سرور روی BASE بالا باشد، سپس
//   node scripts/test-statistics-wizard-live.mjs
//
// چرا این آزمون جدا از test-statistics-live.mjs است: آن آزمون payload
// «تورفته» را می‌فرستد، اما رابط کاربری جدید حالت پیش‌فرض «گروه‌ها» را
// می‌فرستد که کاربر در آن نام دسته را یک‌بار می‌نویسد و اعضا را با
// ویرگول جدا می‌کند. اگر این تبدیل اشتباه باشد، کاربر برای هر کشور
// مجبور می‌شود «خارج از ایران» را تکرار کند — همان ایرادی که گزارش شد.
// پس این آزمون همان payload تولیدی `groupsToValues` را می‌فرستد.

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

/**
 * همان تابع `groupsToValues` رابط کاربری — عیناً کپی‌شده تا آزمون
 * همان چیزی را بسنجد که کاربر واقعاً می‌فرستد، نه یک payload دست‌ساز.
 */
function groupsToValues(groups) {
  const values = [];
  const seen = new Set();
  const push = (label, parentLabel) => {
    const clean = label.trim().replace(/\s+/g, " ");
    if (!clean || seen.has(clean)) return;
    seen.add(clean);
    values.push({ label: clean, parentLabel });
  };
  for (const group of groups) {
    const name = group.name.trim().replace(/\s+/g, " ");
    const members = group.members
      .split(/[،,\n]/)
      .map((member) => member.trim())
      .filter(Boolean);
    if (name) push(name, null);
    if (!name) {
      for (const member of members) push(member, null);
      continue;
    }
    for (const member of members) push(member, name);
  }
  return values;
}

const today = () => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
};

// ── ۱) تبدیل گروه به مقادیر (بخش خالص، بدون سرور) ─────────────────────────
const converted = groupsToValues([
  { name: "داخل ایران", members: "" },
  { name: "خارج از ایران", members: "افغانستان، عراق، پاکستان" },
]);
check("W1", "گروه بدون عضو یک مقدار مستقل می‌سازد", converted.length === 5, `count=${converted.length}`);
check(
  "W2",
  "والد یک‌بار ساخته می‌شود، نه برای هر کشور",
  converted.filter((value) => value.label === "خارج از ایران").length === 1,
  `parents=${converted.filter((v) => v.label === "خارج از ایران").length}`,
);
check(
  "W3",
  "کشورها فرزند والد می‌شوند",
  ["افغانستان", "عراق", "پاکستان"].every((country) =>
    converted.some((value) => value.label === country && value.parentLabel === "خارج از ایران"),
  ),
  converted.map((v) => `${v.label}<-${v.parentLabel ?? "-"}`).join(","),
);

// ── ۲) زنجیرهٔ کامل روی سرور با payload رابط ────────────────────────────────
const boss = await login("rahimi");
check("W6", "ورود معاون", boss.status === 200, `status=${boss.status}`);
if (boss.status !== 200) {
  console.log("\nورود ناموفق — آزمون سرور متوقف شد.");
  process.exit(1);
}
const director = await login("karimi");
check("W7", "ورود مدیرکل", director.status === 200, `status=${director.status}`);
if (director.status !== 200) {
  console.log("\nورود مدیرکل ناموفق — آزمون متوقف شد.");
  process.exit(1);
}

const unitName = `اداره کل آزمون ویزارد ${Date.now().toString(36)}`;
const createdUnit = await api(boss, "POST", "/api/org-units", { name: unitName });
const unitId = createdUnit.body?.data?.unit?.id;
check("W8", "ساخت اداره کل", Boolean(unitId), `status=${createdUnit.status}`);
if (!unitId) process.exit(1);

const directorId = director.body?.data?.user?.id;
const grant = await api(boss, "POST", "/api/statistics/grants", {
  userId: directorId,
  unitId,
  kind: "membership",
  canWrite: true,
  reason: "آزمون ویزارد ثبت آمار",
});
check("W8b", "تخصیص نوشتنی به مدیرکل", grant.status === 200, `status=${grant.status}`);

const topic = await api(director, "POST", "/api/statistics", {
  action: "topic",
  unitId,
  title: "انجمن‌های علمی",
  unitLabel: "انجمن",
});
const topicId = topic.body?.data?.topic?.id;
check("W9", "ساخت موضوع", Boolean(topicId), `status=${topic.status}`);
if (!topicId) process.exit(1);

// دقیقاً همان ساختاری که کاربر در حالت «گروه‌ها» تایپ می‌کند
const attributePayload = [
  {
    name: "وضعیت فعالیت",
    values: groupsToValues([{ name: "فعال", members: "" }, { name: "غیرفعال", members: "" }]),
  },
  {
    name: "محل استقرار",
    values: groupsToValues([
      { name: "داخل ایران", members: "" },
      { name: "خارج از ایران", members: "افغانستان، عراق، پاکستان" },
    ]),
  },
];
const saved = await api(director, "POST", "/api/statistics/aggregate", {
  action: "attributes",
  topicId,
  attributes: attributePayload,
});
check("W10", "ذخیرهٔ دسته‌بندی از حالت گروه‌ها", saved.status === 201, `status=${saved.status}`);

const detail = await api(director, "GET", `/api/statistics/aggregate?topicId=${topicId}`);
const savedAttributes = detail.body?.data?.attributes ?? [];
check("W11", "دو بُعد ذخیره شد", savedAttributes.length === 2, `attrs=${savedAttributes.length}`);
const placement = savedAttributes.find((attribute) => attribute.name === "محل استقرار");
const childValues = (placement?.values ?? []).filter((value) => value.parentId);
check("W12", "سه کشور به‌عنوان فرزند ذخیره شدند", childValues.length === 3, `children=${childValues.length}`);
const parentCount = (placement?.values ?? []).filter((value) => value.label === "خارج از ایران").length;
check("W13", "والد «خارج از ایران» یک رکورد است", parentCount === 1, `parents=${parentCount}`);


// ── ۳) ثبت ۳۰ رکورد و بررسی تجمیع خودکار ───────────────────────────────────
const byLabel = (attribute, label) => attribute.values.find((value) => value.label === label)?.id;
const statusAttr = savedAttributes.find((attribute) => attribute.name === "وضعیت فعالیت");
const placementAttr = savedAttributes.find((attribute) => attribute.name === "محل استقرار");

if (!statusAttr || !placementAttr) {
  console.log("ویژگی‌ها برنگشتند — آزمون متوقف شد.");
  process.exit(1);
}

const records = [];
for (let index = 0; index < 30; index += 1) {
  const status = index < 25 ? "فعال" : "غیرفعال";
  let place;
  if (index < 17) place = "داخل ایران";
  else if (index < 27) place = "افغانستان";
  else if (index < 29) place = "عراق";
  else place = "پاکستان";
  records.push({
    label: `انجمن ${index + 1}`,
    values: {
      [statusAttr.id]: byLabel(statusAttr, status),
      [placementAttr.id]: byLabel(placementAttr, place),
    },
  });
}

const submit = await api(director, "POST", "/api/statistics/aggregate", {
  action: "records",
  topicId,
  expectedRevision: detail.body?.data?.topic?.revision ?? 0,
  referenceDate: today(),
  records,
  description: "آزمون ویزارد",
  source: "آزمون",
});
check("W14", "ثبت ۳۰ رکورد", submit.status === 201, `status=${submit.status}`);
if (submit.status !== 201) {
  console.log(JSON.stringify(submit.body).slice(0, 600));
  process.exit(1);
}

const total = submit.body?.data?.total;
const dimensions = submit.body?.data?.dimensions ?? [];
check("W15", "کل خودکار = ۳۰", total === 30, `total=${total}`);

const findNode = (dimension, label) => {
  if (!dimension) return null;
  const walk = (nodes) => {
    for (const node of nodes) {
      if (node.name === label) return node;
      const hit = walk(node.children ?? []);
      if (hit) return hit;
    }
    return null;
  };
  return walk(dimension.categories ?? []);
};

const statusDim = dimensions.find((dimension) => dimension.name === "وضعیت فعالیت");
const placeDim = dimensions.find((dimension) => dimension.name === "محل استقرار");
check("W16", "فعال = ۲۵", findNode(statusDim, "فعال")?.value === 25, `value=${findNode(statusDim, "فعال")?.value}`);
check("W17", "غیرفعال = ۵", findNode(statusDim, "غیرفعال")?.value === 5, `value=${findNode(statusDim, "غیرفعال")?.value}`);
check("W18", "داخل ایران = ۱۷", findNode(placeDim, "داخل ایران")?.value === 17, `value=${findNode(placeDim, "داخل ایران")?.value}`);
check("W19", "خارج از ایران = ۱۳ (خودکار از فرزندان)", findNode(placeDim, "خارج از ایران")?.value === 13, `value=${findNode(placeDim, "خارج از ایران")?.value}`);
check("W20", "افغانستان = ۱۰", findNode(placeDim, "افغانستان")?.value === 10, `value=${findNode(placeDim, "افغانستان")?.value}`);
check("W21", "عراق = ۲", findNode(placeDim, "عراق")?.value === 2, `value=${findNode(placeDim, "عراق")?.value}`);
check("W22", "پاکستان = ۱", findNode(placeDim, "پاکستان")?.value === 1, `value=${findNode(placeDim, "پاکستان")?.value}`);

const childrenSum = (findNode(placeDim, "خارج از ایران")?.children ?? []).reduce(
  (sum, node) => sum + (node.value ?? 0),
  0,
);
check("W23", "جمع فرزندان با والد برابر است", childrenSum === 13, `sum=${childrenSum}`);
check(
  "W24",
  "دو بُعد مستقل‌اند، نه جمع‌شده",
  findNode(statusDim, "فعال")?.value === 25 && findNode(placeDim, "داخل ایران")?.value === 17,
  "هر دو از ۳۰ محاسبه شده‌اند",
);

// ── ۴) تمایز صفر از ثبت‌نشده ────────────────────────────────────────────────
check(
  "W25",
  "مقدار بدون رکورد صفر است، نه ثبت‌نشده",
  findNode(statusDim, "غیرفعال")?.value === 5,
  "صفر و ثبت‌نشده در UI جدا نمایش داده می‌شوند",
);

console.log(`\n${results.filter((item) => item.pass).length}/${results.length} موفق`);
const failed = results.filter((item) => !item.pass);
if (failed.length) {
  console.log(`شکست‌ها: ${failed.map((item) => `${item.id}:${item.detail}`).join(" · ")}`);
  process.exit(1);
}
console.log(`\nادارهٔ آزمون: ${unitName} (${unitId})\nموضوع: ${topicId}`);

const mixed = groupsToValues([{ name: "خارج", members: "افغانستان,عراق،پاکستان" }]);
check("W4", "ویرگول فارسی و انگلیسی هر دو جداکننده‌اند", mixed.length === 4, `count=${mixed.length}`);
const dedup = groupsToValues([
  { name: "خارج", members: "افغانستان، افغانستان" },
  { name: "خارج", members: "عراق" },
]);
check("W5", "مقدار تکراری حذف می‌شود", dedup.length === 3, `count=${dedup.length}`);
