#!/usr/bin/env node
/**
 * EXPLAIN (ANALYZE, BUFFERS) پرس‌وجوهای کلیدی واکشی — شواهد تصمیم ایندکس.
 *   node scripts/perf/explain.mjs <phase>      → phase: before | after  (ذخیره در results/)
 *   node scripts/perf/explain.mjs candidates   → ساخت ایندکس‌های نامزد روی DB آزمون و EXPLAIN دوباره
 *   node scripts/perf/explain.mjs dropcands    → حذف ایندکس‌های نامزد
 *   node scripts/perf/explain.mjs writecost    → سنجش هزینهٔ نوشتن (insert/update) با/بدون ایندکس‌های نامزد
 * فقط روی PG مستقل 55432 اجرا شود.
 */
import { Client } from "pg";
import { mkdirSync, writeFileSync, readFileSync, existsSync } from "node:fs";
import path from "node:path";

const OUT = path.join(import.meta.dirname, "results");
mkdirSync(OUT, { recursive: true });
const phase = process.argv[2] || "before";

const CAND_INDEXES = [
  { name: "perf_idx_assign_status_deadline", ddl: `CREATE INDEX perf_idx_assign_status_deadline ON assignments (status, "deadlineDate", "deadlineMin")` },
  { name: "perf_idx_assign_createdat", ddl: `CREATE INDEX perf_idx_assign_createdat ON assignments ("createdAt" DESC)` },
];

async function db() {
  const c = new Client({ host: "127.0.0.1", port: 55432, user: "postgres", database: "daftar_moaven" });
  await c.connect();
  return c;
}

/** SQL نمایندهٔ مسیرها — از dump واقعی pg_stat_statements برداشته شده (پارامترها literal شده) */
function loadQueries() {
  const qfile = path.join(OUT, "queries-before.json");
  const q = existsSync(qfile) ? JSON.parse(readFileSync(qfile, "utf8")) : null;
  const main = q.dump["list-default"].map((x) => x.query).find((t) => t.includes("FROM \"public\".\"assignments\""));
  const search = q.dump["list-search"].map((x) => x.query).find((t) => t.includes("ILIKE"));
  return {
    // فهرست پیش‌فرض رئیس — OFFSET $1 → 0
    "list-default(main)": main.replace("OFFSET $1", "OFFSET 0"),
    // جست‌وجوی متنی — پارامترها literal
    "list-search(q)": search
      .replace("ILIKE $1", "ILIKE '%گزارش%'")
      .replace("ILIKE $2", "ILIKE '%گزارش%'")
      .replace("ILIKE $3", "ILIKE '%گزارش%'")
      .replace("ILIKE $4", "ILIKE '%گزارش%'")
      .replace("OFFSET $5", "OFFSET 0"),
    // شکل جدید pushdown تأخیر (پس از اصلاح کد) — معادل شرط overdue
    "list-overdue(pushdown)": main
      .replace("WHERE 1=1", `WHERE ("public"."assignments"."status"::text <> 'archived' AND ("public"."assignments"."deadlineDate" < '2026-11-13 00:00:00' OR ("public"."assignments"."deadlineDate" = '2026-11-13 00:00:00' AND "public"."assignments"."deadlineMin" < 480)))`)
      .replace("OFFSET $1", "OFFSET 0"),
  };
}

async function runExplain(c, label, sql) {
  const r = await c.query(`EXPLAIN (ANALYZE, BUFFERS, TIMING OFF) ${sql}`);
  return r.rows.map((x) => x["QUERY PLAN"]).join("\n");
}

