#!/usr/bin/env node
/**
 * آزمون‌های پذیرش فاز RBAC داینامیک — اجرا روی سرور آزمون (next start -p 3001)
 * با دیتابیس محلی (embedded postgres 55432) و کاربران seed (رمز 1234).
 *
 * اجرا: node --env-file=.env scripts/access-acceptance.mjs
 * خروجی: PASS/FAIL هر آزمون + جمع‌بندی
 */

const BASE = process.env.TEST_BASE ?? "http://127.0.0.1:3001";
const PASSWORD = "1234";

const results = [];
let passCount = 0;
let failCount = 0;

function record(id, title, ok, detail = "") {
  const mark = ok ? "PASS" : "FAIL";
  if (ok) passCount++;
  else failCount++;
  results.push({ id, title, ok, detail });
  console.log(`[${mark}] ${id} — ${title}${detail ? ` | ${detail}` : ""}`);
}

/** ورود با username/password → کوکی نشست */
async function login(username) {
  const res = await fetch(`${BASE}/api/auth/verify`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ username, password: PASSWORD }),
  });
  const cookie = res.headers.get("set-cookie")?.split(";")[0];
  if (!cookie) throw new Error(`login failed for ${username}: ${res.status}`);
  return cookie;
}

/** فراخوانی API با نشست — برگرداندن {status, body} */
async function api(cookie, method, path, body) {
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: { "content-type": "application/json", cookie },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  let json = null;
  try {
    json = await res.json();
  } catch {
    /* پاسخ بدون بدنه */
  }
  return { status: res.status, body: json };
}

const todayKey = new Date().toISOString().slice(0, 10);
const tomorrowKey = new Date(Date.now() + 86400000).toISOString().slice(0, 10);

