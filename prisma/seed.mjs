// ============================================================================
// دادهٔ اولیهٔ «زمان مدیران — دفتر معاونت»
// اجرا:  node prisma/seed.mjs      (یا: npm run db:seed)
// همان دادهٔ دموی اپ را به دیتابیس منتقل می‌کند؛ شناسه‌ها صریح‌اند تا
// پیوندها (missionId، owners، cc) درست برقرار شوند.
// ============================================================================

import { PrismaClient } from "@prisma/client";
import { createRequire } from "node:module";
import { randomBytes, scrypt as _scrypt } from "node:crypto";
import { promisify } from "node:util";

// jalaali-js بستهٔ CommonJS است؛ با createRequire در ESM بارگذاری می‌شود
const require = createRequire(import.meta.url);
const jalaali = require("jalaali-js");

const prisma = new PrismaClient();

// ---------- هش رمز عبور (هم‌الگوریتم با src/server/crypto.ts) ----------
const scrypt = promisify(_scrypt);

async function hashPassword(password) {
  const salt = randomBytes(16);
  const derived = await scrypt(password.normalize("NFKC"), salt, 64);
  return `scrypt$${salt.toString("hex")}$${derived.toString("hex")}`;
}

/**
 * رمز عبور اولیهٔ همهٔ کاربران دمو.
 * در پروداکشن هر کاربر باید رمز اختصاصی داشته باشد؛ این مقدار فقط برای
 * راه‌اندازی و تست نسخهٔ توسعه است.
 */
const DEMO_PASSWORD = process.env.SEED_DEMO_PASSWORD ?? "1234";

// ---------- ابزار تاریخ شمسی (هم‌قرارداد با src/lib/jalali.ts) ----------
const pad = (n) => String(n).padStart(2, "0");

function dateToKey(date) {
  const { jy, jm, jd } = jalaali.toJalaali(date);
  return `${jy}-${pad(jm)}-${pad(jd)}`;
}

function parseJKey(key) {
  const [jy, jm, jd] = key.split("-").map(Number);
  return { jy, jm, jd };
}

function keyToDate(key) {
  const { jy, jm, jd } = parseJKey(key);
  const g = jalaali.toGregorian(jy, jm, jd);
  return new Date(g.gy, g.gm - 1, g.gd);
}

function addDaysKey(key, days) {
  const d = keyToDate(key);
  d.setDate(d.getDate() + days);
  return dateToKey(d);
}

// دادهٔ دمو بر پایهٔ «امروز» ساخته می‌شود، اما در دیتابیس میلادی ذخیره می‌شود.
// تاریخ‌ها با UTC ظهر ذخیره می‌شوند تا در هر منطقهٔ زمانی همان «روز» بماند.
function toDateUTC(date) {
  return new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
}

const TODAY = dateToKey(new Date());
// d(n): تاریخ شمسی n روز بعد از امروز → شیء Date میلادی (UTC، فقط روز)
const d = (n) => toDateUTC(keyToDate(addDaysKey(TODAY, n)));
const hoursAgo = (n) => new Date(Date.now() - n * 3600_000);
const daysAgo = (n) => new Date(Date.now() - n * 86_400_000);

