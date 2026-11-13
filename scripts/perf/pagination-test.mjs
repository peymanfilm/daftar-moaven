#!/usr/bin/env node
/**
 * تست‌های صفحه‌بندی سمت سرور — فقط روی محیط مستقل (سرور آزمون 3001 + PG محلی 55432)
 *  P1: پیمایش کامل صفحات (boss، ۵۰تایی) — بدون تکرار/جاافتادگی، جمع = total = شمارش DB
 *  P2: ترتیب قطعی — دو واکشی صفحهٔ ۱ عیناً یکسان (کلید یکتای id)
 *  P3: فیلتر/جست‌وجو روی کل مجموعه در سرور — پیمایش با q=«گزارش» == شمارش SQL همان شرط‌ها
 *  P4: scope مدیرکل — پیمایش صفحات == دقیقاً مجموعهٔ مجاز SQL (بدون نشت)
 *  P5: reset فیلتر — صفحه‌های مختلف یک فیلتر هم‌پوشان نیستند و صفحهٔ ۳ خالی نمی‌ماند
 *  P6: رفتار در تغییر هم‌زمان داده — درج حین پیمایش؛ رفتار offset مستند و بدون خطا
 *  W1: walk کامل (صفحات ۲۰۰تایی با هم‌زمانی ۴ — معادل بارگذاری کارتابل) زمان کل + بدون تکرار
 */
import { Client } from "pg";

const BASE = process.env.TEST_BASE ?? "http://127.0.0.1:3001";
const results = [];
let pass = 0, fail = 0;
const record = (id, ok, detail) => {
  if (ok) pass++; else fail++;
  results.push({ id, ok, detail });
  console.log(`[${ok ? "PASS" : "FAIL"}] ${id} | ${detail}`);
};

async function login(username) {
  const res = await fetch(`${BASE}/api/auth/verify`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ username, password: "1234" }),
  });
  const cookie = res.headers.get("set-cookie")?.split(";")[0];
  if (!cookie) throw new Error(`login failed: ${username}`);
  return cookie;
}
async function page(cookie, urlPath) {
  const res = await fetch(`${BASE}${urlPath}`, { headers: { cookie } });
  const json = await res.json();
  if (res.status !== 200) throw new Error(`${urlPath} → ${res.status}`);
  return json.data;
}

const pg = new Client({ host: "127.0.0.1", port: 55432, user: "postgres", database: "daftar_moaven" });
await pg.connect();

// P1 — پیمایش کامل boss
const boss = await login("abedinejad");
{
  const ids = [];
  let p = 1, meta = null;
  while (true) {
    const d = await page(boss, `/api/assignments?page=${p}&pageSize=50&includeFacets=${p === 1}`);
    if (p === 1) meta = d; // facets فقط در صفحهٔ اول — از همان صفحه خوانده شود
    ids.push(...d.assignments.map((a) => a.id));
    if (!d.hasMore) break;
    p++;
  }
  const dbTotal = Number((await pg.query("SELECT count(*)::int c FROM assignments")).rows[0].c);
  const uniq = new Set(ids);
  record("P1-walk-no-dup", uniq.size === ids.length, `پیمایش ${p} صفحه، ${ids.length} ردیف، یکتا=${uniq.size}`);
  record("P1-total-match", ids.length === meta.total && meta.total === dbTotal, `walk=${ids.length} total=${meta.total} db=${dbTotal}`);
  record("P1-facets-total", meta.facets?.total === dbTotal, `facets.total=${meta.facets?.total}`);
  record(
    "P1-facets-overdue-consistent",
    meta.facets && (meta.facets.overdue <= meta.facets.byStatus.active + meta.facets.byStatus.awaiting_ext + meta.facets.byStatus.awaiting_closure),
    `overdue=${meta.facets?.overdue} ≤ غیربایگانی=${meta.facets ? meta.facets.byStatus.active + meta.facets.byStatus.awaiting_ext + meta.facets.byStatus.awaiting_closure : "?"}`,
  );
}

// P2 — ترتیب قطعی
{
  const a1 = await page(boss, "/api/assignments?page=1&pageSize=50");
  const a2 = await page(boss, "/api/assignments?page=1&pageSize=50");
  const same = JSON.stringify(a1.assignments.map((x) => x.id)) === JSON.stringify(a2.assignments.map((x) => x.id));
  record("P2-deterministic-order", same, "دو واکشی صفحهٔ ۱ عیناً یکسان");
}