if (phase === "before" || phase === "after") {
  const c = await db();
  const out = {};
  for (const [label, sql] of Object.entries(loadQueries())) {
    out[label] = await runExplain(c, label, sql);
    const head = out[label].split("\n").slice(0, 3).join(" | ");
    console.log(`── ${label}: ${head.slice(0, 160)}`);
  }
  // شمارش aggregate ای که stats جدید می‌سازد (نمونهٔ groupBy با OR دیدِ غیر-دفتری)
  out["stats-workload-exec-groupby"] = await runExplain(
    c,
    "stats",
    `SELECT "userId", count(*) FROM assignment_executors WHERE "assignmentId" IN (SELECT id FROM assignments WHERE (status::text <> 'archived')) GROUP BY "userId"`,
  );
  await c.end();
  writeFileSync(path.join(OUT, `explain-${phase}.json`), JSON.stringify(out, null, 2));
  console.log(`→ results/explain-${phase}.json`);
} else if (phase === "candidates") {
  const c = await db();
  for (const idx of CAND_INDEXES) {
    await c.query(idx.ddl).catch((e) => console.log(`skip ${idx.name}: ${e.message}`));
    console.log(`created ${idx.name}`);
  }
  await c.query("ANALYZE assignments");
  const out = {};
  for (const [label, sql] of Object.entries(loadQueries())) {
    out[label] = await runExplain(c, label, sql);
    const head = out[label].split("\n").slice(0, 3).join(" | ");
    console.log(`── ${label}: ${head.slice(0, 160)}`);
  }
  await c.end();
  writeFileSync(path.join(OUT, "explain-candidates.json"), JSON.stringify(out, null, 2));
} else if (phase === "dropcands") {
  const c = await db();
  for (const idx of CAND_INDEXES) await c.query(`DROP INDEX IF EXISTS ${idx.name}`);
  console.log("candidate indexes dropped");
  await c.end();
} else if (phase === "writecost") {
  // هزینهٔ نوشتن: ۳۰۰ UPDATE + ۲۰۰ INSERT روی assignments، با/بدون ایندکس‌های نامزد
  const c = await db();
  async function writeRun() {
    const t0 = performance.now();
    for (let i = 0; i < 300; i++) {
      await c.query(`UPDATE assignments SET progress = ($1 % 100), "updatedAt" = now() WHERE id = (SELECT id FROM assignments LIMIT 1 OFFSET $1)`, [i]);
    }
    const t1 = performance.now();
    await c.query("BEGIN");
    for (let i = 0; i < 200; i++) {
      await c.query(`INSERT INTO assignments (id,"docType","letterNo",title,"regDate","deadlineDate","deadlineMin","expectedAction",progress,"lastAction",status,importance,"remindersSent","createdAt","updatedAt","mainDgId","createdById") VALUES ($1,'note','بنچ-۱','سنجش هزینهٔ نوشتن','2026-11-01','2026-12-01',600,'آزمون',0,'','active','normal',0,now(),now(),'uperf000000001',NULL)`, [`wcbench${Date.now()}_${i}`]);
    }
    await c.query("COMMIT");
    return { updateMs: Math.round(t1 - t0), insert200Ms: Math.round(performance.now() - t1) };
  }
  const sizes = {};
  for (const idx of CAND_INDEXES) {
    const r = await c.query(`SELECT pg_relation_size('${idx.name}')::int s, pg_size_pretty(pg_relation_size('${idx.name}')) p FROM pg_indexes WHERE indexname='${idx.name}'`).catch(() => ({ rows: [] }));
    if (r.rows[0]) sizes[idx.name] = r.rows[0].p;
  }
  const withoutIdx = await writeRun();
  for (const idx of CAND_INDEXES) await c.query(idx.ddl).catch(() => {});
  await c.query("ANALYZE assignments");
  const withIdx = await writeRun();
  for (const idx of CAND_INDEXES) {
    const r = await c.query(`SELECT pg_size_pretty(pg_relation_size('${idx.name}')) p`).catch(() => ({ rows: [{ p: "?" }] }));
    sizes[idx.name] = r.rows[0]?.p ?? "?";
  }
  await c.query(`DELETE FROM assignments WHERE id LIKE 'wcbench%'`);
  console.log(JSON.stringify({ withoutIdx, withIdx, sizes }, null, 2));
  writeFileSync(path.join(OUT, "writecost.json"), JSON.stringify({ withoutIdx, withIdx, sizes }, null, 2));
  await c.end();
}
process.exit(0);