// ============================================================================
// ۱) کاربران — ۴ نقش؛ «me» همان مسئول دفتر است
// ============================================================================
const USERS = [
  { id: "boss", name: "مهندس رحیمی", roleTitle: "معاون اجرایی (رئیس)", userRole: "boss", username: "rahimi", phone: "09120000001", color: "#2f7df6", photo: "/avatars/boss.jpg" },
  { id: "dg", name: "دکتر کریمی", roleTitle: "مدیرکل برنامه‌ریزی", userRole: "director", username: "karimi", phone: "09120000002", color: "#7c3aed", photo: "/avatars/dg.jpg" },
  { id: "ali", name: "علی رضایی", roleTitle: "مدیر پارک فناوری", userRole: "director", username: "rezaei", phone: "09120000003", color: "#0ea5e9", photo: "/avatars/ali.jpg" },
  { id: "maryam", name: "مریم کریمی‌نیا", roleTitle: "مدیر اداری و مالی", userRole: "director", username: "kariminia", phone: "09120000004", color: "#db2777", photo: "/avatars/maryam.jpg" },
  { id: "hossein", name: "حسین مرادی", roleTitle: "مدیر فناوری اطلاعات", userRole: "director", username: "moradi", phone: "09120000005", color: "#059669", photo: "/avatars/hossein.jpg", outOfOffice: true },
  { id: "fateme", name: "فاطمه احمدی", roleTitle: "مدیر امور بین‌الملل", userRole: "director", username: "ahmadi", phone: "09120000006", color: "#d97706", photo: "/avatars/fateme.jpg" },
  { id: "sara", name: "سارا محمدی", roleTitle: "کارشناس ارشد", userRole: "expert", username: "mohammadi", phone: "09120000007", color: "#e11d48", photo: "/avatars/sara.jpg" },
  { id: "mohammad", name: "محمد کاظمی", roleTitle: "کارشناس برنامه‌ریزی", userRole: "expert", username: "kazemi", phone: "09120000008", color: "#4f46e5", photo: "/avatars/mohammad.jpg" },
  { id: "zahra", name: "زهرا حسینی", roleTitle: "کارشناس ارشد", userRole: "expert", username: "hosseini", phone: "09120000009", color: "#0891b2", photo: "/avatars/zahra.jpg" },
  // «me» در دادهٔ اپ کاربر واقعی نبود؛ اینجا مسئول دفتر معاون است
  { id: "me", name: "مسئول دفتر معاون", roleTitle: "مسئول دفتر معاون", userRole: "secretary", username: "office", phone: "09120000010", color: "#64748b", photo: null },
];

