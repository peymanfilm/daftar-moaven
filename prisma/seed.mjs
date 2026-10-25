// ============================================================================
// اسکریپت Seed برای SQLite — فقط یک کاربر ادمین
// اجرا: node prisma/seed.mjs
// ============================================================================

import { PrismaClient } from "@prisma/client";
import { randomBytes, scrypt as _scrypt } from "node:crypto";
import { promisify } from "node:util";

const prisma = new PrismaClient();
const scrypt = promisify(_scrypt);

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

  console.log("✔ دادهٔ اولیه با موفقیت درج شد:");
  console.log("   کاربر ادمین: maha / 1234");
}

main()
  .catch((e) => {
    console.error("✖ خطا در seed:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
