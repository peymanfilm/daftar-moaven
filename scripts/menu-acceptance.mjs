#!/usr/bin/env node
/**
 * آزمون‌های پذیرش فاز ۳ — منوها، مسیرها و دکمه‌های مبتنی بر مجوز واقعی
 * اجرا: node --env-file=.env scripts/menu-acceptance.mjs  (سرور: next start -p 3001)
 *
 * منوی هر نقش در اسکریپت، آینهٔ رجیستری src/lib/menu-registry.ts است؛
 * مجوزهای ورودی از /api/auth/me (خروجی واقعی policy engine سرور) گرفته می‌شود.
 */

const BASE = process.env.TEST_BASE ?? "http://127.0.0.1:3001";
const PASSWORD = "1234";

const results = [];
let passCount = 0;
let failCount = 0;

function record(id, title, ok, detail = "") {
  if (ok) passCount++;
  else failCount++;
  results.push({ id, title, ok });
  console.log(`[${ok ? "PASS" : "FAIL"}] ${id} — ${title}${detail ? ` | ${detail}` : ""}`);
}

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
    /* بدون بدنه */
  }
  return { status: res.status, body: json };
}

// ── آینهٔ رجیستری منو (src/lib/menu-registry.ts) برای ارزیابی سمت آزمون ──
const MENU = [
  { id: "home", base: true },
  { id: "dashboard", perms: ["meetings.read", "assignments.read"], mode: "any" },
  { id: "meetings", perms: ["meetings.read"] },
  { id: "calendar", perms: ["meetings.read"] },
  { id: "assignments", perms: ["assignments.read"] },
  { id: "followups", perms: ["assignments.read"] },
  { id: "missions", perms: ["missions.write"] },
  { id: "reports", perms: ["meetings.read", "assignments.read"], mode: "all" },
  { id: "users", perms: ["users.manage"] },
  { id: "contacts", perms: ["contacts.read"] },
  { id: "locations", perms: ["settings.manage"] },
  { id: "notifications", perms: ["settings.manage"] },
  { id: "settings", perms: ["settings.manage"] },
  { id: "access", perms: ["access.users.read", "access.roles.read", "access.audit.read"], mode: "any" },
  { id: "profile", base: true },
  { id: "my-access", base: true },
];

function visibleMenu(perms) {
  const p = Array.isArray(perms) ? perms : [];
  return MENU.filter((item) => {
    if (item.base) return true;
    if (!item.perms?.length) return false;
    return item.mode === "any" ? item.perms.some((x) => p.includes(x)) : item.perms.every((x) => p.includes(x));
  }).map((i) => i.id);
}

const todayKey = new Date().toISOString().slice(0, 10);
const tomorrowKey = new Date(Date.now() + 86400000).toISOString().slice(0, 10);