// ============================================================================
// ۲) جلسات
// ============================================================================
function meetings() {
  const t1 = d(1), t2 = d(2), t3 = d(3), t4 = d(4);
  return [
    {
      id: "m1", title: "جلسه شورای راهبردی معاونت", date: d(0), start: 600, end: 690,
      type: "internal", location: "اتاق جلسات اختصاصی معاونت", bufferBefore: 15, bufferAfter: 0,
      note: "پیش از جلسه، گزارش عملکرد سه‌ماهه را برای رئیس جداگانه ارسال شود. موضوع انتقال دکتر حسینی محرمانه است و در صورت‌جلسه قید نشود.",
      createdAt: daysAgo(2),
      owners: ["boss", "me"],
      participants: [["dg", "accepted"], ["ali", "accepted"], ["sara", "accepted"], ["mohammad", "pending"], ["zahra", "declined"]],
      checklist: [["c1", "کاتالوگ پروژه‌های نیمه‌اول", true], ["c2", "پرونده ارباب‌رجوع (شرکت آرین)", false], ["c3", "فایل صورت‌جلسه قبل", true]],
    },
    {
      id: "m2", title: "هم‌اندیشی فردی با مدیرکل", date: d(0), start: 645, end: 675,
      type: "urgent", location: "دفتر مدیرکل", bufferBefore: 10, bufferAfter: 10,
      note: "فقط رئیس و مسئول دفتر: بحث ارتقای ساختار معاونت مطرح می‌شود.",
      createdAt: daysAgo(1),
      owners: ["boss", "dg", "me"],
      participants: [["dg", "accepted"], ["boss", "accepted"]],
      checklist: [["c4", "سرفصل‌های بودجه ۱۴۰۵", false]],
    },
    {
      id: "m3", title: "اذان ظهر، اقامه نماز و استراحت", date: d(0), start: 750, end: 780,
      type: "prayer", location: "نمازخانه سازمان", bufferBefore: 0, bufferAfter: 0, note: "",
      createdAt: daysAgo(2), owners: ["boss", "dg", "me"], participants: [], checklist: [],
    },
    {
      id: "m4", title: "بررسی تندرو گزارش عملکرد", date: d(0), start: 795, end: 840,
      type: "internal", location: "اتاق جلسات اختصاصی معاونت", bufferBefore: 15, bufferAfter: 15, note: "",
      createdAt: hoursAgo(12), owners: ["boss", "me"],
      participants: [["ali", "accepted"], ["mohammad", "accepted"], ["fateme", "pending"]],
      checklist: [["c5", "داشبورد شاخص‌ها", true]],
    },
    {
      id: "m5", title: "ملاقات ارباب‌رجوع: هلدینگ فناوران البرز", date: d(0), start: 870, end: 915,
      type: "guest", location: "سالن کنفرانس", bufferBefore: 15, bufferAfter: 0,
      note: "تاکید بر قرارداد حمایت از شرکت‌های دانش‌بنیان؛ رئیس ترجیح می‌دهد بدون عکاسی باشد.",
      createdAt: hoursAgo(1), owners: ["boss", "me"],
      participants: [["dg", "accepted"], ["maryam", "accepted"]],
      checklist: [["c6", "کاتالوگ معاونت", false], ["c7", "چای و پذیرایی", false]],
    },
    {
      id: "m6", title: "جلسه هم‌اندیشی بودجه سالانه", date: t1, start: 540, end: 630,
      type: "internal", location: "اتاق جلسات اختصاصی معاونت", bufferBefore: 15, bufferAfter: 15, note: "",
      createdAt: hoursAgo(2), owners: ["boss", "me"],
      participants: [["dg", "pending"], ["maryam", "accepted"], ["mohammad", "accepted"]],
      checklist: [["c8", "جدول اعتبارات پیشنهادی", false]],
    },
    {
      id: "m7", title: "جلسه فوری با مدیرکل (محرمانه)", date: t1, start: 660, end: 705,
      type: "urgent", location: "دفتر مدیرکل", bufferBefore: 10, bufferAfter: 10,
      note: "بدون اطلاع به سایر مدیران؛ فقط دستور رئیس.",
      createdAt: hoursAgo(1.5), owners: ["boss", "dg", "me"],
      participants: [["dg", "accepted"]], checklist: [],
    },
    {
      id: "m8", title: "ملاقات هیئت تجاری خارجی", date: t1, start: 780, end: 870,
      type: "guest", location: "سالن کنفرانس", bufferBefore: 30, bufferAfter: 15, note: "",
      createdAt: hoursAgo(1), owners: ["boss", "me"],
      participants: [["fateme", "accepted"], ["ali", "pending"]],
      checklist: [["c9", "ترجمه هم‌زمان", false]],
    },
    {
      id: "m9", title: "بررسی پیشرفت پروژه‌های عمرانی", date: t2, start: 510, end: 600,
      type: "internal", location: "اتاق جلسات اختصاصی معاونت", bufferBefore: 15, bufferAfter: 0, note: "",
      createdAt: daysAgo(1), owners: ["boss", "me"],
      participants: [["ali", "accepted"], ["hossein", "declined"], ["sara", "pending"]],
      checklist: [],
    },
    {
      id: "m10", title: "هم‌اندیشی مدیران معاونت", date: t3, start: 600, end: 720,
      type: "internal", location: "اتاق جلسات اختصاصی معاونت", bufferBefore: 15, bufferAfter: 15, note: "",
      createdAt: daysAgo(1), owners: ["boss", "dg", "me"],
      participants: [["dg", "accepted"], ["maryam", "accepted"], ["ali", "accepted"], ["fateme", "accepted"], ["hossein", "pending"]],
      checklist: [],
    },
    {
      id: "m12", title: "دیدار با فرماندار و شورای برنامه‌ریزی استان", date: t2, start: 600, end: 690,
      type: "guest", location: "فرمانداری اردبیل", bufferBefore: 20, bufferAfter: 10,
      note: "محور اصلی: رفع گلوگاه اعتبارات طرح‌های نیمه‌تمام.",
      createdAt: daysAgo(1), missionId: "ms1", owners: ["boss", "me"],
      participants: [["dg", "accepted"], ["fateme", "accepted"]],
      checklist: [["c10", "پرونده طرح‌های نیمه‌تمام استان", false], ["c11", "سوالات هتل و بلیت هیئت", true]],
    },
    {
      id: "m13", title: "بازدید از شهرک صنعتی و جلسه با سرمایه‌گذاران", date: t3, start: 540, end: 660,
      type: "internal", location: "شهرک صنعتی اردبیل", bufferBefore: 30, bufferAfter: 0, note: "",
      createdAt: hoursAgo(12), missionId: "ms1", owners: ["boss", "me"],
      participants: [["ali", "accepted"], ["fateme", "pending"]],
      checklist: [["c12", "لیست سرمایه‌گذاران مرتبط", false]],
    },
    {
      id: "m11", title: "دیدار ارباب‌رجوع: دانشگاه صنعتی شریف", date: t4, start: 570, end: 645,
      type: "guest", location: "سالن کنفرانس", bufferBefore: 15, bufferAfter: 0, note: "",
      createdAt: hoursAgo(12), owners: ["boss", "me"],
      participants: [["fateme", "accepted"]], checklist: [],
    },
  ];
}