async function main() {
  // ---------- نشست‌ها ----------
  const boss = await login("abedinejad");
  const sec = await login("mehabadi");
  // نشست مدیرکل‌ها پس از آزمون T1 (ابطال نشست در تغییر نقش) دوباره گرفته می‌شود

  // ---------- دادهٔ آزمون ----------
  const usersRes = await api(boss, "GET", "/api/access/users");
  const users = usersRes.body?.data?.users ?? [];
  const byName = (u) => users.find((x) => x.username === u);
  const dirAUser = byName("abedi");
  const dirBUser = byName("kaydian");
  const bossUser = byName("abedinejad");

  const meetingRes = await api(sec, "POST", "/api/meetings", {
    title: "آزمون RBAC — جلسهٔ دفتر",
    date: todayKey,
    start: 600,
    end: 660,
    type: "internal_deputy",
    location: "اتاق آزمون",
  });
  const meetingId = meetingRes.body?.data?.meeting?.id;
  record("SETUP-meeting", "ایجاد جلسهٔ آزمونی توسط مسئول دفتر", Boolean(meetingId), `status=${meetingRes.status}`);

  const assignRes = await api(sec, "POST", "/api/assignments", {
    docType: "note",
    regDate: todayKey,
    title: "آزمون RBAC — تکلیف برای مدیرکل A",
    mainDgIds: [dirAUser.id],
    cc: [dirBUser.id],
    deadlineDate: tomorrowKey,
    deadlineMin: 600,
    expectedAction: "اقدام آزمونی و ثبت پاسخ",
  });
  const assignmentId = assignRes.body?.data?.assignment?.id;
  record("SETUP-assignment", "ایجاد تکلیف آزمونی (مجری A، رونوشت B)", Boolean(assignmentId), `status=${assignRes.status}`);

  // ---------- T0: ماتریس و auth/me ----------
  const overview = await api(boss, "GET", "/api/access/roles");
  record(
    "T0a",
    "معاون ماتریس دسترسی را می‌بیند (۳ نقش + ۲۵ مجوز)",
    overview.status === 200 && overview.body?.data?.roles?.length === 3 && overview.body?.data?.permissions?.length >= 24,
    `status=${overview.status}`,
  );

  const meBoss = await api(boss, "GET", "/api/auth/me");
  const meSec = await api(sec, "GET", "/api/auth/me");
  const bossPerms = meBoss.body?.data?.permissions ?? [];
  const secPerms = meSec.body?.data?.permissions ?? [];
  record(
    "T0b",
    "auth/me مجوزهای مؤثر را می‌دهد — معاون دارد access.roles.read؛ مسئول دفتر assign_role ندارد",
    bossPerms.includes("access.roles.read") && !secPerms.includes("access.users.assign_role"),
  );

  // ---------- T1: تغییر نقش توسط معاون ----------
  const t1 = await api(boss, "PATCH", `/api/access/users/${dirAUser.id}/role`, {
    role: "secretary",
    reason: "آزمون پذیرش — انتقال موقت",
  });
  record("T1", "معاون نقش کاربر را تغییر می‌دهد", t1.status === 200 && t1.body?.data?.after === "secretary", `status=${t1.status}`);

  const t1b = await api(boss, "PATCH", `/api/access/users/${dirAUser.id}/role`, {
    role: "director",
    reason: "بازگرداندن نقش پس از آزمون",
  });
  record("T1b", "بازگرداندن نقش مدیرکل A", t1b.status === 200, `status=${t1b.status}`);

  // تغییر نقش، نشست هدف را باطل می‌کند (طبق طراحی) → ورود مجدد مدیرکل A و B برای ادامهٔ آزمون‌ها
  const dirA = await login("abedi");
  const dirB = await login("kaydian");
  const dirC = await login("nikbakht"); // مدیرکل بی‌ربط به تکلیف آزمونی

  // ---------- T2: دفتر و مدیرکل نمی‌توانند نقش بدهند ----------
  const t2a = await api(sec, "PATCH", `/api/access/users/${dirBUser.id}/role`, {
    role: "secretary",
    reason: "تلاش غیرمجاز",
  });
  record(
    "T2a",
    "مسئول دفتر تخصیص نقش نمی‌تواند (۴۰۳ با دلیل فارسی)",
    t2a.status === 403 && (t2a.body?.error ?? "").includes("معاون"),
    `status=${t2a.status} msg=${t2a.body?.error ?? ""}`,
  );

  const t2b = await api(dirA, "PATCH", `/api/access/users/${dirBUser.id}/role`, {
    role: "boss",
    reason: "تلاش غیرمجاز مدیرکل",
  });
  record("T2b", "مدیرکل تخصیص نقش نمی‌تواند (۴۰۳)", t2b.status === 403, `status=${t2b.status}`);

  // ---------- T3: دست‌کاری userRole در PATCH عمومی ----------
  const t3 = await api(sec, "PATCH", `/api/users/${dirAUser.id}`, {
    userRole: "secretary",
    name: "احمد عابدی",
  });
  const t3check = await api(boss, "GET", "/api/access/users?q=abedi");
  const roleStill = t3check.body?.data?.users?.find((u) => u.username === "abedi")?.role;
  record(
    "T3",
    "فیلد userRole در PATCH عمومی رد می‌شود و نقش تغییری نمی‌کند",
    t3.status === 403 && roleStill === "director",
    `status=${t3.status} role=${roleStill}`,
  );

  // ---------- T4: مدیرکل اطلاعات مدیریتی دیگران را نمی‌گیرد ----------
  const t4a = await api(dirA, "GET", "/api/access/users");
  const t4b = await api(dirA, "GET", "/api/access/roles");
  const t4c = await api(dirA, "GET", "/api/access/audit");
  record(
    "T4",
    "مدیرکل به فهرست مدیریتی/ماتریس/تاریخچه دسترسی ندارد (۳×۴۰۳)",
    t4a.status === 403 && t4b.status === 403 && t4c.status === 403,
    `statuses=${t4a.status}/${t4b.status}/${t4c.status}`,
  );

  const t4d = await api(dirA, "GET", "/api/access/effective");
  record(
    "T4d",
    "«دسترسی‌های من» برای مدیرکل فقط اطلاعات خودش را می‌دهد",
    t4d.status === 200 && t4d.body?.data?.user?.name?.includes("عابدی") && t4d.body?.data?.permissions?.some((p) => p.id === "assignments.read"),
    `status=${t4d.status} perms=${t4d.body?.data?.permissions?.length ?? 0}`,
  );

  // ---------- T5+T6: حفاظت آخرین معاون (تکی و هم‌زمان) ----------
  const t5 = await api(boss, "PATCH", `/api/access/users/${bossUser.id}/role`, {
    role: "director",
    reason: "تلاش تنزل آخرین معاون",
  });
  record(
    "T5",
    "تنزل تنها معاون فعال رد می‌شود (۴۰۹)",
    t5.status === 409 && (t5.body?.error ?? "").includes("معاون"),
    `status=${t5.status} msg=${t5.body?.error ?? ""}`,
  );

  const [c1, c2] = await Promise.all([
    api(boss, "PATCH", `/api/access/users/${bossUser.id}/role`, { role: "director", reason: "هم‌زمانی ۱" }),
    api(boss, "PATCH", `/api/access/users/${bossUser.id}/role`, { role: "director", reason: "هم‌زمانی ۲" }),
  ]);
  record(
    "T6",
    "درخواست هم‌زمان نیز حفاظت را دور نمی‌زند (هر دو ۴۰۹)",
    c1.status === 409 && c2.status === 409,
    `statuses=${c1.status}/${c2.status}`,
  );

  // ---------- T7+T8: مجوز قفل و نسخهٔ انتطاری ----------
  const ov = await api(boss, "GET", "/api/access/roles");
  const version = ov.body?.data?.version;

  const t7 = await api(boss, "PATCH", `/api/access/roles/secretary/permissions`, {
    changes: [{ permissionId: "extensions.approve", enabled: true }],
    version,
    reason: "تلاش بازکردن قفل",
  });
  record(
    "T7",
    "مجوز قفل‌شده از API فعال نمی‌شود (رد با دلیل فارسی)",
    t7.status >= 400 && (t7.body?.error ?? "").includes("تمدید"),
    `status=${t7.status} msg=${t7.body?.error ?? ""}`,
  );

  const t8 = await api(boss, "PATCH", `/api/access/roles/secretary/permissions`, {
    changes: [{ permissionId: "meetings.update", enabled: false }],
    version: version + 99,
    reason: "نسخهٔ غلط",
  });
  record("T8", "نسخهٔ ناهم‌خوان → ۴۰۹ (بدون بازنویسی بی‌اطلاع)", t8.status === 409, `status=${t8.status}`);

  // ---------- T9: اثر فوری تغییر مجوز روی نشست موجود ----------
  const t9a = await api(boss, "PATCH", `/api/access/roles/secretary/permissions`, {
    changes: [{ permissionId: "meetings.update", enabled: false }],
    version,
    reason: "آزمون محدودسازی موقت",
  });
  const t9b = await api(sec, "PATCH", `/api/meetings/${meetingId}`, { title: "آزمون RBAC — ویرایش باید رد شود" });
  const t9c = await api(boss, "PATCH", `/api/access/roles/secretary/permissions`, {
    changes: [{ permissionId: "meetings.update", enabled: true }],
    version: t9a.body?.data?.version,
    reason: "بازفعال‌سازی پس از آزمون",
  });
  const t9d = await api(sec, "PATCH", `/api/meetings/${meetingId}`, { title: "آزمون RBAC — جلسهٔ دفتر" });
  record(
    "T9",
    "تغییر مجوز روی نشست موجود و درخواست بعدی اعمال می‌شود؛ بازفعال‌سازی هم کار می‌کند",
    t9a.status === 200 && t9b.status === 403 && t9c.status === 200 && t9d.status === 200,
    `statuses=${t9a.status}/${t9b.status}/${t9c.status}/${t9d.status}`,
  );

  // ---------- T10: کاربر بدون نقش سازمانی ----------
  // اجرای مجدد آزمون: باقی‌ماندهٔ اجرای قبلی حذف شود (فهرست تازه)
  const fresh = await api(boss, "GET", "/api/access/users?q=expert-test");
  const leftover = fresh.body?.data?.users?.find((u) => u.username === "expert-test");
  if (leftover) await api(boss, "DELETE", `/api/users/${leftover.id}`);

  const expRes = await api(boss, "POST", "/api/users", {
    name: "کاربر آزمون کارشناس",
    roleTitle: "کارشناس آزمون",
    userRole: "expert",
    username: "expert-test",
    phone: "09120000000",
    color: "#64748b",
    password: "1234",
  });
  record(
    "T10a",
    "ایجاد کاربر expert توسط دفتر (رفتار فعلی حفظ شده)",
    expRes.status === 201,
    `status=${expRes.status} msg=${expRes.body?.error ?? ""}`,
  );

  const expert = await login("expert-test");
  const t10b = await api(expert, "GET", "/api/meetings");
  record(
    "T10b",
    "کاربر expert به امکانات سازمانی دسترسی ندارد (deny-by-default)",
    t10b.status === 403,
    `status=${t10b.status} msg=${t10b.body?.error ?? ""}`,
  );

  const t10c = await api(expert, "GET", "/api/access/effective");
  record(
    "T10c",
    "«دسترسی‌های من» برای expert: بدون نقش + صفر مجوز",
    t10c.status === 200 && t10c.body?.data?.role === null && (t10c.body?.data?.permissions?.length ?? 0) === 0,
    `status=${t10c.status} role=${t10c.body?.data?.role} perms=${t10c.body?.data?.permissions?.length ?? 0}`,
  );

  // ---------- T11: دامنهٔ دادهٔ مدیرکل روی تکالیف ----------
  const dirAList = await api(dirA, "GET", "/api/assignments");
  const dirASees = (dirAList.body?.data?.assignments ?? []).some((a) => a.id === assignmentId);
  const dirBList = await api(dirB, "GET", "/api/assignments");
  const dirBSees = (dirBList.body?.data?.assignments ?? []).some((a) => a.id === assignmentId);
  const dirCGet = await api(dirC, "GET", `/api/assignments/${assignmentId}`);
  const dirCProgress = await api(dirC, "POST", `/api/assignments/${assignmentId}/progress`, {
    progress: 10,
    lastAction: "تلاش دست‌کاری تکلیف دیگر",
  });
  record(
    "T11",
    "مدیرکل فقط تکالیف مرتبط با خود را می‌بیند؛ مدیرکل بی‌ربط با تغییر شناسه به تکلیف دیگران نمی‌رسد",
    dirASees === true && dirBSees === true && dirCGet.status === 403 && dirCProgress.status === 403,
    `مجری=${dirASees} رونوشت=${dirBSees} بی‌ربط get=${dirCGet.status} progress=${dirCProgress.status}`,
  );

  // ---------- T12: ماسک پاسخ در تکلیف مشترک ----------
  const t12prog = await api(dirA, "POST", `/api/assignments/${assignmentId}/progress`, {
    progress: 55,
    lastAction: "پاسخ محرمانهٔ آزمون مجری",
  });
  const dirBAfter = await api(dirB, "GET", "/api/assignments");
  const dirBCopy = (dirBAfter.body?.data?.assignments ?? []).find((a) => a.id === assignmentId);
  record(
    "T12",
    "پاسخ مجری برای رونوشت ماسک می‌شود (تکلیف مشترک ≠ مجوز مشاهدهٔ پاسخ)",
    t12prog.status === 200 && dirBCopy && dirBCopy.lastAction === "" && Number(dirBCopy.progress) === 0,
    `progress=${t12prog.status} lastAction="${dirBCopy?.lastAction ?? "?"}" progressVal=${dirBCopy?.progress ?? "?"}`,
  );

  // ---------- T13: تمدید — درخواست مجری و رد تصمیم دفتر ----------
  const t13a = await api(dirA, "POST", `/api/assignments/${assignmentId}/extension`, {
    newDate: tomorrowKey,
    newMin: 600,
    reason: "درخواست تمدید آزمونی مجری",
  });
  const t13b = await api(sec, "PATCH", `/api/assignments/${assignmentId}/extension`, { approve: true });
  record(
    "T13",
    "ثبت درخواست تمدید توسط مجری ✓؛ تأیید توسط مسئول دفتر رد می‌شود (۴۰۳)",
    t13a.status === 200 && t13b.status === 403,
    `req=${t13a.status} decide=${t13b.status} msg=${t13b.body?.error ?? ""}`,
  );

  // ---------- T14: تاریخچه ----------
  const audit = await api(boss, "GET", "/api/access/audit");
  const rows = audit.body?.data?.rows ?? [];
  const hasRole = rows.some((r) => r.action === "role_changed" && r.targetUserName && r.reason);
  const hasPerm = rows.some((r) => r.action === "permission_changed" && r.reason && r.actorName);
  record(
    "T14",
    "تاریخچهٔ تغییر نقش و مجوز با انجام‌دهنده، هدف، قبل/بعد و دلیل ثبت شده است",
    audit.status === 200 && hasRole && hasPerm,
    `rows=${rows.length}`,
  );

  // ---------- T15: ابطال نشست پس از تغییر نقش ----------
  const dirBSession2 = await login("kaydian");
  const t15a = await api(boss, "PATCH", `/api/access/users/${dirBUser.id}/role`, {
    role: "secretary",
    reason: "آزمون ابطال نشست — تغییر موقت",
  });
  const t15b = await api(dirBSession2, "GET", "/api/auth/me");
  const t15c = await api(boss, "PATCH", `/api/access/users/${dirBUser.id}/role`, {
    role: "director",
    reason: "بازگرداندن نقش مدیرکل B",
  });
  const dirBNew = await login("kaydian");
  const t15d = await api(dirBNew, "GET", "/api/auth/me");
  record(
    "T15",
    "تغییر نقش، نشست‌های باز کاربر هدف را باطل می‌کند؛ ورود مجدد با نقش تازه",
    t15a.status === 200 && t15b.body?.data?.user === null && t15c.status === 200 && t15d.body?.data?.user?.userRole === "director",
    `roleChange=${t15a.status} oldSession=${t15b.body?.data?.user === null ? "revoked" : "ALIVE!"} restore=${t15c.status}`,
  );

  // ---------- پاکسازی دادهٔ آزمون ----------
  if (assignmentId) await api(sec, "DELETE", `/api/assignments/${assignmentId}`);
  if (meetingId) await api(sec, "DELETE", `/api/meetings/${meetingId}`);
  const cleanupList = await api(boss, "GET", "/api/access/users?q=expert-test");
  const expUser = cleanupList.body?.data?.users?.find((u) => u.username === "expert-test");
  if (expUser) await api(boss, "DELETE", `/api/users/${expUser.id}`);

  // ---------- جمع‌بندی ----------
  console.log("\n────────────── جمع‌بندی ──────────────");
  console.log(`PASS: ${passCount} | FAIL: ${failCount}`);
  if (failCount > 0) {
    console.log("موردهای ردشده:");
    for (const r of results.filter((x) => !x.ok)) console.log(` - ${r.id}: ${r.title}`);
    process.exitCode = 1;
  }
}

main().catch((e) => {
  console.error("خطای اجرای آزمون:", e);
  process.exitCode = 1;
});
