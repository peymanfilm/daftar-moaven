#!/usr/bin/env node
/**
 * آزمون پذیرش اصلاحات این مرحله — اجرا روی سرور آزمون (127.0.0.1:3001) با دیتابیس محلی 55432.
 *   LB*: حفاظت آخرین معاون فعال در سه مسیر (تنزل نقش / غیرفعال‌سازی / حذف) با هم‌زمانیِ دو معاونِ آخر
 *   RC*: شمارش ارجاع mission_companions در حذف کاربر
 *   DOC*: پاک‌سازی Doc در تراکنش حذف تکلیف + رفتار RESTRICT
 * دادهٔ آزمون همگی ساختگی است و در پایان پاک می‌شود. هیچ محیط دیگری هدف نیست.
 */
import { Client } from "pg";
import { PrismaClient } from "@prisma/client";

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

const pg = new Client({ host: "127.0.0.1", port: 55432, user: "postgres", database: "daftar_moaven" });
const prisma = new PrismaClient();
async function dbOne(sql, params = []) {
  const r = await pg.query(sql, params);
  return r.rows[0];
}
const activeBossCount = async () =>
  (await dbOne('SELECT count(*)::int AS c FROM users WHERE "userRole" = \'boss\' AND "isActive" AND "deletedAt" IS NULL')).c;
const findUser = async (username) =>
  dbOne('SELECT id, username, "userRole" AS role, "isActive", "deletedAt" FROM users WHERE username = $1', [username]);

const SEED_BOSS = "abedinejad";
const DEMOTE = { role: "director", reason: "آزمون هم‌زمانی اصلاح last-boss" };