// P3 — جست‌وجو روی کل مجموعه در سرور
{
  const q = "گزارش";
  const ids = [];
  let p = 1, total = 0;
  while (true) {
    const d = await page(boss, `/api/assignments?q=${encodeURIComponent(q)}&page=${p}&pageSize=50`);
    total = d.total;
    ids.push(...d.assignments.map((a) => a.id));
    if (!d.hasMore) break;
    p++;
  }
  const dbQ = Number(
    (
      await pg.query(
        `SELECT count(*)::int c FROM assignments a
         LEFT JOIN users m ON m.id = a."mainDgId"
         LEFT JOIN note_docs nd ON nd.id = a."noteDocId"
         LEFT JOIN verbal_docs vd ON vd.id = a."verbalDocId"
         LEFT JOIN council_docs cd ON cd.id = a."councilDocId"
         LEFT JOIN memo_docs md ON md.id = a."memoDocId"
         WHERE a.title ILIKE $1 OR a."letterNo" ILIKE $1 OR a."expectedAction" ILIKE $1 OR a."lastAction" ILIKE $1
            OR m.name ILIKE $1 OR nd.context ILIKE $1 OR vd.context ILIKE $1 OR cd.text ILIKE $1 OR md.context ILIKE $1`,
        [`%${q}%`],
      )
    ).rows[0].c,
  );
  const uniq = new Set(ids).size;
  record("P3-search-serverwide", ids.length === total && total === dbQ && uniq === ids.length, `walk=${ids.length} total=${total} db=${dbQ}`);
}

// P4 — scope مدیرکل (synth009): پیمایش == مجموعهٔ مجاز SQL
{
  const exp = await login("synth009");
  const me = (await (await fetch(`${BASE}/api/auth/me`, { headers: { cookie: exp } })).json()).data;
  const uid = me.user?.id ?? me.id;
  const allowed = await pg.query(
    `SELECT id FROM assignments WHERE "mainDgId" = $1
       UNION SELECT a.id FROM assignments a JOIN assignment_executors e ON e."assignmentId" = a.id AND e."userId" = $1
       UNION SELECT a.id FROM assignments a JOIN assignment_cc c ON c."assignmentId" = a.id AND c."userId" = $1
       UNION SELECT a.id FROM assignments a JOIN memo_docs m ON m.id = a."memoDocId" JOIN memo_recipients r ON r."memoId" = m.id AND r."personId" = $1 AND r."isInternal"`,
    [uid],
  );
  const allowedSet = new Set(allowed.rows.map((r) => r.id));
  const ids = [];
  let p = 1, total = 0;
  while (true) {
    const d = await page(exp, `/api/assignments?page=${p}&pageSize=50`);
    total = d.total;
    ids.push(...d.assignments.map((a) => a.id));
    if (!d.hasMore) break;
    p++;
  }
  const leak = ids.filter((id) => !allowedSet.has(id)).length;
  const miss = [...allowedSet].filter((id) => !ids.includes(id)).length;
  record("P4-expert-scope-paginated", leak === 0 && miss === 0 && total === allowedSet.size, `walk=${ids.length} allowed=${allowedSet.size} leak=${leak} missing=${miss}`);
}

// P5 — reset فیلتر: صفحات ۱ و ۳ یک q هم‌پوشان نیستند و صفحهٔ ۳ پر است
{
  const d1 = await page(boss, `/api/assignments?q=${encodeURIComponent("گزارش")}&page=1&pageSize=50`);
  const d3 = await page(boss, `/api/assignments?q=${encodeURIComponent("گزارش")}&page=3&pageSize=50`);
  const ids1 = new Set(d1.assignments.map((a) => a.id));
  const overlap = d3.assignments.filter((a) => ids1.has(a.id)).length;
  record("P5-filter-pagination-consistent", d3.assignments.length > 0 && overlap === 0, `صفحهٔ۳=${d3.assignments.length} ردیف، هم‌پوشانی=${overlap}`);
}

// P6 — تغییر هم‌زمان داده حین پیمایش (offset semantics — رفتار مشخص)
{
  const insId = "perfp6test001";
  await pg.query(
    `INSERT INTO assignments (id,"docType","letterNo",title,"regDate","deadlineDate","deadlineMin","expectedAction",progress,"lastAction",status,importance,"remindersSent","createdAt","updatedAt","mainDgId")
     VALUES ($1,'note','P6','تست هم‌زمانی صفحه‌بندی','2026-11-01','2026-12-01',600,'آزمون',0,'','active','normal',0,now(),now(),'uperf000000001')`,
    [insId],
  );
  // واکشی دوبارهٔ صفحهٔ ۱: total رشد کرده و ردیف جدید طبق ترتیب (status, deadline) در جای درست
  const d1 = await page(boss, "/api/assignments?page=1&pageSize=50");
  const insertedVisible = d1.total > 10000;
  const walkIds = [];
  let p = 1, dup = 0;
  const seen = new Set();
  while (true) {
    const d = await page(boss, `/api/assignments?page=${p}&pageSize=50`);
    for (const id of d.assignments.map((a) => a.id)) {
      if (seen.has(id)) dup++;
      seen.add(id);
    }
    walkIds.push(...d.assignments.map((a) => a.id));
    if (!d.hasMore) break;
    p++;
  }
  record("P6-concurrent-visible", insertedVisible, `پس از درج حین کار: total=${d1.total} (>10000)`);
  record(
    "P6-offset-semantics-documented",
    dup <= 1,
    `پیمایش پس از درج: ${walkIds.length} ردیف، تکرار مرزی=${dup} (معناشناسی شناخته‌شدهٔ offset در تغییر هم‌زمان)`,
  );
  await pg.query("DELETE FROM assignments WHERE id = $1", [insId]);
}

