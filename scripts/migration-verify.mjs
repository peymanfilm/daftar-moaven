#!/usr/bin/env node
/**
 * راستی‌آزمایی migration «doc_fk_restrict» روی دیتابیس آزمایشی مستقل (55432).
 *   node scripts/migration-verify.mjs before   → دادهٔ ساختگی + snapshot پیش از migration
 *   node scripts/migration-verify.mjs after    → snapshot پس از migration + مقایسه + رفتار RESTRICT
 * اجرا فقط روی DATABASE_URL محلی؛ هیچ اثری روی محیط دیگر ندارد.
 */
import { writeFileSync, readFileSync, existsSync } from "node:fs";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();
const SNAP_BEFORE = "/home/z/my-project/scripts/work/migration-before.json";
const SNAP_AFTER = "/home/z/my-project/scripts/work/migration-after.json";
const FKS = ["assignments_noteDocId_fkey", "assignments_verbalDocId_fkey", "assignments_councilDocId_fkey", "assignments_memoDocId_fkey"];

async function tableCounts() {
  const tables = await prisma.$queryRawUnsafe(
    "SELECT table_name FROM information_schema.tables WHERE table_schema='public' AND table_type='BASE TABLE' ORDER BY table_name",
  );
  const out = {};
  for (const t of tables) {
    const r = await prisma.$queryRawUnsafe(`SELECT count(*)::int AS c FROM "${t.table_name}"`);
    out[t.table_name] = r[0].c;
  }
  return out;
}

async function fkDefs() {
  const rows = await prisma.$queryRawUnsafe(
    "SELECT conname, pg_get_constraintdef(oid) AS def FROM pg_constraint WHERE conrelid='assignments'::regclass AND contype='f' ORDER BY conname",
  );
  return Object.fromEntries(rows.filter((r) => FKS.includes(r.conname)).map((r) => [r.conname, r.def]));
}

async function orphanNoteDocs() {
  const r = await prisma.$queryRawUnsafe('SELECT count(*)::int AS c FROM note_docs d WHERE NOT EXISTS (SELECT 1 FROM assignments a WHERE a."noteDocId" = d.id)');
  return r[0].c;
}

async function seedDummy() {
  // دادهٔ ساختگی — فقط دیتابیس آزمایشی محلی
  const director = await prisma.user.findFirst({ where: { userRole: "director", isActive: true, deletedAt: null } });
  if (!director) throw new Error("کاربر director ساختگی seed یافت نشد");
  const mission = await prisma.mission.create({
    data: { title: "ماموریت ساختگی آزمون", destination: "تهران — آزمون", startDate: new Date(), endDate: new Date() },
  });
  const user = await prisma.user.create({
    data: { name: "کاربر ساختگی همسفری", roleTitle: "آزمون", userRole: "expert", username: "companion-test", phone: "09120000099", passwordHash: null, color: "#94a3b8" },
  });
  await prisma.missionCompanion.create({ data: { missionId: mission.id, userId: user.id } });

  const a = await prisma.assignment.create({
    data: {
      docType: "note",
      letterNo: "آزمون-۱",
      title: "تکلیف ساختگی آزمون migration",
      regDate: new Date(),
      deadlineDate: new Date(Date.now() + 86400000),
      deadlineMin: 600,
      expectedAction: "دادهٔ ساختگی migration",
      mainDg: { connect: { id: director.id } },
      noteDoc: { create: { context: "سند پیوست تکلیف ساختگی" } },
    },
    include: { noteDoc: true },
  });
  // دو یتیم ساختگی: یکی برای «حفظ کامل» و یکی برای آزمون «حذف یتیم همچنان مجاز است»
  const orphanKeep = await prisma.noteDoc.create({ data: { context: "یتیم ساختگی — باید حفظ شود" } });
  const orphanDel = await prisma.noteDoc.create({ data: { context: "یتیم ساختگی — برای آزمون حذف" } });
  return { assignmentId: a.id, referencedDocId: a.noteDoc.id, orphanKeepId: orphanKeep.id, orphanDelId: orphanDel.id, missionId: mission.id, companionUserId: user.id };
}

const cmd = process.argv[2];