// ============================================================================
// ۳) تکالیف
// ============================================================================
function assignments() {
  return [
    {
      id: "as1", title: "بررسی فرآیند ارتقای رتبه کارکنان", docType: "note", letterNo: "۱۴۰۴/۰۴۵۲",
      regDate: d(-6), mainDgId: "dg", importance: "normal", deadlineDate: d(10), deadlineMin: 840,
      expectedAction: "بازنگری ضوابط ارتقای رتبه و ارائه گزارش پیشنهادی به معاونت حداکثر ظرف ده روز کاری.",
      progress: 20, lastAction: "ارسال فرم خوداظهاری به واحدهای تابعه", status: "active",
      createdAt: daysAgo(6), updatedAt: hoursAgo(24), cc: [],
    },
    {
      id: "as2", title: "گزارش نهایی بودجه ۱۴۰۴", docType: "note", letterNo: "۱۴۰۴/۰۴۶۱",
      regDate: d(-12), mainDgId: "maryam", importance: "urgent", deadlineDate: d(1), deadlineMin: 600,
      expectedAction: "تطبیق ردیف اعتبارات پیشنهادی با سند بودجه و ارسال نسخه نهایی برای جلسه هیئت‌مدیره.",
      progress: 40, lastAction: "تطبیق ردیف اعتبارات با سازمان برنامه", status: "active",
      remindersSent: 1, createdAt: daysAgo(12), updatedAt: hoursAgo(12), cc: [],
    },
    {
      id: "as3", title: "آیین‌نامه پیشنهادی استخدامی", docType: "note", letterNo: "۱۴۰۴/۰۴۳۳",
      regDate: d(-18), mainDgId: "dg", importance: "normal", deadlineDate: d(14), deadlineMin: 720,
      expectedAction: "نهایی‌سازی متن آیین‌نامه پس از اعمال اظهارنظر واحد حقوقی و ارسال به دبیرخانه.",
      progress: 60, lastAction: "اعمال اظهارنظر حقوقی در متن آیین‌نامه", status: "active",
      createdAt: daysAgo(18), updatedAt: daysAgo(2), cc: [],
    },
    {
      id: "as4", title: "پیگیری مصوبات شورای فناوری", docType: "council", letterNo: "مصوبه ۱۲/شورا",
      regDate: d(-21), docContext: "جلسه عادی شورای فناوری", mainDgId: "ali", importance: "critical",
      deadlineDate: d(-2), deadlineMin: 840,
      expectedAction: "اجرایی‌سازی سه مصوبه شورا و اعلام درصد پیشرفت هر محور به‌صورت هفتگی.",
      progress: 80, lastAction: "دریافت گزارش پیشرفت از پارک فناوری", status: "active",
      remindersSent: 2, createdAt: daysAgo(21), updatedAt: hoursAgo(5), cc: ["hossein", "fateme"],
    },
    {
      id: "as5", title: "تدارکات جشنواره نوآوری و شکوفایی", docType: "verbal", letterNo: "—",
      regDate: d(-3), docContext: "حاشیه جلسه صبحگاهی هیئت ریاسه", orderMin: 570, mainDgId: "fateme",
      importance: "normal", deadlineDate: d(5), deadlineMin: 900,
      expectedAction: "هماهنگی غرفه معاونت، فهرست نمایشگاه‌های فناورانه و تدارک پذیرایی هیئت‌های دعوت‌شده.",
      progress: 90, lastAction: "توزیع دستورالعمل اجرایی بین کمیته‌ها", status: "active",
      createdAt: daysAgo(3), updatedAt: hoursAgo(19), cc: ["ali"],
    },
    {
      id: "as6", title: "سامانه یکپارچه مکاتبات اداری", docType: "note", letterNo: "۱۴۰۴/۰۴۷۹",
      regDate: d(-15), mainDgId: "hossein", importance: "normal", deadlineDate: d(4), deadlineMin: 720,
      expectedAction: "ارائه طرح فنی یکپارچه‌سازی سامانه‌های مکاتبات با درگاه ملی خدمات دولت هوشمند.",
      progress: 50, lastAction: "تکمیل استعلام‌های فنی از سه اداره کل", status: "awaiting_ext",
      createdAt: daysAgo(15), updatedAt: daysAgo(2), cc: [],
      extRequest: { newDate: d(11), newMin: 720, reason: "حجم بالای استعلامات سازمانی", requestedAt: daysAgo(2) },
    },
    {
      id: "as7", title: "گزارش جامع حسابرسی مالی سالانه", docType: "note", letterNo: "۱۴۰۴/۰۴۵۸",
      regDate: d(-25), mainDgId: "maryam", importance: "urgent", deadlineDate: d(2), deadlineMin: 570,
      expectedAction: "تطبیق صورت‌های مالی با حسابرس مستقل و مستندسازی پاسخ به یافته‌های کنترلی.",
      progress: 70, lastAction: "ارسال مستندات به حسابرس مستقل", status: "awaiting_ext",
      remindersSent: 1, createdAt: daysAgo(25), updatedAt: daysAgo(1), cc: ["dg"],
      extRequest: { newDate: d(9), newMin: 570, reason: "همزمانی با ممیزی داخلی", requestedAt: daysAgo(1) },
    },
    {
      id: "as8", title: "پیوست فرهنگی سفرهای استانی", docType: "verbal", letterNo: "—",
      regDate: d(-9), mainDgId: "fateme", importance: "normal", deadlineDate: d(3), deadlineMin: 780,
      expectedAction: "تهیه پیوست فرهنگی و اجتماعی سفرهای استانی سال جاری برای ارائه به هیئت وزیران.",
      progress: 100, lastAction: "ارسال گزارش پایانی به دبیرخانه معاونت", status: "awaiting_closure",
      createdAt: daysAgo(9), updatedAt: hoursAgo(10), cc: [],
    },
    {
      id: "as9", title: "طرح هوشمندسازی انبار اموال", docType: "council", letterNo: "مصوبه ۰۹/شورا",
      regDate: d(-16), mainDgId: "ali", importance: "normal", deadlineDate: d(1), deadlineMin: 660,
      expectedAction: "تحویل سامانه ردیابی هوشمند اموال به بهره‌برداری و آموزش کاربران شاهد.",
      progress: 100, lastAction: "تحویل سامانه به بهره‌برداری", status: "awaiting_closure",
      createdAt: daysAgo(16), updatedAt: hoursAgo(7), cc: ["hossein"],
    },
    {
      id: "as10", title: "بازنگری چارت سازمانی معاونت", docType: "note", letterNo: "۱۴۰۴/۰۳۸۷",
      regDate: d(-30), mainDgId: "dg", importance: "normal", deadlineDate: d(-10), deadlineMin: 840,
      expectedAction: "بازنگری ساختار واحدها و ارائه چارت پیشنهادی برای تصویب معاونت.",
      progress: 100, lastAction: "ابلاغ چارت جدید به واحدها", status: "archived",
      closedDate: d(-7), finalApprover: "office", delayDays: 3,
      createdAt: daysAgo(30), updatedAt: daysAgo(7), cc: ["maryam"],
    },
    {
      id: "as11", title: "گزارش تحلیلی نیروی انسانی سالانه", docType: "note", letterNo: "۱۴۰۴/۰۴۰۱",
      regDate: d(-28), mainDgId: "maryam", importance: "normal", deadlineDate: d(-8), deadlineMin: 600,
      expectedAction: "تحلیل ترکیب نیروی انسانی، ریزش و جایگزینی و ارائه گزارش به هیئت ارزیابی.",
      progress: 100, lastAction: "ارائه گزارش به هیئت ارزیابی", status: "archived",
      closedDate: d(-11), finalApprover: "deputy", delayDays: -3,
      createdAt: daysAgo(28), updatedAt: daysAgo(11), cc: [],
    },
    {
      id: "as12", title: "مصوبه سفرهای خارجی هیئت‌های تجاری", docType: "council", letterNo: "مصوبه ۱۴/شورا",
      regDate: d(-26), mainDgId: "fateme", importance: "urgent", deadlineDate: d(-5), deadlineMin: 780,
      expectedAction: "صدور بخشنامه هماهنگی سفرهای خارجی مطابق مصوبه کمیسیون اقتصاد.",
      progress: 100, lastAction: "صدور بخشنامه هماهنگی سفرها", status: "archived",
      closedDate: d(-5), finalApprover: "deputy", delayDays: 0, remindersSent: 1,
      createdAt: daysAgo(26), updatedAt: daysAgo(5), cc: ["ali"],
    },
  ];
}

