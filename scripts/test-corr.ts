// تست منطق مکاتبات (اجرا با bun) — وضعیت پاسخ‌گویی محاسبه‌ای، فیلتر جستجو، حفظ ماتبات بی‌نیاز از پاسخ
import { corrReplyStateOf, queryAssignments } from "../src/lib/assignment-query";
import type { Assignment, CorrInfo } from "../src/lib/types";

const eq = (name: string, got: unknown, want: unknown) => {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  console.log(`${ok ? "PASS" : "FAIL"} — ${name}: got=${JSON.stringify(got)} want=${JSON.stringify(want)}\n`);
};

/** سازندهٔ تکلیف تستی — فقط فیلدهای لازم برای منطق پاسخ */
function mk(p: {
  corr?: CorrInfo;
  deadlineDateKey: string;
  deadlineMin?: number;
  title?: string;
}): Assignment {
  return {
    id: "t",
    docType: "note",
    letterNo: "۱",
    regDateKey: "2025-01-01" as unknown as string, // در این تست فقط برای جستجو استفاده می‌شود
    title: p.title ?? "نامه آزمونی",
    mainDgId: "dg",
    ccDgIds: [],
    importance: "normal",
    deadlineDateKey: p.deadlineDateKey,
    deadlineMin: p.deadlineMin ?? 12 * 60,
    expectedAction: "",
    progress: 0,
    lastAction: "",
    status: "active",
    createdAt: 0,
    updatedAt: 0,
    ...p,
  } as Assignment;
}

const now = new Date(2026, 9, 14, 10, 0); // 2026-10-14 10:00 — منبع واقعی «اکنون»

// ۱) نیازمند پاسخ، مهلت در آینده → در انتظار پاسخ
const corrNeedNoReply: CorrInfo = { sender: "س", receiver: "ر", corrKind: "incoming", needsReply: true };
eq("نیازمند پاسخ + مهلت آینده = در انتظار", corrReplyStateOf(mk({ corr: corrNeedNoReply, deadlineDateKey: "1405-07-22" }), now), "awaiting");

// ۲) نیازمند پاسخ، مهلت گذشته، بی‌پاسخ → تأخیر (محاسبه از مهلت)
eq("نیازمند پاسخ + مهلت گذشته = تاخیر", corrReplyStateOf(mk({ corr: corrNeedNoReply, deadlineDateKey: "1405-07-20" }), now), "late");

// ۳) پاسخ ثبت‌شده (تاریخ پاسخ) → پاسخ‌داده‌شده حتی اگر مهلت گذشته 
eq(
  "پاسخ ثبت‌شده = پاسخ‌داده‌شده (حتی با مهلت گذشته)",
  corrReplyStateOf(mk({ corr: { ...corrNeedNoReply, replyDateKey: "1405-07-21" }, deadlineDateKey: "1405-07-20" }), now),
  "answered",
);

// ۴) بی‌نیاز از پاسخ → هرگز تاخیردار نیست
eq(
  "بی‌نیاز از پاسخ = none (حتی با مهلت گذشته)",
  corrReplyStateOf(mk({ corr: { sender: "س", receiver: "ر", corrKind: "incoming", needsReply: false }, deadlineDateKey: "1405-07-10" }), now),
  "none",
);

// ۵) مکاتبه بدون corr (داده قدیمی) → none، بدون حدس
eq("بدون corr (دادهٔ قدیمی) = none", corrReplyStateOf(mk({ deadlineDateKey: "1405-07-10" }), now), "none");

// ۶) فیلتر جستجو: جستجوی فرستنده/گیرنده کار می‌کند
const list = [
  mk({ corr: corrNeedNoReply, deadlineDateKey: "1405-07-22", title: "بودجه سالانه" }),
  mk({ corr: { sender: "شهرداری", receiver: "معاونت", corrKind: "incoming", needsReply: true }, deadlineDateKey: "1405-07-23", title: "پروانه ساخت" }),
];
eq("جستجو بر اساس فرستنده", queryAssignments(list, { q: "شهرداری" }, now).length, 1);
eq("فیلتر docType مکاتبات", queryAssignments(list, { docType: "note" }, now).length, 2);
eq("جستجوی نامشخص = صفر نتیجه", queryAssignments(list, { q: "بیمه" }, now).length, 0);