if (cmd === "before") {
  const dummy = await seedDummy();
  const snap = { at: new Date().toISOString(), counts: await tableCounts(), fks: await fkDefs(), orphanNoteDocs: await orphanNoteDocs(), dummy };
  writeFileSync(SNAP_BEFORE, JSON.stringify(snap, null, 1));
  console.log("[before] counts:", Object.fromEntries(Object.entries(snap.counts).filter(([, v]) => v > 0)));
  console.log("[before] fk:", Object.fromEntries(FKS.map((k) => [k, snap.fks[k].replace(/REFERENCES.*$/, "").trim() + " | " + (snap.fks[k].includes("ON DELETE CASCADE") ? "CASCADE" : snap.fks[k].includes("ON DELETE RESTRICT") ? "RESTRICT" : "NO ACTION")])));
  console.log("[before] orphan note_docs:", snap.orphanNoteDocs);
} else if (cmd === "after") {
  if (!existsSync(SNAP_BEFORE)) throw new Error("ابتدا «before» را اجرا کنید");
  const before = JSON.parse(readFileSync(SNAP_BEFORE, "utf8"));
  const after = { at: new Date().toISOString(), counts: await tableCounts(), fks: await fkDefs(), orphanNoteDocs: await orphanNoteDocs() };
  writeFileSync(SNAP_AFTER, JSON.stringify(after, null, 1));

  let fail = 0;
  const check = (id, ok, detail) => { console.log(`[${ok ? "PASS" : "FAIL"}] ${id}${detail ? " | " + detail : ""}`); if (!ok) fail++; };

  // ۱) حفظ رکوردها: همهٔ شمارش‌ها یکسان — جز جدول ثبت migrationها که دقیقاً +۱ می‌شود
  const expectedMigDelta = (after.counts["_prisma_migrations"] ?? 0) - (before.counts["_prisma_migrations"] ?? 0);
  const diff = Object.keys(before.counts)
    .filter((k) => k !== "_prisma_migrations")
    .filter((k) => before.counts[k] !== after.counts[k]);
  check(
    "counts-preserved",
    diff.length === 0 && expectedMigDelta === 1,
    diff.length ? diff.map((k) => `${k}: ${before.counts[k]}→${after.counts[k]}`).join(", ") : `همهٔ جدول‌های داده بی‌تغییر؛ _prisma_migrations +۱ (${expectedMigDelta})`,
  );

  // ۲) یتیم‌ها حفظ شده‌اند
  check("orphans-preserved", after.orphanNoteDocs === before.orphanNoteDocs, `${before.orphanNoteDocs} → ${after.orphanNoteDocs}`);

  // ۳) جهت قیدها: چهار FK اکنون RESTRICT
  for (const k of FKS) {
    const def = after.fks[k] ?? "";
    check(`fk-restrict:${k}`, def.includes("ON DELETE RESTRICT"), def);
  }

  // ۴) رفتار جدید: حذف Docِ ارجاع‌دار باید مسدود شود
  let blocked = false;
  try {
    await prisma.$executeRawUnsafe(`DELETE FROM note_docs WHERE id = $1`, before.dummy.referencedDocId);
  } catch {
    blocked = true;
  }
  check("restrict-blocks-referenced-doc-delete", blocked === true, "حذف مستقل سندِ متعلق به تکلیف → خطای FK");

  // ۵) رفتار حفظ‌شده: حذف یتیم همچنان مجاز است (یتیم آزمونی پاک می‌شود؛ یتیم «حفظ» می‌ماند)
  let orphanDeleted = false;
  try {
    await prisma.$executeRawUnsafe(`DELETE FROM note_docs WHERE id = $1`, before.dummy.orphanDelId);
    orphanDeleted = true;
  } catch { /* بلاک شد */ }
  check("orphan-delete-still-allowed", orphanDeleted === true, "رفتار مستقل حذف یتیم تغییری نکرده");

  // ۶) یتیمِ «حفظ» واقعاً سرجاست
  const keepAlive = await prisma.noteDoc.findUnique({ where: { id: before.dummy.orphanKeepId } });
  check("orphan-keep-intact", Boolean(keepAlive), keepAlive?.context ?? "");

  // ۷) شمارش نهایی یتیم‌ها = شمارش پس از migration منهای یتیم آزمونیِ حذف‌شده
  const finalOrphans = await orphanNoteDocs();
  check("orphan-count-final", finalOrphans === after.orphanNoteDocs - 1, `${finalOrphans} = ${after.orphanNoteDocs} - 1`);

  console.log(fail === 0 ? "\nMIGRATION-VERIFY: همهٔ بررسی‌ها PASS" : `\nMIGRATION-VERIFY: ${fail} مورد FAIL`);
  process.exitCode = fail === 0 ? 0 : 1;
} else {
  console.error("usage: node scripts/migration-verify.mjs before|after");
  process.exitCode = 1;
}
await prisma.$disconnect();