async function main() {
  await pg.connect();
  let boss = await login(SEED_BOSS);
  const sec = await login("mehabadi");

  const todayKey = new Date().toISOString().slice(0, 10);
  const tomorrowKey = new Date(Date.now() + 86400000).toISOString().slice(0, 10);

  // بازیابی وضعیت پس از اجراهای قبلی (کاربر ساختگی باقی‌مانده؟)
  const leftover = await findUser("boss2-test");
  if (leftover) {
    await api(boss, "DELETE", `/api/users/${leftover.id}`);
    await pg.query("DELETE FROM users WHERE username = 'boss2-test'").catch(() => {});
  }

  // ---------- LB0: ساخت معاون دومِ ساختگی (با این دو: فقط دو معاون فعال داریم) ----------
  const mk = await api(boss, "POST", "/api/users", {
    name: "معاون ساختگی آزمون",
    roleTitle: "آزمون اصلاح",
    userRole: "boss",
    username: "boss2-test",
    phone: "09120000011",
    color: "#64748b",
    password: PASSWORD,
  });
  const u2 = await findUser("boss2-test");
  record("LB0", "ایجاد معاون دوم ساختگی → دقیقاً دو معاون فعال", mk.status === 201 && (await activeBossCount()) === 2, `status=${mk.status} bosses=${await activeBossCount()}`);
  if (!u2) throw new Error("دادهٔ آزمون فراهم نشد");

  /** اگر معاون اصلی تنزل خورد، با نشست معاون ساختگی بازگردانده می‌شود و بالعکس */
  async function restorePair() {
    const seedU = await findUser(SEED_BOSS);
    if (seedU.role !== "boss") {
      const u2Now = await findUser("boss2-test");
      if (u2Now && u2Now.role === "boss" && u2Now.isActive) {
        const sess = await login("boss2-test");
        const r = await api(sess, "PATCH", `/api/access/users/${seedU.id}/role`, { role: "boss", reason: "بازگرداندن پس از آزمون" });
        if (r.status !== 200) throw new Error(`restore seed boss failed: ${r.status}`);
      }
    }
    const u2Now = await findUser("boss2-test");
    if (u2Now && u2Now.role !== "boss") {
      const r = await api(boss, "PATCH", `/api/access/users/${u2Now.id}/role`, { role: "boss", reason: "بازگرداندن پس از آزمون" });
      if (r.status !== 200) throw new Error(`restore u2 role failed: ${r.status}`);
    }
    if (u2Now && !u2Now.isActive) {
      const r = await api(boss, "PATCH", `/api/users/${u2Now.id}`, { isActive: true });
      if (r.status !== 200) throw new Error(`reactivate u2 failed: ${r.status}`);
    }
  }

  // ---------- LB1: تنزل هم‌زمانِ دو معاونِ آخر از مسیر RBAC → دقیقاً یکی موفق ----------
  {
    const [rSeed, rU2] = await Promise.all([
      api(boss, "PATCH", `/api/access/users/${(await findUser(SEED_BOSS)).id}/role`, DEMOTE),
      api(boss, "PATCH", `/api/access/users/${u2.id}/role`, DEMOTE),
    ]);
    const okPair = [rSeed.status, rU2.status].sort().join(",") === "200,409";
    record("LB1", "هم‌زمانی تنزل دو معاون آخر (RBAC) → دقیقاً یکی 200 و دیگری 409", okPair, `seed=${rSeed.status} u2=${rU2.status} msg=${(rSeed.status === 409 ? rSeed.body?.error : rU2.body?.error) ?? ""}`);
    record("LB1b", "پس از هم‌زمانی، حداقل یک معاون فعال باقی است", (await activeBossCount()) >= 1, `activeBosses=${await activeBossCount()}`);
    await restorePair();
    boss = await login(SEED_BOSS);
  }

  // ---------- LB2: هم‌زمانی بین‌مسیری — غیرفعال‌سازی (users) × تنزل (RBAC) ----------
  {
    const [deact, dem] = await Promise.all([
      api(boss, "PATCH", `/api/users/${(await findUser("boss2-test")).id}`, { isActive: false }),
      api(boss, "PATCH", `/api/access/users/${(await findUser(SEED_BOSS)).id}/role`, DEMOTE),
    ]);
    const okPair = [deact.status, dem.status].sort().join(",") === "200,409";
    record("LB2", "غیرفعال‌سازی معاون دوم × تنزل معاون اصلی (هم‌زمان) → دقیقاً یکی موفق", okPair, `deact=${deact.status} demote=${dem.status}`);
    record("LB2b", "پس از هم‌زمانی بین‌مسیری، حداقل یک معاون فعال باقی است", (await activeBossCount()) >= 1, `activeBosses=${await activeBossCount()}`);
    await restorePair();
    boss = await login(SEED_BOSS);
  }

  // ---------- LB3: هم‌زمانی بین‌مسیری — حذف معاون دوم (users DELETE) × تنزل معاون اصلی ----------
  {
    const [del, dem] = await Promise.all([
      api(boss, "DELETE", `/api/users/${(await findUser("boss2-test")).id}`),
      api(boss, "PATCH", `/api/access/users/${(await findUser(SEED_BOSS)).id}/role`, DEMOTE),
    ]);
    const okPair = [del.status, dem.status].sort().join(",") === "200,409";
    record("LB3", "حذف معاون دوم × تنزل معاون اصلی (هم‌زمان) → دقیقاً یکی موفق", okPair, `delete=${del.status}(${del.body?.data?.mode ?? ""}) demote=${dem.status}`);
    record("LB3b", "پس از هم‌زمانی حذف×تنزل، حداقل یک معاون فعال باقی است", (await activeBossCount()) >= 1, `activeBosses=${await activeBossCount()}`);
    await restorePair();
    boss = await login(SEED_BOSS);
    // پاک‌سازی معاون ساختگی برای ادامهٔ سناریوها
    const u2Now = await findUser("boss2-test");
    if (u2Now) await api(boss, "DELETE", `/api/users/${u2Now.id}`);
  }

  // ---------- LB4: تنها معاونِ سامانه — تکی و هم‌زمان (رفتار T5/T6 با گارد جدید) ----------
  {
    const only = (await activeBossCount()) === 1;
    const t5 = await api(boss, "PATCH", `/api/access/users/${(await findUser(SEED_BOSS)).id}/role`, DEMOTE);
    record("LB4a", "تنزل تکیِ تنها معاون فعال → 409 با پیام فارسی", only && t5.status === 409 && (t5.body?.error ?? "").includes("معاون"), `status=${t5.status}`);
    const [s1, s2] = await Promise.all([
      api(boss, "PATCH", `/api/access/users/${(await findUser(SEED_BOSS)).id}/role`, { role: "director", reason: "هم‌زمانی ۱" }),
      api(boss, "PATCH", `/api/access/users/${(await findUser(SEED_BOSS)).id}/role`, { role: "director", reason: "هم‌زمانی ۲" }),
    ]);
    record("LB4b", "دو درخواست هم‌زمان روی همان آخرین معاون → هر دو 409", s1.status === 409 && s2.status === 409, `statuses=${s1.status}/${s2.status}`);
  }

  // ---------- LB5: هم‌زمانی سه‌راههٔ مختلط (سه مسیر مختلف روی سه معاون) ----------
  {
    const mk3 = await api(boss, "POST", "/api/users", {
      name: "معاون سوم ساختگی", roleTitle: "آزمون اصلاح", userRole: "boss", username: "boss3-test", phone: "09120000012", color: "#64748b", password: PASSWORD,
    });
    const u2 = await findUser("boss2-test");
    if (!u2) {
      await api(boss, "POST", "/api/users", {
        name: "معاون دوم ساختگی", roleTitle: "آزمون اصلاح", userRole: "boss", username: "boss2-test", phone: "09120000011", color: "#64748b", password: PASSWORD,
      });
    }
    const u2b = await findUser("boss2-test");
    const u3 = await findUser("boss3-test");
    record("LB5-setup", "سه معاون فعال برای هم‌زمانی سه‌راهه", mk3.status === 201 && Boolean(u2b && u3) && (await activeBossCount()) === 3, `activeBosses=${await activeBossCount()}`);

    const [rS, rD, rX] = await Promise.all([
      api(boss, "PATCH", `/api/access/users/${(await findUser(SEED_BOSS)).id}/role`, DEMOTE),
      api(boss, "PATCH", `/api/users/${u2b.id}`, { isActive: false }),
      api(boss, "DELETE", `/api/users/${u3.id}`),
    ]);
    const statuses = [rS.status, rD.status, rX.status];
    const onlyControlled = statuses.every((s) => s === 200 || s === 409);
    const successes = statuses.filter((s) => s === 200).length;
    const fails = statuses.filter((s) => s === 409).length;
    const failMsgs = [rS, rD, rX].filter((r) => r.status === 409).map((r) => r.body?.error ?? "");
    // کدام مسیر 409 می‌گیرد به ترتیب سریال‌شدن تراکنش‌ها بستگی دارد؛ مهم این است که
    // فقط پیام‌های گارد (معاون/رئیس) برگردد و invariant حفظ شود
    record(
      "LB5",
      "سه‌راههٔ مختلط (تنزل RBAC × غیرفعال‌سازی × حذف) → فقط یک مسیر بلاک می‌شود با پیام گارد",
      onlyControlled && successes >= 1 && fails >= 1 && successes <= 2 && failMsgs.every((m) => m.includes("معاون") || m.includes("رئیس")),
      `statuses=${statuses.join("/")} successes=${successes} fails=${fails} msg=${failMsgs[0] ?? ""}`,
    );
    record("LB5b", "پس از سه‌راههٔ مختلط، حداقل یک معاون فعال باقی است", (await activeBossCount()) >= 1, `activeBosses=${await activeBossCount()}`);

    // بازیابی: هر معاون فعالِ ساختگی می‌تواند نقش معاون اصلی را برگرداند
    const seedU = await findUser(SEED_BOSS);
    if (seedU.role !== "boss") {
      const activeDummy = [await findUser("boss2-test"), await findUser("boss3-test")].find((u) => u && u.role === "boss" && u.isActive);
      if (!activeDummy) throw new Error("بازیابی سه‌راهه ناممکن شد — معاون فعالی باقی نماند؟");
      const sess = await login(activeDummy.username);
      const r = await api(sess, "PATCH", `/api/access/users/${seedU.id}/role`, { role: "boss", reason: "بازیابی پس از سه‌راهه" });
      if (r.status !== 200) throw new Error(`restore seed after 3way failed: ${r.status}`);
      boss = await login(SEED_BOSS);
    }
    // پاک‌سازی هر دو معاون ساختگی (فعال‌سازی در صورت نیاز، سپس حذف)
    for (const username of ["boss2-test", "boss3-test"]) {
      const u = await findUser(username);
      if (!u) continue;
      if (!u.isActive) await api(boss, "PATCH", `/api/users/${u.id}`, { isActive: true });
      const d = await api(boss, "DELETE", `/api/users/${u.id}`);
      if (d.status !== 200) throw new Error(`cleanup ${username} failed: ${d.status}`);
    }
    boss = await login(SEED_BOSS);
  }

  // ---------- RC1: حذف کاربرِ تنها-همسفرِ ماموریت → بایگانی، نه خطای FK/500 ----------
  {
    const comp = await findUser("companion-test");
    if (!comp) {
      const mkc = await api(boss, "POST", "/api/users", {
        name: "کاربر ساختگی همسفری", roleTitle: "آزمون", userRole: "expert", username: "companion-test", phone: "09120000099", color: "#94a3b8", password: PASSWORD,
      });
      if (mkc.status !== 201) throw new Error("ساخت کاربر همسفری ناموفق");
    }
    const mission = await dbOne("SELECT id FROM missions LIMIT 1");
    if (!mission) {
      await pg.query(
        'INSERT INTO missions (id, title, destination, "startDate", "endDate", note, "isClosed", "createdAt", "updatedAt") VALUES (gen_random_uuid()::text, $1, $2, now(), now(), \'\', false, now(), now())',
        ["ماموریت ساختگی آزمون", "تهران — آزمون"],
      );
    }
    const m = await dbOne("SELECT id FROM missions WHERE title = $1", ["ماموریت ساختگی آزمون"]);
    const compId = (await findUser("companion-test")).id;
    await pg.query('INSERT INTO mission_companions (id, "missionId", "userId", "createdAt") VALUES (gen_random_uuid()::text, $1, $2, now()) ON CONFLICT DO NOTHING', [m.id, compId]);

    const delRes = await api(boss, "DELETE", `/api/users/${compId}`);
    record(
      "RC1",
      "حذف کاربرِ تنها-همسفرِ ماموریت → بایگانی 200 (نه خطای FK/500)",
      delRes.status === 200 && delRes.body?.data?.mode === "archived" && (delRes.body?.data?.references ?? 0) >= 1,
      `status=${delRes.status} mode=${delRes.body?.data?.mode} refs=${delRes.body?.data?.references}`,
    );
    const after = await dbOne('SELECT "deletedAt" IS NOT NULL AS archived, "isActive" AS active FROM users WHERE id = $1', [compId]);
    record("RC1b", "کاربر همسفر بایگانی شد (deletedAt ثبت، isActive=false)", after?.archived === true && after?.active === false, JSON.stringify(after ?? {}));
  }

  // ---------- DOC1/DOC2: RESTRICT + پاک‌سازی Doc در تراکنش حذف تکلیف ----------
  {
    const director = await dbOne("SELECT id FROM users WHERE \"userRole\" = 'director' AND \"isActive\" AND \"deletedAt\" IS NULL LIMIT 1");
    const a = await api(sec, "POST", "/api/assignments", {
      docType: "note",
      letterNo: "آزمون-۲",
      regDate: todayKey,
      title: "تکلیف آزمون اصلاح — Doc",
      mainDgIds: [director.id],
      deadlineDate: tomorrowKey,
      deadlineMin: 600,
      expectedAction: "آزمون حذف و پاک‌سازی Doc",
    });
    const assignmentId = a.body?.data?.assignment?.id;
    record("DOC0", "ایجاد تکلیف آزمونی با سند نامه", Boolean(assignmentId), `status=${a.status}`);
    const docRow = await dbOne('SELECT "noteDocId" FROM assignments WHERE id = $1', [assignmentId]);
    let blocked = false;
    try {
      await pg.query("DELETE FROM note_docs WHERE id = $1", [docRow?.noteDocId]);
    } catch (e) {
      blocked = /foreign key/i.test(String(e?.message ?? ""));
    }
    record("DOC1", "حذف مستقل سندِ متعلق به تکلیف → خطای FK (RESTRICT فعال)", blocked === true, blocked ? "FK violation" : "بدون بلاک حذف شد؟!");

    // DOC3: سند نمی‌تواند بین دو تکلیف مشترک شود (یکتایی ستون DocId) → پاک‌سازی Doc در حذف
    // تکلیف هرگز سندِ یک تکلیفِ دیگر را حذف نمی‌کند
    let uniqueBlocked = false;
    let uniqueCode = "";
    try {
      await pg.query(
        'INSERT INTO assignments (id, "docType", "letterNo", title, "regDate", "deadlineDate", "deadlineMin", "expectedAction", "mainDgId", "noteDocId", "createdAt", "updatedAt") VALUES (gen_random_uuid()::text, \'note\', \'آزمون-۴\', \'تلاش اشتراک سند\', $1, $2, 600, \'آزمون\', $3, $4, now(), now())',
        [todayKey, tomorrowKey, director.id, docRow?.noteDocId],
      );
    } catch (e) {
      uniqueCode = String(e?.code ?? "");
      uniqueBlocked = uniqueCode === "23505" || /duplicate key|unique/i.test(String(e?.message ?? ""));
    }
    record("DOC3", "سند مشترک بین دو تکلیف ناممکن است (یکتایی noteDocId)", uniqueBlocked === true, uniqueBlocked ? `unique violation (${uniqueCode})` : `تست بی‌اثر/اشتراک ممکن (code=${uniqueCode})؟!`);

    const delA = await api(sec, "DELETE", `/api/assignments/${assignmentId}`);
    const aGone = await dbOne("SELECT count(*)::int AS c FROM assignments WHERE id = $1", [assignmentId]);
    const docGone = await dbOne("SELECT count(*)::int AS c FROM note_docs WHERE id = $1", [docRow?.noteDocId ?? ""]);
    record(
      "DOC2",
      "حذف تکلیف → سند آن هم در همان تراکنش پاک می‌شود (بدون یتیم جدید)",
      delA.status === 200 && aGone.c === 0 && docGone.c === 0,
      `delete=${delA.status} assignment=${aGone.c} doc=${docGone.c}`,
    );
  }

  // ---------- RB1: شکست در میانهٔ تراکنش حذف تکلیف → rollback کامل ----------
  {
    const director = await dbOne("SELECT id FROM users WHERE \"userRole\" = 'director' AND \"isActive\" AND \"deletedAt\" IS NULL LIMIT 1");
    const a = await prisma.assignment.create({
      data: {
        docType: "note",
        letterNo: "آزمون-۳",
        title: "تکلیف آزمون rollback",
        regDate: new Date(),
        deadlineDate: new Date(Date.now() + 86400000),
        deadlineMin: 600,
        expectedAction: "آزمون یکپارچگی تراکنش",
        mainDg: { connect: { id: director.id } },
        noteDoc: { create: { context: "سند آزمون rollback" } },
      },
      include: { noteDoc: true },
    });
    let rolledBack = false;
    try {
      await prisma.$transaction(async (tx) => {
        await tx.assignment.delete({ where: { id: a.id } });
        // شبیه‌سازی شکست در میانهٔ تراکنش (پس از حذف تکلیف، پیش از پاک‌سازی سند)
        throw new Error("simulated-failure-mid-tx");
      });
    } catch (e) {
      rolledBack = String(e?.message ?? "").includes("simulated-failure-mid-tx");
    }
    const alive = await prisma.assignment.findUnique({ where: { id: a.id }, select: { id: true, noteDocId: true } });
    record(
      "RB1",
      "شکست میانهٔ تراکنش → rollback کامل؛ تکلیف و سند هر دو سرجایشان (نصفه‌کار حذف نمی‌شود)",
      rolledBack === true && Boolean(alive) && Boolean(alive?.noteDocId),
      `rolledBack=${rolledBack} assignmentAlive=${Boolean(alive)} docAlive=${Boolean(alive?.noteDocId)}`,
    );
    // پاک‌سازی از مسیر واقعی سرویس (حذف موفق → رفتار DOC2)
    const delA = await api(sec, "DELETE", `/api/assignments/${a.id}`);
    const docGone = await dbOne("SELECT count(*)::int AS c FROM note_docs WHERE id = $1", [alive?.noteDocId ?? ""]);
    record("RB1b", "پس از rollback، حذف واقعی تکلیف همچنان سالم است", delA.status === 200 && docGone.c === 0, `delete=${delA.status} doc=${docGone.c}`);
  }

  // ---------- RC2: پس از حذف ماموریت آزمون، کاربر بایگانی‌شدهٔ همسفر قابل حذف قطعی است ----------
  {
    await pg.query("DELETE FROM missions WHERE title = $1", ["ماموریت ساختگی آزمون"]);
    const comp = await findUser("companion-test");
    if (comp) {
      const del2 = await api(boss, "DELETE", `/api/users/${comp.id}`);
      record("RC2", "حذف قطعی کاربر بایگانی پس از رفع ارجاع → 200 deleted", del2.status === 200 && del2.body?.data?.mode === "deleted", `mode=${del2.body?.data?.mode} refs=${del2.body?.data?.references}`);
    }
  }

  // ---------- وضعیت پایانی: معاون اصلی و دادهٔ seed دست‌نخورده ----------
  {
    const seedU = await findUser(SEED_BOSS);
    const bosses = await activeBossCount();
    record("FIN1", "معاون اصلی نقش boss و فعال است", seedU.role === "boss" && seedU.isActive && !seedU.deletedAt, `role=${seedU.role}`);
    record("FIN2", "دقیقاً یک معاون فعال باقی است (وضعیت seed)", bosses === 1, `activeBosses=${bosses}`);
    const leftovers = await dbOne("SELECT count(*)::int AS c FROM users WHERE username IN ('boss2-test','boss3-test','companion-test')");
    record("FIN3", "کاربران ساختگی آزمون پاک‌سازی شدند", leftovers.c === 0, `leftover=${leftovers.c}`);
  }

  console.log("\n────────────── جمع‌بندی اصلاحات ──────────────");
  console.log(`PASS: ${passCount} | FAIL: ${failCount}`);
  if (failCount > 0) {
    console.log("موردهای ردشده:");
    for (const r of results.filter((x) => !x.ok)) console.log(` - ${r.id}: ${r.title}`);
    process.exitCode = 1;
  }
  await pg.end();
}

main()
  .catch((e) => {
    console.error("خطای اجرای آزمون:", e);
    process.exitCode = 1;
  })
  .finally(async () => {
    await pg.end().catch(() => {});
    await prisma.$disconnect().catch(() => {});
    process.exit(process.exitCode ?? 0);
  });