// ============================================================================
// اجرای seed
// ============================================================================
async function main() {
  console.log("→ پاک‌سازی دادهٔ قبلی…");
  // ترتیب مهم است (وابستگی‌های کلید خارجی)
  await prisma.assignmentEvent.deleteMany();
  await prisma.extRequest.deleteMany();
  await prisma.assignmentCc.deleteMany();
  await prisma.assignment.deleteMany();
  // جدول‌های سندِ اختصاصی نوع (باقی‌مانده از اجراهای قبلی) نیز پاک می‌شوند
  await prisma.noteDoc.deleteMany();
  await prisma.verbalDoc.deleteMany();
  await prisma.councilDoc.deleteMany();
  await prisma.memoDoc.deleteMany();

  await prisma.reminderDispatch.deleteMany();
  await prisma.recurrence.deleteMany();
  await prisma.requiredParticipant.deleteMany();
  await prisma.checklistItem.deleteMany();
  await prisma.participant.deleteMany();
  await prisma.meetingOwner.deleteMany();
  await prisma.meeting.deleteMany();
  await prisma.mission.deleteMany();
  await prisma.notifRead.deleteMany();
  await prisma.notif.deleteMany();
  await prisma.otpCode.deleteMany();
  await prisma.authSession.deleteMany();
  await prisma.user.deleteMany();

  console.log("→ کاربران…");
  const demoHash = await hashPassword(DEMO_PASSWORD);
  for (const u of USERS) {
    await prisma.user.create({
      data: {
        id: u.id, name: u.name, roleTitle: u.roleTitle, userRole: u.userRole,
        username: u.username, phone: u.phone, color: u.color, photo: u.photo ?? null,
        outOfOffice: u.outOfOffice ?? false, isActive: true,
        passwordHash: demoHash,
      },
    });
  }

  console.log("→ ماموریت…");
  await prisma.mission.create({
    data: {
      id: "ms1", title: "سفر استانی اردبیل", destination: "اردبیل",
      startDate: d(2), endDate: d(3),
      note: "همراهی رئیس در سفر استانی؛ هتل و بلیت قطعی است. برنامه روز دوم با تاخیر احتمالی پرواز جابه‌جا می‌شود.",
      isClosed: false, createdAt: hoursAgo(20),
    },
  });

  console.log("→ جلسات…");
  for (const m of meetings()) {
    await prisma.meeting.create({
      data: {
        id: m.id, title: m.title, date: m.date, start: m.start, end: m.end,
        type: m.type, location: m.location, bufferBefore: m.bufferBefore, bufferAfter: m.bufferAfter,
        note: m.note, status: "scheduled", missionId: m.missionId ?? null, createdAt: m.createdAt,
        owners: { create: m.owners.map((userId) => ({ userId })) },
        participants: {
          create: m.participants.map(([userId, status]) => ({ userId, status })),
        },
        checklist: {
          create: m.checklist.map(([id, text, isDone], i) => ({ id, text, isDone, sort: i })),
        },
      },
    });
  }

  console.log("→ تکالیف…");
  for (const a of assignments()) {
    await prisma.assignment.create({
      data: {
        id: a.id, docType: a.docType, letterNo: a.letterNo, regDate: a.regDate, title: a.title,
        mainDg: { connect: { id: a.mainDgId } }, importance: a.importance, deadlineDate: a.deadlineDate,
        deadlineMin: a.deadlineMin, expectedAction: a.expectedAction, progress: a.progress,
        lastAction: a.lastAction, status: a.status, remindersSent: a.remindersSent ?? 0,
        closedDate: a.closedDate ?? null, finalApprover: a.finalApprover ?? null,
        delayDays: a.delayDays ?? null,
        // زمینهٔ اختصاصی نوع سند در جدول‌های اختصاصی (پس از نرمال‌سازی) ثبت می‌شود
        ...(a.docType === "note" && a.docContext != null
          ? { noteDoc: { create: { context: a.docContext } } }
          : {}),
        ...(a.docType === "verbal"
          ? { verbalDoc: { create: { context: a.docContext ?? null, orderMin: a.orderMin ?? null } } }
          : {}),
        ...(a.docType === "council" && a.docContext != null
          ? { councilDoc: { create: { context: a.docContext } } }
          : {}),
        ...(a.docType === "memo" && a.docContext != null
          ? { memoDoc: { create: { context: a.docContext } } }
          : {}),
        createdAt: a.createdAt, updatedAt: a.updatedAt,
        cc: { create: a.cc.map((userId) => ({ userId })) },
        ...(a.extRequest
          ? {
              extRequest: {
                create: {
                  newDate: a.extRequest.newDate, newMin: a.extRequest.newMin,
                  reason: a.extRequest.reason, requestedAt: a.extRequest.requestedAt,
                },
              },
            }
          : {}),
        events: {
          create: [
            { action: "created", detail: "ثبت و ابلاغ دستور به کارتابل مدیرکل", at: a.createdAt, actorId: "me" },
            ...(a.status === "archived"
              ? [{ action: "approve_closure", detail: "تایید نهایی و بایگانی", at: a.updatedAt, actorId: "me" }]
              : []),
            ...(a.status === "awaiting_ext"
              ? [{ action: "request_ext", detail: a.extRequest?.reason ?? "", at: a.updatedAt, actorId: a.mainDgId }]
              : []),
            ...(a.status === "awaiting_closure"
              ? [{ action: "submit_closure", detail: "اعلام پایان اقدام", at: a.updatedAt, actorId: a.mainDgId }]
              : []),
          ],
        },
      },
    });
  }

  console.log("→ اعلان‌ها…");
  const NOTIFS = [
    ["n1", "reminder", "یادآوری ۱۵ دقیقه تا شروع جلسه", "جلسه شورای راهبردی معاونت به‌زودی آغاز می‌شود.", 12, false],
    ["n2", "moved", "جلسه هم‌اندیشی بودجه سالانه جابه‌جا شد", "به ساعت ۱۱:۰۰ منتقل شد.", 45, false],
    ["n3", "info", "دستور جدید هیئت ریاسه", "برنامه امروز دبیرخانه معاونت به‌روزرسانی شد.", 95, false],
    ["n4", "cancel", "لغو جلسه گروه توسعه", "به دلیل هم‌پوشانی با کمیسیون معاونت لغو شد.", 300, true],
    ["n5", "moved", "تغییر زمان جلسه با مدیرعامل", "زمان جلسه از ۱۱:۴۵ به ۱۳:۰۰ تغییر یافت.", 420, true],
    ["n6", "info", "اطلاعیه مهم اداری", "دستورالعمل جدید در سامانه جلسات بارگذاری شد.", 540, true],
  ];
  for (const [id, kind, title, body, minutesAgo, read] of NOTIFS) {
    await prisma.notif.create({
      data: {
        id, kind, title, body, authorId: "me", at: new Date(Date.now() - minutesAgo * 60_000),
        // خوانده‌شده‌ها برای «me» ثبت می‌شود تا رفتار چندکاربره نمایش داده شود
        ...(read ? { reads: { create: [{ userId: "me" }] } } : {}),
      },
    });
  }

  console.log("→ تنظیمات دفتر…");
  await prisma.appSetting.upsert({
    where: { id: "global" },
    update: {},
    create: {
      id: "global", workDays: [0, 1, 2, 3], workStart: 480, workEnd: 900,
      specialAlert: true, theme: "dark", autoSync: true,
    },
  });

  const counts = {
    کاربران: await prisma.user.count(),
    جلسات: await prisma.meeting.count(),
    شرکت‌کنندگان: await prisma.participant.count(),
    تکالیف: await prisma.assignment.count(),
    ماموریت‌ها: await prisma.mission.count(),
    اعلان‌ها: await prisma.notif.count(),
  };
  console.log("\n✔ دادهٔ اولیه با موفقیت درج شد:");
  for (const [k, v] of Object.entries(counts)) console.log(`   ${k}: ${v}`);
}

main()
  .catch((e) => {
    console.error("✖ خطا در seed:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
