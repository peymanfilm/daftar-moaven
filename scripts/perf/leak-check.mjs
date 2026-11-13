#!/usr/bin/env node
/**
 * بررسی نشت داده بین نقش‌ها — فقط روی محیط مستقل (سرور آزمون + PG محلی).
 * برای یک مدیرکلِ scope-دار (synth009) مجموعهٔ دقیق ردیف‌های مجاز را از قواعد
 * scope.ts در SQL بازسازی می‌کند و برابری یک‌به‌یک با پاسخ API را بررسی می‌کند:
 *   ۱) فهرست تکالیف (assignmentVisibility)
 *   ۲) فهرست رویدادها (meetingVisibility)
 *   ۳) وضعیت خواندن اعلان‌ها (فقط readهای خود کاربر)
 */
import { Client } from "pg";

const BASE = process.env.TEST_BASE ?? "http://127.0.0.1:3001";
const USERNAME = process.env.LEAK_USER ?? "synth009";

const res = await fetch(`${BASE}/api/auth/verify`, {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({ username: USERNAME, password: "1234" }),
});
const cookie = res.headers.get("set-cookie")?.split(";")[0];
if (!cookie) throw new Error("login failed");
const me = (await (await fetch(`${BASE}/api/auth/me`, { headers: { cookie } })).json()).data;
const uid = me.user?.id ?? me.id;
console.log("کاربر:", me.user?.username ?? me.username, "| نقش:", me.user?.userRole ?? me.userRole);

const pg = new Client({ host: "127.0.0.1", port: 55432, user: "postgres", database: "daftar_moaven" });
await pg.connect();

let bad = 0;
const check = (name, ok, detail) => {
  console.log(`[${ok ? "PASS" : "FAIL"}] ${name} | ${detail}`);
  if (!ok) bad++;
};

// ۱) تکالیف — مجموعهٔ مجاز طبق assignmentVisibility
const dbAssignments = await pg.query(
  `SELECT id FROM assignments WHERE "mainDgId" = $1
     UNION SELECT a.id FROM assignments a JOIN assignment_executors e ON e."assignmentId" = a.id AND e."userId" = $1
     UNION SELECT a.id FROM assignments a JOIN assignment_cc c ON c."assignmentId" = a.id AND c."userId" = $1
     UNION SELECT a.id FROM assignments a JOIN memo_docs m ON m.id = a."memoDocId" JOIN memo_recipients r ON r."memoId" = m.id AND r."personId" = $1 AND r."isInternal"`,
  [uid],
);
const dbA = new Set(dbAssignments.rows.map((r) => r.id));
// API صفحه‌بندی‌شده است — کل مجموعهٔ مجاز باید با پیمایش صفحات پوشش داده شود
const apiAIds = new Set();
let pageN = 1, totalSeen = 0;
while (true) {
  const d = (await (await fetch(`${BASE}/api/assignments?page=${pageN}&pageSize=200`, { headers: { cookie } })).json()).data;
  totalSeen = d.total;
  for (const a of d.assignments) apiAIds.add(a.id);
  if (!d.hasMore) break;
  pageN++;
}
const leakA = [...apiAIds].filter((id) => !dbA.has(id));
const missA = [...dbA].filter((id) => !apiAIds.has(id));
check("assignmentVisibility: بدون نشت (پیمایش کامل صفحات)", leakA.length === 0 && missA.length === 0 && totalSeen === dbA.size, `leak=${leakA.length} missing=${missA.length} api=${apiAIds.size} (total=${totalSeen}) db=${dbA.size}`);

// ۲) رویدادها — مجموعهٔ مجاز طبق meetingVisibility
const dbMeetings = await pg.query(
  `SELECT id FROM meetings WHERE "createdById" = $1
     UNION SELECT m.id FROM meetings m JOIN meeting_owners o ON o."meetingId" = m.id AND o."userId" = $1
     UNION SELECT m.id FROM meetings m JOIN participants p ON p."meetingId" = m.id AND p."userId" = $1
     UNION SELECT m.id FROM meetings m JOIN required_participants q ON q."meetingId" = m.id AND q."userId" = $1`,
  [uid],
);
const dbM = new Set(dbMeetings.rows.map((r) => r.id));
// پیش‌فرض API: لغوشده‌ها حذف می‌شوند؛ هر دو حالت مقایسه می‌شود
const apiM = await (await fetch(`${BASE}/api/meetings`, { headers: { cookie } })).json();
const apiMAll = await (await fetch(`${BASE}/api/meetings?includeCancelled=true`, { headers: { cookie } })).json();
const apiMIds = new Set(apiM.data.meetings.map((m) => m.id));
const apiMAllIds = new Set(apiMAll.data.meetings.map((m) => m.id));
const leakM = [...apiMAllIds].filter((id) => !dbM.has(id));
const missM = [...dbM].filter((id) => !apiMAllIds.has(id));
check("meetingVisibility: بدون نشت", leakM.length === 0, `leak=${leakM.length} missing=${missM.length} api(default)=${apiMIds.size} api(all)=${apiMAllIds.size} db=${dbM.size}`);

// ۳) اعلان‌ها — فلگ read باید دقیقاً read خود کاربر باشد
const apiN = await (await fetch(`${BASE}/api/notifs?limit=500`, { headers: { cookie } })).json();
const dbReads = await pg.query(`SELECT "notifId" FROM notif_reads WHERE "userId" = $1`, [uid]);
const dbR = new Set(dbReads.rows.map((r) => r.notifId));
const wrongRead = apiN.data.notifs.filter((n) => n.read !== dbR.has(n.id));
check("notifs: وضعیت خواندن فقط برای کاربر جاری", wrongRead.length === 0, `wrong=${wrongRead.length} of ${apiN.data.notifs.length}`);

// ۴) آمار — total باید دقیقاً اندازهٔ دامنهٔ دید باشد
const apiS = await (await fetch(`${BASE}/api/stats`, { headers: { cookie } })).json();
check("stats: total = دامنهٔ دید کاربر", apiS.data.assignments.total === dbA.size, `stats=${apiS.data.assignments.total} db=${dbA.size}`);

await pg.end();
console.log(bad === 0 ? "بررسی نشت داده: سالم ✓" : `نشت داده: ${bad} مورد ✗`);
process.exit(bad === 0 ? 0 : 1);