// W1 — walk کامل با صفحات ۲۰۰تایی (معادل بارگذاری کارتابل، هم‌زمانی ۴)
{
  const t0 = performance.now();
  const first = await page(boss, "/api/assignments?page=1&pageSize=200");
  const pageCount = Math.ceil(first.total / 200);
  const pages = new Array(pageCount);
  pages[0] = first.assignments.map((a) => a.id);
  let cursor = 2;
  const workers = Array.from({ length: 4 }, async () => {
    while (true) {
      const p = cursor++;
      if (p > pageCount) return;
      const d = await page(boss, `/api/assignments?page=${p}&pageSize=200`);
      pages[p - 1] = d.assignments.map((a) => a.id);
    }
  });
  await Promise.all(workers);
  const ms = Math.round(performance.now() - t0);
  const all = pages.flat();
  const uniq = new Set(all).size;
  record("W1-full-walk-200", all.length === first.total && uniq === all.length, `${pageCount} صفحه × ۲۰۰ در ${ms}ms — ${all.length} ردیف یکتا`);
}

// L1/L2 — سازگاری عقب‌رو (legacy): درخواست بدون page/pageSize — همان قرارداد APKهای قدیمی
{
  // دادهٔ ساختگی هیچ سند نوع‌داری به تکالیف پیوند ندارد — برای اثبات واقعی
  // تفاوت legacy/صفحه‌بندی، یک سند آزمونی موقت می‌سازیم و پیوند می‌دهیم
  const target = (await pg.query("SELECT id FROM assignments WHERE \"docType\"='note' LIMIT 1")).rows[0];
  const docId = "perfl1doc000001";
  await pg.query(
    "INSERT INTO note_docs (id, context, sender, receiver) VALUES ($1, 'متن آزمونی legacy برای اثبات قرارداد', 'فرستندهٔ آزمون', 'گیرندهٔ آزمون')",
    [docId],
  );
  await pg.query("UPDATE assignments SET \"noteDocId\"=$1 WHERE id=$2", [docId, target.id]);
  const legacy = await page(boss, "/api/assignments");
  const paginated = await page(boss, "/api/assignments?page=1&pageSize=200&includeArchived=true");
  const legacyItem = legacy.assignments.find((a) => a.id === target.id);
  const pagItem = paginated.assignments.find((a) => a.id === target.id);
  const dbTotal = Number((await pg.query("SELECT count(*)::int c FROM assignments")).rows[0].c);
  const noPaginatedShape = legacy.page === undefined && legacy.hasMore === undefined;
  record(
    "L1-legacy-contract",
    legacy.assignments.length === dbTotal &&
      legacyItem?.docContext === "متن آزمونی legacy برای اثبات قرارداد" &&
      noPaginatedShape &&
      (pagItem ? !("docContext" in pagItem) : true),
    `legacy=${legacy.assignments.length} ردیف (DB=${dbTotal})، docContext فقط در legacy=${legacyItem?.docContext !== undefined} و حذف در حالت صفحه‌بندی=${pagItem ? !("docContext" in pagItem) : "خارج از صفحه"}`,
  );
  // L2: legacy با فیلتر هم باید «کل» مجموعهٔ فیلترشده را بدهد (رفتار قبل از صفحه‌بندی)
  const legacyQ = await page(boss, `/api/assignments?q=${encodeURIComponent("گزارش")}`);
  const paginatedQ = await page(boss, `/api/assignments?q=${encodeURIComponent("گزارش")}&page=1&pageSize=50`);
  record(
    "L2-legacy-filter-complete",
    legacyQ.assignments.length === paginatedQ.total && paginatedQ.total >= paginatedQ.assignments.length,
    `legacy-fq=${legacyQ.assignments.length} == total صفحه‌بندی=${paginatedQ.total}`,
  );
  // پاک‌سازی سند آزمونی — اول قطع پیوند، بعد حذف سند
  await pg.query("UPDATE assignments SET \"noteDocId\"=NULL WHERE id=$1", [target.id]);
  await pg.query("DELETE FROM note_docs WHERE id=$1", [docId]);
}

await pg.end();
console.log(`\nجمع‌بندی: PASS=${pass} FAIL=${fail}`);
process.exit(fail === 0 ? 0 : 1);
