// ============================================================================
// اسکریپت Seed — کاربر ادمین (+ کاربران دمو با پرچم --demo)
//
//   npm run db:seed        → فقط کاربر ادمین (امن برای پروداکشن)
//   npm run db:seed:demo   → ادمین + ۱۰ کاربر دمو (فقط توسعه/آزمون)
//
// هشدار: هرگز در پروداکشن با --demo اجرا نکنید؛ رمز همهٔ کاربران دمو 1234 است.
// ============================================================================

import { PrismaClient } from "@prisma/client";
import { randomBytes, scrypt as _scrypt } from "node:crypto";
import { promisify } from "node:util";

const prisma = new PrismaClient();
const scrypt = promisify(_scrypt);

/** آیا کاربران دمو هم ساخته شوند؟ (پیش‌فرض: نه — فقط ادمین) */
const WITH_DEMO = process.argv.includes("--demo") || process.env.SEED_DEMO === "1";

/** کاربران دموی توسعه/آزمون — رمز عبور همه: 1234 */
const DEMO_USERS = [
  { name: "مهندس رحیمی", roleTitle: "معاون اجرایی (رئیس)", userRole: "boss", phone: "09120000011", color: "#2f7df6", username: "rahimi" },
  { name: "دکتر کریمی", roleTitle: "مدیرکل برنامه‌ریزی", userRole: "director", phone: "09120000012", color: "#7c3aed", username: "karimi" },
  { name: "علی رضایی", roleTitle: "مدیر پارک فناوری", userRole: "director", phone: "09120000013", color: "#0ea5e9", username: "rezaei" },
  { name: "مریم کریمی‌نیا", roleTitle: "مدیر اداری و مالی", userRole: "director", phone: "09120000014", color: "#db2777", username: "kariminia" },
  { name: "حسین مرادی", roleTitle: "مدیر فناوری اطلاعات", userRole: "director", phone: "09120000015", color: "#059669", username: "moradi" },
  { name: "فاطمه احمدی", roleTitle: "مدیر امور بین‌الملل", userRole: "director", phone: "09120000016", color: "#d97706", username: "ahmadi" },
  { name: "سارا محمدی", roleTitle: "کارشناس ارشد", userRole: "expert", phone: "09120000017", color: "#e11d48", username: "mohammadi" },
  { name: "محمد کاظمی", roleTitle: "کارشناس برنامه‌ریزی", userRole: "expert", phone: "09120000018", color: "#4f46e5", username: "kazemi" },
  { name: "زهرا حسینی", roleTitle: "کارشناس ارشد", userRole: "expert", phone: "09120000019", color: "#0891b2", username: "hosseini" },
  { name: "مسئول دفتر معاون", roleTitle: "مسئول دفتر معاون", userRole: "secretary", phone: "09120000010", color: "#64748b", username: "office" },
];

async function hashPassword(password) {
  const salt = randomBytes(16);
  const derived = await scrypt(password.normalize("NFKC"), salt, 64);
  return `scrypt$${salt.toString("hex")}$${derived.toString("hex")}`;
}

async function main() {
  console.log("→ پاک‌سازی دادهٔ قبلی…");

  // ترتیب مهم است (وابستگی‌های کلید خارجی)
  await prisma.assignmentEvent.deleteMany();
  await prisma.extRequest.deleteMany();
  await prisma.assignmentCc.deleteMany();
  await prisma.assignment.deleteMany();
  await prisma.noteDoc.deleteMany();
  await prisma.verbalDoc.deleteMany();
  await prisma.councilDoc.deleteMany();
  await prisma.memoDoc.deleteMany();
  await prisma.reminderDispatch.deleteMany();
  await prisma.recurrence.deleteMany();
  await prisma.requiredParticipant.deleteMany();
  await prisma.participant.deleteMany();
  await prisma.meetingOwner.deleteMany();
  await prisma.meeting.deleteMany();
  await prisma.mission.deleteMany();
  await prisma.notifRead.deleteMany();
  await prisma.notif.deleteMany();
  await prisma.otpCode.deleteMany();
  await prisma.authSession.deleteMany();
  await prisma.user.deleteMany();
  await prisma.appSetting.deleteMany();
  await prisma.tripStop.deleteMany();
  await prisma.missionCompanion.deleteMany();

  console.log("→ ایجاد کاربر ادمین…");

  const passwordHash = await hashPassword("1234");

  await prisma.user.create({
    data: {
      id: "admin",
      name: "مدیر سیستم",
      roleTitle: "مدیر کل",
      userRole: "boss",
      username: "maha",
      phone: "09120000001",
      passwordHash,
      color: "#2f7df6",
      isActive: true,
    },
  });

  if (WITH_DEMO) {
    console.log("→ ایجاد ۱۰ کاربر دموی توسعه…");
    for (const u of DEMO_USERS) {
      await prisma.user.create({ data: { ...u, userRole: u.userRole, passwordHash, isActive: true } });
    }
  }

  console.log("✔ دادهٔ اولیه با موفقیت درج شد:");
  console.log("   کاربر ادمین: maha / 1234");
  if (WITH_DEMO) {
    console.log(`   کاربران دمو: ${DEMO_USERS.length} کاربر (رمز همه 1234) — فقط برای توسعه`);
  }
}

main()
  .catch((e) => {
    console.error("✖ خطا در seed:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
