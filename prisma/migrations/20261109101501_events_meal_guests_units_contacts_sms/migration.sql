-- CreateEnum
CREATE TYPE "MealType" AS ENUM ('breakfast', 'lunch', 'dinner', 'other');

-- CreateEnum
CREATE TYPE "ParticipantRole" AS ENUM ('chair', 'secretary', 'member', 'guest');

-- CreateEnum
CREATE TYPE "SmsKind" AS ENUM ('invite', 'reminder', 'cancel', 'custom');

-- CreateEnum
CREATE TYPE "SmsStatus" AS ENUM ('queued', 'submitted', 'sent', 'delivered', 'failed', 'cancelled');

-- CreateEnum
CREATE TYPE "ScheduledReminderKind" AS ENUM ('hours_24', 'night_before', 'custom_minutes');

-- CreateEnum
CREATE TYPE "SmsReminderStatus" AS ENUM ('pending', 'sent', 'failed', 'cancelled');

-- AlterTable
ALTER TABLE "meetings" ADD COLUMN     "agenda" TEXT,
ADD COLUMN     "hostUnitId" TEXT,
ADD COLUMN     "locationAddress" TEXT,
ADD COLUMN     "locationNotes" TEXT,
ADD COLUMN     "mealEnabled" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "mealNotes" TEXT,
ADD COLUMN     "mealType" "MealType",
ADD COLUMN     "organizerUnitId" TEXT;

-- AlterTable
ALTER TABLE "participants" ADD COLUMN     "role" "ParticipantRole";

-- CreateTable
CREATE TABLE "org_units" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "org_units_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "meeting_org_units" (
    "id" TEXT NOT NULL,
    "meetingId" TEXT NOT NULL,
    "unitId" TEXT NOT NULL,

    CONSTRAINT "meeting_org_units_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "event_guests" (
    "id" TEXT NOT NULL,
    "meetingId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "position" TEXT,
    "org" TEXT,
    "mobile" TEXT,
    "role" "ParticipantRole" NOT NULL DEFAULT 'member',
    "contactId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "event_guests_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "contacts" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "mobile" TEXT,
    "position" TEXT,
    "org" TEXT,
    "notes" TEXT,
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "contacts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sms_messages" (
    "id" TEXT NOT NULL,
    "meetingId" TEXT,
    "meetingTitle" TEXT NOT NULL DEFAULT '',
    "phone" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "kind" "SmsKind" NOT NULL DEFAULT 'custom',
    "status" "SmsStatus" NOT NULL DEFAULT 'queued',
    "providerMessageId" TEXT,
    "error" TEXT,
    "scheduledFor" TIMESTAMP(3),
    "sentAt" TIMESTAMP(3),
    "deliveredAt" TIMESTAMP(3),
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "sms_messages_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sms_reminders" (
    "id" TEXT NOT NULL,
    "meetingId" TEXT NOT NULL,
    "kind" "ScheduledReminderKind" NOT NULL,
    "nightHour" INTEGER,
    "leadMinutes" INTEGER,
    "sendAt" TIMESTAMP(3) NOT NULL,
    "status" "SmsReminderStatus" NOT NULL DEFAULT 'pending',
    "error" TEXT,
    "sentAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sms_reminders_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "org_units_name_key" ON "org_units"("name");

-- CreateIndex
CREATE INDEX "meeting_org_units_unitId_idx" ON "meeting_org_units"("unitId");

-- CreateIndex
CREATE UNIQUE INDEX "meeting_org_units_meetingId_unitId_key" ON "meeting_org_units"("meetingId", "unitId");

-- CreateIndex
CREATE INDEX "event_guests_meetingId_idx" ON "event_guests"("meetingId");

-- CreateIndex
CREATE INDEX "contacts_name_idx" ON "contacts"("name");

-- CreateIndex
CREATE INDEX "sms_messages_meetingId_idx" ON "sms_messages"("meetingId");

-- CreateIndex
CREATE INDEX "sms_messages_status_scheduledFor_idx" ON "sms_messages"("status", "scheduledFor");

-- CreateIndex
CREATE INDEX "sms_messages_phone_idx" ON "sms_messages"("phone");

-- CreateIndex
CREATE INDEX "sms_reminders_status_sendAt_idx" ON "sms_reminders"("status", "sendAt");

-- CreateIndex
CREATE INDEX "sms_reminders_meetingId_idx" ON "sms_reminders"("meetingId");

-- CreateIndex
CREATE INDEX "meetings_organizerUnitId_idx" ON "meetings"("organizerUnitId");

-- CreateIndex
CREATE INDEX "meetings_hostUnitId_idx" ON "meetings"("hostUnitId");

-- AddForeignKey
ALTER TABLE "meetings" ADD CONSTRAINT "meetings_organizerUnitId_fkey" FOREIGN KEY ("organizerUnitId") REFERENCES "org_units"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "meetings" ADD CONSTRAINT "meetings_hostUnitId_fkey" FOREIGN KEY ("hostUnitId") REFERENCES "org_units"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "meeting_org_units" ADD CONSTRAINT "meeting_org_units_meetingId_fkey" FOREIGN KEY ("meetingId") REFERENCES "meetings"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "meeting_org_units" ADD CONSTRAINT "meeting_org_units_unitId_fkey" FOREIGN KEY ("unitId") REFERENCES "org_units"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "event_guests" ADD CONSTRAINT "event_guests_meetingId_fkey" FOREIGN KEY ("meetingId") REFERENCES "meetings"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "contacts" ADD CONSTRAINT "contacts_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sms_messages" ADD CONSTRAINT "sms_messages_meetingId_fkey" FOREIGN KEY ("meetingId") REFERENCES "meetings"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sms_reminders" ADD CONSTRAINT "sms_reminders_meetingId_fkey" FOREIGN KEY ("meetingId") REFERENCES "meetings"("id") ON DELETE CASCADE ON UPDATE CASCADE;
