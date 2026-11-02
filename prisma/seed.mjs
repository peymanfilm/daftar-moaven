// ============================================================================
// اسکریپت Seed — کاربران رسمی دفتر معاونت پژوهش
//
//   npm run db:seed
//
// این اسکریپت داده‌های عملیاتی (جلسه/تکلیف/اعلان) را پاک می‌کند و فهرست
// کاربران سازمانی را از نو می‌سازد. رمز اولیهٔ همهٔ کاربران: 1234
// (باید از پنل «کاربران» تغییر کند).
// ============================================================================

import { readFileSync } from "node:fs";
import { PrismaClient } from "@prisma/client";

// اگر DATABASE_URL در محیط نبود، از .env پروژه خوانده می‌شود (اسکریپت خام است، Next آن را لود نمی‌کند)
if (!process.env.DATABASE_URL) {
  try {
    const env = readFileSync(new URL("../.env", import.meta.url), "utf8");
    for (const line of env.split("\n")) {
      const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
      if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "").trim();
    }
  } catch {
    /* .env وجود ندارد؛ ادامه می‌دهیم */
  }
}
import { randomBytes, scrypt as _scrypt } from "node:crypto";
import { promisify } from "node:util";

const prisma = new PrismaClient();
const scrypt = promisify(_scrypt);

/** رمز اولیه — با متغیر محیطی SEED_PASSWORD قابل تغییر است */
const INITIAL_PASSWORD = process.env.SEED_PASSWORD ?? "1234";

/**
 * کاربران رسمی سازمان — نقش‌ها بر پایهٔ ساختار موجود:
 *   boss = معاون، secretary = مسئول دفتر، director = مدیرکل
 */
const USERS = [
  {
    name: "امین رضا عابدی نژاد",
    roleTitle: "معاون پژوهش جامعه المصطفی",
    userRole: "boss",
    phone: "09124510903",
    username: "abedinejad",
    color: "#2f7df6",
  },
  {
    name: "ابوالفضل مه آبادی",
    roleTitle: "مسئول دفتر معاونت پژوهش",
    userRole: "secretary",
    phone: "09109663201",
    username: "mehabadi",
    color: "#64748b",
  },
  {
    name: "احمد عابدی",
    roleTitle: "مدیر کل دفتر منابع و رویدادهای پژوهشی",
    userRole: "director",
    phone: "09127584468",
    username: "abedi",
    color: "#7c3aed",
  },
  {
    name: "مصطفی کایدیان",
    roleTitle: "مدیر کل دفتر آثار پژوهشی",
    userRole: "director",
    phone: "09122520557",
    username: "kaydian",
    color: "#0ea5e9",
  },
  {
    name: "مهدی نیکبخت",
    roleTitle: "مدیر کل دفتر برنامه ریزی، ارزیابی و پشتیبانی پژوهشی",
    userRole: "director",
    phone: "09123535065",
    username: "nikbakht",
    color: "#059669",
  },
  {
    name: "روح الله سلمانی",
    roleTitle: "مدیر انتشارات",
    userRole: "director",
    phone: "09126528392",
    username: "salmani",
    color: "#d97706",
  },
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
  await prisma.assignmentAttachment.deleteMany();
  await prisma.assignmentFollowUp.deleteMany();
  await prisma.memoRecipient.deleteMany();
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

  const passwordHash = await hashPassword(INITIAL_PASSWORD);

  console.log(`→ ایجاد ${USERS.length} کاربر سازمانی…`);
  for (const u of USERS) {
    await prisma.user.create({
      data: { ...u, passwordHash, isActive: true },
    });
  }

  console.log("✔ کاربران سازمانی درج شدند:");
  for (const u of USERS) console.log(`   ${u.username} — ${u.name} (${u.roleTitle})`);
  console.log(`   رمز اولیهٔ همه: ${INITIAL_PASSWORD === "1234" ? "1234" : "مقدار SEED_PASSWORD"}`);
}

main()
  .catch((e) => {
    console.error("✖ خطا در seed:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });