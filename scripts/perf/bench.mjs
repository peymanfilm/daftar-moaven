#!/usr/bin/env node
/**
 * بنچمارک تکرارپذیر واکشی — فقط روی محیط مستقل (سرور آزمون 127.0.0.1:3001 + PG محلی 55432)
 *Modes:
 *   node scripts/perf/bench.mjs run <label>       → زمان پاسخ (گرم‌کردن جدا) + خروجی JSON
 *   node scripts/perf/bench.mjs count <label>     → شمارش query هر درخواست با pg_stat_statements
 *   node scripts/perf/bench.mjs snapshot <label>  → ذخیرهٔ پاسخ نمایندهٔ هر مسیر (برای برابری قبل/بعد)
 *   node scripts/perf/bench.mjs compare <a> <b>   → مقایسهٔ برابری دو snapshot
 *   node scripts/perf/bench.mjs pgdump <label>    → dump pg_stat_statements پس از یک درخواست برای هر مسیر
 */
import { Client } from "pg";
import { mkdirSync, writeFileSync, readFileSync, existsSync } from "node:fs";
import path from "node:path";

const BASE = process.env.TEST_BASE ?? "http://127.0.0.1:3001";
const OUT = path.join(import.meta.dirname, "results");
mkdirSync(OUT, { recursive: true });

const PASSWORD = "1234";
const ROLES = { boss: "abedinejad", secretary: "mehabadi", expert: "synth009" };

/** مسیرهای اندازه‌گیری — نوبت صفحه‌بندی: صفحات ۵۰تایی سمت سرور در برابر مسیرهای تغییریافته */
const CANDIDATES = [
  { id: "page1-default", role: "boss", path: "/api/assignments?page=1&pageSize=50&includeFacets=true" },
  { id: "page2-default", role: "boss", path: "/api/assignments?page=2&pageSize=50" },
  { id: "page1-search", role: "boss", path: `/api/assignments?q=${encodeURIComponent("گزارش")}&page=1&pageSize=50&includeFacets=true` },
  { id: "page1-overdue", role: "boss", path: "/api/assignments?overdue=true&page=1&pageSize=50" },
  { id: "page1-expert", role: "expert", path: "/api/assignments?page=1&pageSize=50&includeFacets=true" },
  { id: "page3-deep", role: "boss", path: "/api/assignments?page=3&pageSize=50" },
  { id: "stats-boss", role: "boss", path: "/api/stats" },
  { id: "stats-expert", role: "expert", path: "/api/stats" },
  { id: "notifs", role: "expert", path: "/api/notifs?limit=100" },
  { id: "meetings", role: "boss", path: "/api/meetings" },
  { id: "missions", role: "boss", path: "/api/missions" },
];

const sessions = {};
async function login(role) {
  if (sessions[role]) return sessions[role];
  const res = await fetch(`${BASE}/api/auth/verify`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ username: ROLES[role], password: PASSWORD }),
  });
  const cookie = res.headers.get("set-cookie")?.split(";")[0];
  if (!cookie) throw new Error(`login failed for ${role}`);
  sessions[role] = cookie;
  return cookie;
}

async function fetchPath(role, urlPath) {
  const cookie = await login(role);
  const t0 = performance.now();
  const res = await fetch(`${BASE}${urlPath}`, { headers: { cookie } });
  const json = await res.json().catch(() => null);
  const ms = performance.now() - t0;
  return { ms, status: res.status, json, bytes: json ? JSON.stringify(json).length : 0 };
}

function median(arr) {
  const a = [...arr].sort((x, y) => x - y);
  return a[Math.floor(a.length / 2)];
}
function p95(arr) {
  const a = [...arr].sort((x, y) => x - y);
  return a[Math.min(a.length - 1, Math.floor(a.length * 0.95))];
}

async function db() {
  const c = new Client({ host: "127.0.0.1", port: 55432, user: "postgres", database: "daftar_moaven" });
  await c.connect();
  return c;
}

async function dataCounts() {
  const c = await db();
  const q = async (sql) => Number((await c.query(sql)).rows[0].c);
  const counts = {
    assignments: await q("SELECT count(*)::int c FROM assignments"),
    users: await q("SELECT count(*)::int c FROM users"),
    note_docs: await q("SELECT count(*)::int c FROM note_docs"),
    events: await q("SELECT count(*)::int c FROM assignment_events"),
    notif_reads: await q("SELECT count(*)::int c FROM notif_reads"),
    meetings: await q("SELECT count(*)::int c FROM meetings"),
    missions: await q("SELECT count(*)::int c FROM missions"),
  };
  await c.end();
  return counts;
}

const WARMUP = 3;
const ITER = 20;

if (process.argv[2] === "run") {
  const label = process.argv[3];
  const counts = await dataCounts();
  const out = { label, at: new Date().toISOString(), data: counts, warmup: WARMUP, iter: ITER, results: {} };
  console.log(`داده: ${JSON.stringify(counts)}`);
  for (const c of CANDIDATES) {
    for (let i = 0; i < WARMUP; i++) await fetchPath(c.role, c.path); // گرم‌کردن — جدا از اندازه‌گیری
    const samples = [];
    let bytes = 0;
    for (let i = 0; i < ITER; i++) {
      const r = await fetchPath(c.role, c.path);
      if (r.status !== 200) throw new Error(`${c.id} → ${r.status}`);
      samples.push(r.ms);
      bytes = r.bytes;
    }
    out.results[c.id] = { median: Math.round(median(samples) * 10) / 10, p95: Math.round(p95(samples) * 10) / 10, min: Math.round(Math.min(...samples) * 10) / 10, bytes, samples: samples.map((x) => Math.round(x * 10) / 10) };
    console.log(`${c.id.padEnd(14)} median=${out.results[c.id].median}ms p95=${out.results[c.id].p95}ms size=${(bytes / 1024).toFixed(0)}KB`);
  }
  writeFileSync(path.join(OUT, `bench-${label}.json`), JSON.stringify(out, null, 2));
  console.log(`→ results/bench-${label}.json`);
} else if (process.argv[2] === "count" || process.argv[2] === "pgdump") {
  const label = process.argv[3];
  const c = await db();
  const out = { label, at: new Date().toISOString(), perPath: {}, dump: {} };
  for (const cand of CANDIDATES) {
    await c.query("SELECT pg_stat_statements_reset()");
    const r = await fetchPath(cand.role, cand.path);
    const st = await c.query(
      `SELECT calls, round(total_exec_time::numeric,2) AS ms, rows, query
       FROM pg_stat_statements
       WHERE dbid = (SELECT oid FROM pg_database WHERE datname = current_database())
       ORDER BY total_exec_time DESC`,
    );
    const total = st.rows.reduce((s, x) => s + Number(x.calls), 0);
    out.perPath[cand.id] = { role: cand.role, status: r.status, httpMs: Math.round(r.ms * 10) / 10, totalQueries: total, bytes: r.bytes };
    out.dump[cand.id] = st.rows.map((x) => ({ calls: Number(x.calls), ms: Number(x.ms), rows: Number(x.rows), query: x.query }));
    console.log(`${cand.id.padEnd(14)} queries=${total} http=${out.perPath[cand.id].httpMs}ms`);
  }
  await c.end();
  writeFileSync(path.join(OUT, `queries-${label}.json`), JSON.stringify(out, null, 2));
  console.log(`→ results/queries-${label}.json`);
} else if (process.argv[2] === "snapshot") {
  const label = process.argv[3];
  const dir = path.join(OUT, `snap-${label}`);
  mkdirSync(dir, { recursive: true });
  const index = [];
  for (const cand of CANDIDATES) {
    const r = await fetchPath(cand.role, cand.path);
    const file = `${cand.id}.json`;
    writeFileSync(path.join(dir, file), JSON.stringify(r.json, null, 1));
    index.push({ id: cand.id, role: cand.role, path: cand.path, status: r.status, size: r.bytes });
    console.log(`${cand.id.padEnd(14)} ${r.status} ${(r.bytes / 1024).toFixed(0)}KB`);
  }
  writeFileSync(path.join(dir, "index.json"), JSON.stringify(index, null, 2));
  console.log(`→ results/snap-${label}/`);
} else if (process.argv[2] === "compare") {
  const b = process.argv[3];
  const dirA = path.join(OUT, `snap-${b}`);
  if (!existsSync(dirA)) throw new Error("snapshot missing");
  const idx = JSON.parse(readFileSync(path.join(dirA, "index.json")));
  let bad = 0;
  for (const it of idx) {
    const cur = await fetchPath(it.role, it.path);
    const before = JSON.parse(readFileSync(path.join(dirA, `${it.id}.json`)));
    // فیلد فرّار: زمان تولید داشبورد (در سطح data)
    const strip = (o) => (o && typeof o === "object" && o.data && "generatedAt" in o.data ? { ...o, data: { ...o.data, generatedAt: 0 } } : o);
    // نرمال‌سازی مقایسه: ترتیب ردیف‌های هم‌کلید (تکرار status/deadline/createdAt) در PG
    // نامعین است (رفتار از قبل) — برای مقایسهٔ محتوا، آرایه‌ها بر اساس id مرتب می‌شوند.
    // در stats، ترتیب ردیف‌های با شمارش برابر در byType در مسیر aggregate الفبایی است.
    const normalize = (o) => {
      if (o?.data?.assignments && Array.isArray(o.data.assignments)) {
        return { ...o, data: { ...o.data, assignments: [...o.data.assignments].sort((x, y) => String(x.id).localeCompare(String(y.id))) } };
      }
      if (o?.data?.notifs && Array.isArray(o.data.notifs)) {
        return { ...o, data: { ...o.data, notifs: [...o.data.notifs].sort((x, y) => String(x.id).localeCompare(String(y.id))) } };
      }
      if (o?.data?.assignments && o?.data?.meetings?.byType) {
        return { ...o, data: { ...o.data, meetings: { ...o.data.meetings, byType: [...o.data.meetings.byType].sort((x, y) => String(x.type).localeCompare(String(y.type))) } } };
      }
      return o;
    };
    const a = JSON.stringify(strip(normalize(before)));
    const c = JSON.stringify(strip(normalize(cur.json)));
    const same = a === c;
    console.log(`${it.id.padEnd(14)} ${same ? "IDENTICAL" : "DIFF!"} (${(it.size / 1024).toFixed(0)}KB → ${(cur.bytes / 1024).toFixed(0)}KB)`);
    if (!same) {
      bad++;
      for (let i = 0; i < Math.min(a.length, c.length); i++) {
        if (a[i] !== c[i]) { console.log(`  اولین تفاوت @${i}: ...${a.slice(Math.max(0, i - 60), i + 60)}... vs ...${c.slice(Math.max(0, i - 60), i + 60)}...`); break; }
      }
      writeFileSync(path.join(OUT, `diff-${it.id}.json`), JSON.stringify({ before: before, after: cur.json }, null, 1).slice(0, 20000));
    }
  }
  console.log(bad === 0 ? "همهٔ پاسخ‌ها برابر ✓" : `${bad} مسیر متفاوت ✗`);
  if (bad > 0) process.exitCode = 1;
} else {
  console.log("usage: bench.mjs run|count|pgdump|snapshot|compare <label>");
}
process.exit(0);