async function main() {
  const boss = await login("abedinejad");
  const sec = await login("mehabadi");
  let dirA = await login("abedi");
  const dirB = await login("kaydian");

  const meBoss = (await api(boss, "GET", "/api/auth/me")).body?.data;
  const meSec = (await api(sec, "GET", "/api/auth/me")).body?.data;
  const meDirA = (await api(dirA, "GET", "/api/auth/me")).body?.data;
  const usersRes = await api(boss, "GET", "/api/access/users");
  const users = usersRes.body?.data?.users ?? [];
  const dirAUser = users.find((u) => u.username === "abedi");
  const secUser = users.find((u) => u.username === "mehabadi");

  // ---------- T1: منوی هر کاربر با مجوز مؤثر او ----------
  const bossMenu = visibleMenu(meBoss.permissions);
  const secMenu = visibleMenu(meSec.permissions);
  const dirMenu = visibleMenu(meDirA.permissions);
  record(
    "T1a",
    "منوی معاون شامل کنترل دسترسی، کاربران، تنظیمات و همهٔ عملیات است",
    bossMenu.includes("access") && bossMenu.includes("users") && bossMenu.includes("settings") && bossMenu.includes("meetings"),
    bossMenu.join(","),
  );
  record(
    "T1b",
    "مسئول دفتر منوی کنترل دسترسی را نمی‌بیند اما کاربران و رویدادها را می‌بیند",
    !secMenu.includes("access") && secMenu.includes("users") && secMenu.includes("meetings"),
    secMenu.join(","),
  );
  record(
    "T1c",
    "منوی مدیرکل: تکالیف و رویدادهای خودش ✓؛ بدون کاربران/مخاطبین/تنظیمات/کنترل دسترسی",
    dirMenu.includes("assignments") && dirMenu.includes("meetings") &&
      !dirMenu.includes("users") && !dirMenu.includes("contacts") && !dirMenu.includes("settings") && !dirMenu.includes("access"),
    dirMenu.join(","),
  );

  // ---------- T1d: کاربر بدون نقش (expert) فقط صفحات پایه ----------
  const fresh = await api(boss, "GET", "/api/access/users?q=expert-test");
  const leftover = fresh.body?.data?.users?.find((u) => u.username === "expert-test");
  if (leftover) await api(boss, "DELETE", `/api/users/${leftover.id}`);
  await api(boss, "POST", "/api/users", {
    name: "کاربر آزمون کارشناس", roleTitle: "کارشناس آزمون", userRole: "expert",
    username: "expert-test", phone: "09120000000", color: "#64748b", password: "1234",
  });
  const expert = await login("expert-test");
  const meExp = (await api(expert, "GET", "/api/auth/me")).body?.data;
  const expMenu = visibleMenu(meExp.permissions);
  record(
    "T1d",
    "کاربر بدون نقش فقط صفحات پایه (خانه/حساب من/دسترسی‌های من) را می‌بیند",
    meExp.permissions.length === 0 && expMenu.length === 3 && expMenu.includes("home") && expMenu.includes("my-access"),
    `perms=0 menu=${expMenu.join(",")}`,
  );

  // ---------- T2: تغییر مجوز نقش → منوی همهٔ کاربران آن نقش ----------
  const ov = (await api(boss, "GET", "/api/access/roles")).body?.data;
  const t2a = await api(boss, "PATCH", "/api/access/roles/secretary/permissions", {
    changes: [{ permissionId: "users.manage", enabled: false }],
    version: ov.version,
    reason: "آزمون فاز ۳ — محدودسازی موقت",
  });
  const secAfter = (await api(sec, "GET", "/api/auth/me")).body?.data;
  const secMenuAfter = visibleMenu(secAfter.permissions);
  const usersListAfter = await api(sec, "GET", "/api/users");
  const phoneLeaked = (usersListAfter.body?.data?.users ?? []).some((u) => u.phone);
  record(
    "T2",
    "لغو مجوز نقش روی همهٔ کاربران آن نقش اثر می‌کند: منو از کاربران خالی می‌شود و شماره‌ها پنهان",
    t2a.status === 200 && !secMenuAfter.includes("users") && !phoneLeaked,
    `menu=${secMenuAfter.includes("users") ? "still-has-users" : "users-removed"}`,
  );
  await api(boss, "PATCH", "/api/access/roles/secretary/permissions", {
    changes: [{ permissionId: "users.manage", enabled: true }],
    version: t2a.body?.data?.version,
    reason: "بازفعال‌سازی پس از آزمون",
  });

  // ---------- T3: allowed_actions رکوردی جلسه ----------
  const m1 = await api(sec, "POST", "/api/meetings", {
    title: "آزمون فاز ۳ — جلسهٔ ساختهٔ دفتر برای مدیرکل",
    date: todayKey, start: 700, end: 760, type: "internal_deputy", location: "اتاق آزمون",
    participants: [{ userId: dirAUser.id, status: "pending" }],
  });
  const m1Id = m1.body?.data?.meeting?.id;
  const dirMeetings = (await api(dirA, "GET", "/api/meetings")).body?.data?.meetings ?? [];
  const m1ForDir = dirMeetings.find((x) => x.id === m1Id);
  const secMeetings = (await api(sec, "GET", "/api/meetings")).body?.data?.meetings ?? [];
  const m1ForSec = secMeetings.find((x) => x.id === m1Id);
  record(
    "T3a",
    "جلسهٔ ساختهٔ دفتر برای مدیرکل: ویرایش/حذف ندارد، پاسخ‌دادن دارد؛ برای دفتر مدیریت دارد",
    m1ForDir && m1ForDir.actions?.canUpdate === false && m1ForDir.actions?.canRespond === true &&
      m1ForSec?.actions?.canUpdate === true,
    `dir: update=${m1ForDir?.actions?.canUpdate} respond=${m1ForDir?.actions?.canRespond}`,
  );

  const m2 = await api(dirA, "POST", "/api/meetings", {
    title: "آزمون فاز ۳ — جلسهٔ خودِ مدیرکل",
    date: todayKey, start: 800, end: 860, type: "internal_deputy", location: "اتاق آزمون",
  });
  const m2Id = m2.body?.data?.meeting?.id;
  const m2ForDir = ((await api(dirA, "GET", "/api/meetings")).body?.data?.meetings ?? []).find((x) => x.id === m2Id);
  record(
    "T3b",
    "مدیرکل دکمهٔ ویرایش جلسهٔ ساختهٔ خودش را می‌بیند",
    m2ForDir?.actions?.canUpdate === true,
    `update=${m2ForDir?.actions?.canUpdate}`,
  );

  // ---------- T4: allowed_actions تکلیف ----------
  const a1 = await api(sec, "POST", "/api/assignments", {
    docType: "note", regDate: todayKey,
    title: "آزمون فاز ۳ — تکلیف مجری A با رونوشت B",
    mainDgIds: [dirAUser.id], cc: [users.find((u) => u.username === "kaydian")?.id],
    deadlineDate: tomorrowKey, deadlineMin: 600, expectedAction: "اقدام آزمونی",
  });
  const a1Id = a1.body?.data?.assignment?.id;
  const dirRows = (await api(dirA, "GET", "/api/assignments")).body?.data?.assignments ?? [];
  const a1ForDir = dirRows.find((x) => x.id === a1Id);
  const secRows = (await api(sec, "GET", "/api/assignments")).body?.data?.assignments ?? [];
  const a1ForSec = secRows.find((x) => x.id === a1Id);
  record(
    "T4a",
    "مدیرکل مجری: پاسخ‌گویی و تمدید دارد؛ ویرایش/حذف اصل تکلیف و تصمیم تمدید ندارد",
    a1ForDir && a1ForDir.actions?.canRespond === true && a1ForDir.actions?.canRequestExtension === true &&
      a1ForDir.actions?.canUpdate === false && a1ForDir.actions?.canDelete === false && a1ForDir.actions?.canDecideExtension === false,
    `respond=${a1ForDir?.actions?.canRespond} update=${a1ForDir?.actions?.canUpdate}`,
  );
  record(
    "T4b",
    "مسئول دفتر: مدیریت کامل تکلیف دارد اما تصمیم تمدید ندارد (قفل)",
    a1ForSec?.actions?.canUpdate === true && a1ForSec?.actions?.canDelete === true && a1ForSec?.actions?.canDecideExtension === false,
    `update=${a1ForSec?.actions?.canUpdate} decide=${a1ForSec?.actions?.canDecideExtension}`,
  );

  // ---------- T5: پنهان‌کردن منو تنها لایه امنیت نیست — API مستقل رد می‌کند ----------
  const t5a = await api(dirA, "GET", "/api/access/users");
  const t5b = await api(dirA, "PATCH", "/api/assignments", {});
  const t5c = await api(dirA, "POST", "/api/assignments", {
    docType: "note", regDate: todayKey, title: "تلاش غیرمجاز مدیرکل",
    mainDgIds: [dirAUser.id], deadlineDate: tomorrowKey, deadlineMin: 600, expectedAction: "x",
  });
  record(
    "T5",
    "URL/API مستقیم غیرمجاز رد می‌شود (۴۰۳) — منو تنها لایه نیست",
    t5a.status === 403 && t5c.status === 403,
    `access-users=${t5a.status} create-assignment=${t5c.status}`,
  );

  // ---------- T6: افشا — پاسخ مجری برای رونوشت ماسک می‌شود ----------
  await api(dirA, "POST", `/api/assignments/${a1Id}/progress`, {
    progress: 60, lastAction: "پاسخ محرمانهٔ مجری A در آزمون فاز ۳",
  });
  const dirBRows = (await api(dirB, "GET", "/api/assignments")).body?.data?.assignments ?? [];
  const a1ForB = dirBRows.find((x) => x.id === a1Id);
  record(
    "T6",
    "مدیرکل ب (رونوشت) پاسخ مدیرکل الف را در تکلیف مشترک نمی‌بیند و دکمهٔ پاسخ ندارد",
    a1ForB && a1ForB.lastAction === "" && Number(a1ForB.progress) === 0 && a1ForB.actions?.canRespond === false,
    `lastAction="${a1ForB?.lastAction ?? "?"}" respond=${a1ForB?.actions?.canRespond}`,
  );

  // ---------- T7: مخاطبین — گیت جدید contacts ----------
  const t7a = await api(sec, "GET", "/api/contacts");
  const t7b = await api(dirA, "GET", "/api/contacts");
  record(
    "T7",
    "مخاطبین: مسئول دفتر می‌بیند (۲۰۰)؛ مدیرکل رد می‌شود (۴۰۳ — قفل سقف)",
    t7a.status === 200 && t7b.status === 403,
    `sec=${t7a.status} dir=${t7b.status}`,
  );

  // ---------- T8: مسئول دفتر بدون اختیار تصمیم تمدید می‌ماند ----------
  const extReq = await api(dirA, "POST", `/api/assignments/${a1Id}/extension`, {
    newDate: tomorrowKey, newMin: 600, reason: "درخواست تمدید آزمون فاز ۳",
  });
  const t8 = await api(sec, "PATCH", `/api/assignments/${a1Id}/extension`, { approve: true });
  record(
    "T8",
    "مسئول دفتر تأیید/رد تمدید نمی‌تواند (۴۰۳ فارسی)",
    extReq.status === 200 && t8.status === 403 && (t8.body?.error ?? "").includes("معاون"),
    `req=${extReq.status} decide=${t8.status}`,
  );

  // ---------- T9: کش کاربر قبلی پس از خروج باقی نمی‌ماند ----------
  const s1 = dirA; // نشست فعلی مدیرکل الف
  await api(s1, "POST", "/api/auth/logout");
  const afterLogout = await api(s1, "GET", "/api/auth/me");
  const s2 = await login("abedi");
  const afterReLogin = (await api(s2, "GET", "/api/auth/me")).body?.data;
  record(
    "T9",
    "پس از خروج، نشست قبلی مرده است؛ ورود مجدد مجوزهای تازه می‌گیرد",
    afterLogout.body?.data?.user === null && afterReLogin.user?.userRole === "director" &&
      Array.isArray(afterReLogin.permissions) && afterReLogin.permissions.length > 0,
    `old=${afterLogout.body?.data?.user === null ? "dead" : "ALIVE"}`,
  );
  dirA = s2;

  // ---------- T10: پوشش مجوزهای رجیستری در کاتالوگ ----------
  const permsInCatalog = (ov.permissions ?? []).map((p) => p.id);
  const registryPerms = [...new Set(MENU.flatMap((m) => m.perms ?? []))];
  const missing = registryPerms.filter((p) => !permsInCatalog.includes(p));
  record(
    "T10",
    "هر مجوزی که رجیستری منو استفاده می‌کند در کاتالوگ سرور موجود است",
    missing.length === 0,
    missing.length ? `missing=${missing.join(",")}` : `${registryPerms.length} perm ok`,
  );

  // ---------- پاکسازی ----------
  if (a1Id) await api(sec, "DELETE", `/api/assignments/${a1Id}`);
  if (m1Id) await api(sec, "DELETE", `/api/meetings/${m1Id}`);
  if (m2Id) await api(dirA, "DELETE", `/api/meetings/${m2Id}`);
  const cleanup = await api(boss, "GET", "/api/access/users?q=expert-test");
  const expUser = cleanup.body?.data?.users?.find((u) => u.username === "expert-test");
  if (expUser) await api(boss, "DELETE", `/api/users/${expUser.id}`);

  console.log("\n────────────── جمع‌بندی فاز ۳ ──────────────");
  console.log(`PASS: ${passCount} | FAIL: ${failCount}`);
  if (failCount > 0) {
    for (const r of results.filter((x) => !x.ok)) console.log(` - ${r.id}: ${r.title}`);
    process.exitCode = 1;
  }
}

main().catch((e) => {
  console.error("خطای اجرای آزمون:", e);
  process.exitCode = 1;
});
