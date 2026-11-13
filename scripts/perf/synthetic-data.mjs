#!/usr/bin/env node
/**
 * ساخت دادهٔ ساختگی واقع‌گرایانه برای اندازه‌گیری عملکرد — فقط روی PG مستقل (55432).
 * تکرارپذیر: PRNG با seed ثابت و زمان مبنا ثابت. اجرا پس از: dev-db start + migrate deploy + seed.mjs
 * حجم‌ها: ۱۱۰ کاربر · ۱۰٬۰۰۰ تکلیف با سند اختصاصی · ~۱۶k مجری · ~۴k رونوشت ·
 *         ~۴۰k رویداد · ۲۵۰ اعلان + ~۱۷k وضعیت خواندن · ۳۵۰ جلسه · ۲۰۰ ماموریت · ۴۰۰ یادآوری پیامکی.
 */
import { PrismaClient } from "@prisma/client";

const p = new PrismaClient({ datasources: { db: { url: "postgres://postgres@127.0.0.1:55432/daftar_moaven" } } });

let s = 0x12345678;
function rnd() {
  s |= 0; s = (s + 0x6d2b79f5) | 0;
  let t = Math.imul(s ^ (s >>> 15), 1 | s);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const ri = (a, b) => a + Math.floor(rnd() * (b - a + 1));
const pick = (arr) => arr[Math.floor(rnd() * arr.length)];
const chance = (pct) => rnd() * 100 < pct;
let idc = 0;
const nid = (pre) => `${pre}perf${String(++idc).padStart(9, "0")}`;

const UNITS = ["مدیرکل آموزش و بهبود سازمان", "مدیرکل مالی و بودجه", "مدیرکل منابع انسانی", "مدیرکل فناوری اطلاعات",
  "مدیرکل هماهنگی عملیات", "مدیرکل روابط عمومی", "مدیرکل نظارت و ارزیابی", "مدیرکل پشتیبانی و خدمات",
  "مدیرکل حقوقی و قراردادها", "مدیرکل برنامه‌ریزی و توسعه", "مدیرکل ایمنی و بهداشت", "مدیرکل بازرگانی داخلی"];
const SUBJECTS = ["ارسال گزارش عملکرد فصلی", "ابلاغ دستورالعمل جدید", "پیگیری مصوبات هیات مدیره", "مکاتبه با سازمان مالیه",
  "تهیه گزارش بودجه سالانه", "اجرای پروژه نوسازی تجهیزات", "اصلاح رویه‌های ارزیابی", "اعلام آمار نیروی انسانی",
  "هماهنگی بازدید میدانی", "بازنگری آیین‌نامه نگارش", "ارائه گزارش پیشرفت پروژه", "ابلاغیه سیاست‌های جدید",
  "پاسخ به استعلام حقوقی", "تدوین برنامه آموزشی", "پیگیری مطالبات مالی", "مصوبه شورای معاونان",
  "گزارش حادثه ایمنی", "برنامه‌ریزی ماموریت استانی", "تهیه صورتجلسه هیات مدیره", "مکاتبه اداره کل بازرگانی"];
const ACTIONS = ["تهیه و ارسال گزارش نهایی", "اجرای کامل و ارائه مستندات", "هماهنگی و اطلاع‌رسانی به واحدها", "پیگیری تا حصول نتیجه"];
const LETTER_PREFIX = ["م", "ح", "ا", "ش", "پ"];
const EVENT_ACTIONS = ["created", "progress", "submit_closure", "approve_closure", "reminder", "request_ext"];
const NOTIF_TITLES = ["یادآوری مهلت تکلیف", "جلسه به روز دیگر منتقل شد", "دعوت به جلسه هم‌اندیشی", "اطلاعیه عمومی دفتر", "تغییر زمان جلسه"];
const MEETING_TYPES = ["internal_teaching", "internal_training", "internal_deputy", "internal_external_deputy",
  "internal_applicant", "internal_presidency", "external_teaching", "external_training", "external_applicant", "external_meeting"];
const TRIP_KINDS = ["flight", "train", "car", "meeting", "visit", "rest"];

const NOW = new Date("2026-11-13T08:00:00.000Z");
const DAY = 86400000;

async function batch(model, rows, size = 500) {
  for (let i = 0; i < rows.length; i += size) await model.createMany({ data: rows.slice(i, i + size) });
}

async function main() {
  const t0 = Date.now();
  const seedUsers = await p.user.findMany({ select: { id: true, userRole: true } });
  const hash = (await p.user.findFirst({ select: { passwordHash: true } })).passwordHash;
  const secretarySeed = seedUsers.find((u) => u.userRole === "secretary");
  const bossSeed = seedUsers.find((u) => u.userRole === "boss");
  if (!bossSeed || !secretarySeed) throw new Error("کاربران seed یافت نشد — ابتدا prisma/seed.mjs اجرا شود");
  const registrars = [bossSeed.id, secretarySeed.id];

  // پاک‌سازی دادهٔ ساختگی احتمالی قبلی (idempotent) — کاربران seed دست‌نخورده می‌مانند
  await p.$executeRawUnsafe(`DELETE FROM notif_reads WHERE "userId" IN (SELECT "id" FROM users WHERE username LIKE 'synth%')`);
  await p.$executeRawUnsafe(`DELETE FROM notifs WHERE id LIKE 'nperf%'`);
  await p.$executeRawUnsafe(`DELETE FROM assignment_events WHERE "assignmentId" LIKE 'aperf%'`);
  await p.$executeRawUnsafe(`DELETE FROM assignment_followups WHERE "assignmentId" LIKE 'aperf%'`);
  await p.$executeRawUnsafe(`DELETE FROM assignment_executors WHERE "assignmentId" LIKE 'aperf%'`);
  await p.$executeRawUnsafe(`DELETE FROM assignment_cc WHERE "assignmentId" LIKE 'aperf%'`);
  await p.$executeRawUnsafe(`DELETE FROM memo_recipients WHERE "memoId" LIKE 'dperf%'`);
  await p.$executeRawUnsafe(`DELETE FROM assignments WHERE id LIKE 'aperf%'`);
  await p.$executeRawUnsafe(`DELETE FROM note_docs WHERE id LIKE 'dperf%'`);
  await p.$executeRawUnsafe(`DELETE FROM verbal_docs WHERE id LIKE 'dperf%'`);
  await p.$executeRawUnsafe(`DELETE FROM council_docs WHERE id LIKE 'dperf%'`);
  await p.$executeRawUnsafe(`DELETE FROM memo_docs WHERE id LIKE 'dperf%'`);
  await p.$executeRawUnsafe(`DELETE FROM sms_reminders WHERE "meetingId" LIKE 'mperf%'`);
  await p.$executeRawUnsafe(`DELETE FROM sms_messages WHERE reminder_id IN (SELECT id FROM sms_reminders WHERE "meetingId" LIKE 'mperf%')`).catch(() => {});
  await p.$executeRawUnsafe(`DELETE FROM meeting_owners WHERE "meetingId" LIKE 'mperf%'`);
  await p.$executeRawUnsafe(`DELETE FROM participants WHERE "meetingId" LIKE 'mperf%'`);
  await p.$executeRawUnsafe(`DELETE FROM required_participants WHERE "meetingId" LIKE 'mperf%'`);
  await p.$executeRawUnsafe(`DELETE FROM meetings WHERE id LIKE 'mperf%'`);
  await p.$executeRawUnsafe(`DELETE FROM trip_stops WHERE "missionId" LIKE 'msperf%'`);
  await p.$executeRawUnsafe(`DELETE FROM mission_companions WHERE "missionId" LIKE 'msperf%'`);
  await p.$executeRawUnsafe(`DELETE FROM missions WHERE id LIKE 'msperf%'`);
  await p.$executeRawUnsafe(`DELETE FROM users WHERE username LIKE 'synth%'`);

  // ۱) کاربران ساختگی
  const users = [];
  for (let i = 1; i <= 110; i++) {
    const isDirector = i % 9 === 0;
    users.push({
      id: nid("u"), username: `synth${String(i).padStart(3, "0")}`, phone: `0935${String(1000000 + i).slice(-7)}`,
      name: `سنـ${isDirector ? "مدیرکل" : "کارشناس"} ${String(i).padStart(3, "0")}`,
      roleTitle: pick(UNITS), userRole: isDirector ? "director" : "expert",
      passwordHash: hash, color: pick(["#64748b", "#0ea5e9", "#f59e0b", "#10b981", "#8b5cf6"]),
      isActive: true, createdAt: NOW, updatedAt: NOW,
    });
  }
  await batch(p.user, users, 200);
  console.log("users:", users.length);

  // ۲) تکالیف + سند اختصاصی + روابط
  const N = 10000;
  const noteDocs = [], verbalDocs = [], councilDocs = [], memoDocs = [], memoRecipients = [];
  const assignments = [], executors = [], ccs = [], events = [], followups = [];
  for (let i = 0; i < N; i++) {
    const aid = nid("a");
    const dt = rnd(); const docType = dt < 0.60 ? "note" : dt < 0.75 ? "memo" : dt < 0.90 ? "verbal" : "council";
    const regDate = new Date(Date.UTC(2026, 10, 13) - ri(0, 540) * DAY); // نیمه‌شب UTC — هم‌تراز با keyToDateUTC اپ
    const dl = new Date(regDate.getTime() + ri(5, 75) * DAY);
    const r = rnd() * 100;
    const status = r < 50 ? "active" : r < 85 ? "archived" : r < 92 ? "awaiting_closure" : "awaiting_ext";
    const importance = rnd() < 0.70 ? "normal" : rnd() < 0.66 ? "urgent" : "critical";
    const closed = status === "archived";
    const delayDays = closed ? (chance(55) ? ri(1, 40) : 0) : null;
    const created = new Date(regDate.getTime() - ri(0, 3) * DAY);
    // مجریان: ~۶۰٪ چندمجری رابطه‌ای؛ بقیه فقط mainDgId (رفتار قدیمی — بدون ردیف مجری)
    const multi = chance(60);
    const nExec = multi ? ri(1, 3) : 0;
    const chosen = new Set();
    while (chosen.size < nExec) chosen.add(pick(users).id);
    const mainDgId = multi ? [...chosen][0] : pick(users).id;
    assignments.push({
      id: aid, docType,
      letterNo: `${pick(LETTER_PREFIX)}-${1403 + (regDate.getUTCFullYear() - 2024)}-${String(ri(1000, 9999))}`,
      regDate, title: `${pick(SUBJECTS)} — ${pick(UNITS)}`, mainDgId,
      deadlineDate: dl, deadlineMin: pick([0, 240, 480, 600, 720, 960, 1200]),
      expectedAction: pick(ACTIONS), progress: closed ? 100 : ri(0, 90),
      lastAction: chance(70) ? pick(ACTIONS) : "", status, importance,
      createdAt: created, updatedAt: new Date(created.getTime() + ri(0, 30) * DAY),
      closedDate: closed ? new Date(dl.getTime() + (delayDays || 0) * DAY) : null,
      finalApprover: closed ? pick(["deputy", "office"]) : null,
      delayDays, remindersSent: closed ? ri(0, 4) : 0,
      createdById: pick(registrars),
    });
    let k = 0;
    for (const uid of chosen) executors.push({ id: nid("e"), assignmentId: aid, userId: uid, order: k++ });
    if (chance(25)) for (const uid of new Set([pick(users).id])) ccs.push({ id: nid("c"), assignmentId: aid, userId: uid });
    for (let e = 0; e < ri(2, 6); e++) {
      events.push({ id: nid("v"), assignmentId: aid, actorId: pick(registrars), action: pick(EVENT_ACTIONS), detail: `رویداد ${e + 1} تکلیف ${i + 1} — دادهٔ ساختگی`, at: new Date(created.getTime() + e * ri(1, 10) * DAY) });
    }
    if (chance(15)) {
      followups.push({ id: nid("f"), assignmentId: aid, note: `پیگیری ساختگی تکلیف ${i + 1}`, progress: ri(0, 100), dueDate: new Date(dl.getTime() + ri(-10, 20) * DAY), createdById: pick(registrars), createdAt: created });
    }
    const did = nid("d");
    if (docType === "note") {
      noteDocs.push({
        id: did, context: `متن کامل نامهٔ شمارهٔ ${i + 1} دربارهٔ ${pick(SUBJECTS)}؛ پیوست‌ها ضمیمه است.`,
        ...(chance(30) ? { corrKind: pick(["incoming", "outgoing"]), sender: "سازمان مالیه کشور", receiver: pick(UNITS), needsReply: chance(50), replyNote: chance(30) ? "پاسخ ارسال شد." : null, replyDate: chance(30) ? new Date(regDate.getTime() + ri(3, 30) * DAY) : null } : {}),
      });
    } else if (docType === "verbal") {
      verbalDocs.push({
        id: did, context: `دستور شفاهی شمارهٔ ${i + 1}: ${pick(ACTIONS)}`, orderMin: ri(8, 17) * 60 + ri(0, 59),
        issuerLabel: "مدیر", receiverLabel: pick(UNITS), registrantPersonId: secretarySeed.id, issueDate: regDate,
        executionResult: closed ? pick(ACTIONS) : null, ...(closed ? { completionDate: new Date(dl.getTime()) } : {}),
      });
    } else if (docType === "council") {
      councilDocs.push({
        id: did, text: `متن مصوبهٔ ${i + 1}: ${pick(SUBJECTS)}`, authority: pick(["هیات مدیره", "شورای معاونان", "کمیسیون برنامه‌ریزی"]),
        adoptedDate: regDate, steps: [{ id: "st1", title: "بررسی اولیه", done: closed }, { id: "st2", title: "اجرا", done: closed && chance(70) }],
        obstacles: chance(25) ? "کمبود بودجه فصل جاری" : null, finalResult: closed ? pick(ACTIONS) : null,
      });
    } else {
      memoDocs.push({ id: did, context: `ابلاغیهٔ شمارهٔ ${i + 1}`, description: `ابلاغ ${pick(SUBJECTS)}`, publishDate: regDate, source: pick(["دفتر مدیریت", "معاونت توسعه"]), needsAction: !closed, result: closed ? pick(ACTIONS) : null, ...(closed ? { completionDate: new Date(dl.getTime()) } : {}) });
      const recIds = new Set();
      for (let k2 = 0; k2 < ri(2, 6); k2++) {
        const internal = chance(50); const u = pick(users);
        const personId = internal ? u.id : nid("x");
        if (recIds.has(personId)) continue; // یکتایی (memoId, personId)
        recIds.add(personId);
        const ack = closed ? pick(["acknowledged", "acknowledged", "declined"]) : pick(["not_acknowledged", "acknowledged"]);
        memoRecipients.push({
          id: nid("r"), memoId: did, personId,
          name: internal ? u.name : `مخاطب بیرونی ${ri(1, 500)}`, role: internal ? u.roleTitle : pick(UNITS),
          ackStatus: ack, actionStatus: closed ? "done" : "pending", isInternal: internal,
          acknowledgedAt: chance(60) ? new Date(regDate.getTime() + ri(1, 10) * DAY) : null,
        });
      }
    }
  }
  await batch(p.noteDoc, noteDocs, 400);
  await batch(p.verbalDoc, verbalDocs, 400);
  await batch(p.councilDoc, councilDocs, 400);
  await batch(p.memoDoc, memoDocs, 400);
  await batch(p.assignment, assignments, 300);
  await batch(p.memoRecipient, memoRecipients, 500);
  await batch(p.assignmentExecutor, executors, 500);
  await batch(p.assignmentCc, ccs, 500);
  await batch(p.assignmentEvent, events, 800);
  await batch(p.assignmentFollowUp, followups, 500);
  console.log(`assignments: ${N} | executors: ${executors.length} | cc: ${ccs.length} | events: ${events.length} | docs: ${noteDocs.length + verbalDocs.length + councilDocs.length + memoDocs.length}`);

  // ۳) اعلان‌ها + وضعیت خواندن (~۸۵٪ کاربران به‌طور میانگین)
  const notifs = [];
  for (let i = 0; i < 250; i++) {
    notifs.push({ id: nid("n"), kind: pick(["reminder", "moved", "invite", "cancel", "info"]), title: pick(NOTIF_TITLES), body: `متن اعلان ${i + 1} — دادهٔ ساختگی`, authorId: pick(registrars), at: new Date(NOW.getTime() - i * ri(1, 12) * 3600_000) });
  }
  await batch(p.notif, notifs);
  const reads = [];
  for (const n of notifs) {
    const ratio = ri(30, 90) / 100;
    for (const u of users) if (rnd() < ratio) reads.push({ id: nid("nr"), notifId: n.id, userId: u.id, readAt: n.at });
  }
  await batch(p.notifRead, reads, 800);
  console.log(`notifs: ${notifs.length} | reads: ${reads.length}`);

  // ۴) جلسات + روابط
  const meetings = [], owners = [], parts = [], required = [];
  for (let i = 0; i < 350; i++) {
    const mid = nid("m");
    const dayOffset = ri(-90, 180); // تاریخ جلسات هم نیمه‌شب UTC (رفتار واقعی اپ)
    const startMin = ri(8, 16) * 60;
    meetings.push({
      id: mid, title: `جلسهٔ ساختگی ${i + 1} — ${pick(SUBJECTS)}`, date: new Date(NOW.getTime() + dayOffset * DAY),
      start: startMin, end: startMin + pick([60, 90, 120]), type: pick(MEETING_TYPES),
      location: "ساختمان مرکزی", note: "",
      status: dayOffset < 0 ? pick(["done", "done", "cancelled"]) : "scheduled",
      createdById: secretarySeed.id, createdAt: NOW, updatedAt: NOW,
    });
    owners.push({ id: nid("mo"), meetingId: mid, userId: pick(users).id });
    const seenPart = new Set();
    for (let k2 = 0; k2 < ri(2, 6); k2++) {
      const u = pick(users);
      if (seenPart.has(u.id)) continue; // یکتایی (meetingId, userId)
      seenPart.add(u.id);
      parts.push({ id: nid("mp"), meetingId: mid, userId: u.id, status: chance(70) ? "accepted" : "pending", role: pick(["chair", "secretary", "member"]), respondedAt: chance(70) ? NOW : null });
    }
    const seenReq = new Set();
    for (let k2 = 0; k2 < ri(0, 3); k2++) {
      const ru = pick(users).id;
      if (!seenReq.has(ru)) { seenReq.add(ru); required.push({ id: nid("mr"), meetingId: mid, userId: ru }); }
    }
  }
  await batch(p.meeting, meetings, 200);
  await batch(p.meetingOwner, owners);
  await batch(p.participant, parts);
  await batch(p.requiredParticipant, required);
  console.log(`meetings: ${meetings.length}`);

  // ۵) ماموریت‌ها + همسفر/توقف
  const missions = [], comps = [], stops = [];
  for (let i = 0; i < 200; i++) {
    const msid = nid("ms");
    const sd = new Date(NOW.getTime() - ri(0, 300) * DAY);
    missions.push({ id: msid, title: `ماموریت ساختگی ${i + 1}`, destination: pick(["تهران", "اصفهان", "مشهد", "شیراز", "تبریز"]), startDate: sd, endDate: new Date(sd.getTime() + ri(1, 5) * DAY), note: "دادهٔ ساختگی", isClosed: chance(40), createdAt: NOW, updatedAt: NOW });
    const seenComp = new Set();
    for (let k2 = 0; k2 < ri(2, 5); k2++) {
      const cu = pick(users).id;
      if (!seenComp.has(cu)) { seenComp.add(cu); comps.push({ id: nid("mc"), missionId: msid, userId: cu, createdAt: NOW }); }
    }
    for (let k2 = 0; k2 < ri(2, 4); k2++) {
      stops.push({ id: nid("mt"), missionId: msid, kind: pick(TRIP_KINDS), title: `توقف ${k2 + 1}`, location: "اداره کل استانی", date: new Date(sd.getTime() + k2 * DAY), startMin: ri(8, 14) * 60, endMin: ri(15, 18) * 60, note: null, sort: k2, createdAt: NOW, updatedAt: NOW });
    }
  }
  await batch(p.mission, missions, 200);
  await batch(p.missionCompanion, comps);
  await batch(p.tripStop, stops);
  console.log(`missions: ${missions.length}`);

  // ۶) یادآوری پیامکی
  const sms = [];
  for (let i = 0; i < 400; i++) {
    const st = pick(["pending", "sent", "sent", "failed"]);
    const kind = pick(["hours_24", "night_before", "custom_minutes"]);
    sms.push({
      id: nid("s"), meetingId: pick(meetings).id, kind,
      ...(kind === "night_before" ? { nightHour: pick([20, 21, 22]) } : kind === "custom_minutes" ? { leadMinutes: pick([30, 60, 120]) } : {}),
      sendAt: new Date(NOW.getTime() + ri(-3, 10) * DAY), status: st,
      error: st === "failed" ? "عدم دسترسی به سرویس پیامک — دادهٔ ساختگی" : null,
      sentAt: st === "sent" ? new Date(NOW.getTime() - ri(0, 3) * DAY) : null, createdAt: NOW,
    });
  }
  await batch(p.smsReminder, sms);

  await p.$executeRawUnsafe("ANALYZE");
  console.log("DONE in", Math.round((Date.now() - t0) / 1000) + "s");
  await p.$disconnect();
}

main().catch((e) => { console.error(e); process.exit(1); });
