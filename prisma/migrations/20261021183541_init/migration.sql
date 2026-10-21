-- CreateEnum
CREATE TYPE "UserRole" AS ENUM ('boss', 'director', 'expert', 'secretary');

-- CreateEnum
CREATE TYPE "OtpPurpose" AS ENUM ('login', 'verify_phone');

-- CreateEnum
CREATE TYPE "MeetingType" AS ENUM ('urgent', 'internal', 'guest', 'prayer', 'teaching', 'council', 'headship');

-- CreateEnum
CREATE TYPE "MeetingStatus" AS ENUM ('scheduled', 'cancelled');

-- CreateEnum
CREATE TYPE "ParticipantStatus" AS ENUM ('accepted', 'pending', 'declined');

-- CreateEnum
CREATE TYPE "RecurrencePattern" AS ENUM ('weekly', 'monthly');

-- CreateEnum
CREATE TYPE "ReminderKind" AS ENUM ('pre_15_minutes', 'start');

-- CreateEnum
CREATE TYPE "DocType" AS ENUM ('verbal', 'note', 'council', 'memo');

-- CreateEnum
CREATE TYPE "Importance" AS ENUM ('normal', 'urgent', 'critical');

-- CreateEnum
CREATE TYPE "AssignmentStatus" AS ENUM ('active', 'awaiting_ext', 'awaiting_closure', 'archived');

-- CreateEnum
CREATE TYPE "ApproverRole" AS ENUM ('deputy', 'office');

-- CreateEnum
CREATE TYPE "AssignmentAction" AS ENUM ('created', 'progress', 'request_ext', 'approve_ext', 'reject_ext', 'submit_closure', 'approve_closure', 'reject_closure', 'terminate', 'reopen', 'reminder', 'mission_link');

-- CreateEnum
CREATE TYPE "NotifKind" AS ENUM ('reminder', 'moved', 'invite', 'cancel', 'info', 'accepted', 'rejected');

-- CreateEnum
CREATE TYPE "ThemeName" AS ENUM ('dark', 'light');

-- CreateTable
CREATE TABLE "users" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "roleTitle" TEXT NOT NULL,
    "userRole" "UserRole" NOT NULL,
    "phone" TEXT NOT NULL,
    "color" TEXT NOT NULL,
    "photo" TEXT,
    "outOfOffice" BOOLEAN NOT NULL DEFAULT false,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "auth_sessions" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "userAgent" TEXT,
    "ip" TEXT,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "revokedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "auth_sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "otp_codes" (
    "id" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "codeHash" TEXT NOT NULL,
    "purpose" "OtpPurpose" NOT NULL DEFAULT 'login',
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "maxAttempts" INTEGER NOT NULL DEFAULT 5,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "consumedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "otp_codes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "missions" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "destination" TEXT NOT NULL,
    "startDate" DATE NOT NULL,
    "endDate" DATE NOT NULL,
    "note" TEXT NOT NULL DEFAULT '',
    "isClosed" BOOLEAN NOT NULL DEFAULT false,
    "closedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "missions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "meetings" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "start" INTEGER NOT NULL,
    "end" INTEGER NOT NULL,
    "type" "MeetingType" NOT NULL,
    "location" TEXT NOT NULL,
    "bufferBefore" INTEGER NOT NULL DEFAULT 0,
    "bufferAfter" INTEGER NOT NULL DEFAULT 0,
    "note" TEXT NOT NULL DEFAULT '',
    "status" "MeetingStatus" NOT NULL DEFAULT 'scheduled',
    "cancelledAt" TIMESTAMP(3),
    "cancelReason" TEXT,
    "term" TEXT,
    "courseName" TEXT,
    "className" TEXT,
    "sessionNumber" INTEGER,
    "missionId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "meetings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "meeting_owners" (
    "id" TEXT NOT NULL,
    "meetingId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,

    CONSTRAINT "meeting_owners_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "participants" (
    "id" TEXT NOT NULL,
    "meetingId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "status" "ParticipantStatus" NOT NULL DEFAULT 'pending',
    "respondedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "participants_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "checklist_items" (
    "id" TEXT NOT NULL,
    "meetingId" TEXT NOT NULL,
    "text" TEXT NOT NULL,
    "isDone" BOOLEAN NOT NULL DEFAULT false,
    "sort" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "checklist_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "required_participants" (
    "id" TEXT NOT NULL,
    "meetingId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,

    CONSTRAINT "required_participants_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "recurrences" (
    "id" TEXT NOT NULL,
    "meetingId" TEXT NOT NULL,
    "pattern" "RecurrencePattern" NOT NULL,
    "daysOfWeek" INTEGER[],
    "dayOfMonth" INTEGER,
    "endDate" DATE,
    "occurrences" INTEGER,

    CONSTRAINT "recurrences_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "reminder_dispatches" (
    "id" TEXT NOT NULL,
    "meetingId" TEXT NOT NULL,
    "kind" "ReminderKind" NOT NULL,
    "date" DATE NOT NULL,
    "sentAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "reminder_dispatches_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "assignments" (
    "id" TEXT NOT NULL,
    "docType" "DocType" NOT NULL,
    "letterNo" TEXT NOT NULL,
    "regDate" DATE NOT NULL,
    "title" TEXT NOT NULL,
    "mainDgId" TEXT NOT NULL,
    "importance" "Importance" NOT NULL DEFAULT 'normal',
    "deadlineDate" DATE NOT NULL,
    "deadlineMin" INTEGER NOT NULL,
    "expectedAction" TEXT NOT NULL,
    "progress" INTEGER NOT NULL DEFAULT 0,
    "lastAction" TEXT NOT NULL DEFAULT '',
    "status" "AssignmentStatus" NOT NULL DEFAULT 'active',
    "remindersSent" INTEGER NOT NULL DEFAULT 0,
    "closedDate" DATE,
    "finalApprover" "ApproverRole",
    "delayDays" INTEGER,
    "defectNote" TEXT,
    "extRejectedReason" TEXT,
    "followUpDate" DATE,
    "followUpLabel" TEXT,
    "docContext" TEXT,
    "orderMin" INTEGER,
    "missionId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "assignments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "assignment_cc" (
    "id" TEXT NOT NULL,
    "assignmentId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,

    CONSTRAINT "assignment_cc_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ext_requests" (
    "id" TEXT NOT NULL,
    "assignmentId" TEXT NOT NULL,
    "newDate" DATE NOT NULL,
    "newMin" INTEGER NOT NULL,
    "reason" TEXT NOT NULL,
    "requestedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ext_requests_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "assignment_events" (
    "id" TEXT NOT NULL,
    "assignmentId" TEXT NOT NULL,
    "actorId" TEXT,
    "action" "AssignmentAction" NOT NULL,
    "detail" TEXT NOT NULL DEFAULT '',
    "at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "assignment_events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "notifs" (
    "id" TEXT NOT NULL,
    "kind" "NotifKind" NOT NULL,
    "title" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "authorId" TEXT,
    "at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "notifs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "notif_reads" (
    "id" TEXT NOT NULL,
    "notifId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "readAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "notif_reads_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "app_settings" (
    "id" TEXT NOT NULL DEFAULT 'global',
    "workDays" INTEGER[],
    "workStart" INTEGER NOT NULL DEFAULT 480,
    "workEnd" INTEGER NOT NULL DEFAULT 900,
    "specialAlert" BOOLEAN NOT NULL DEFAULT true,
    "theme" "ThemeName" NOT NULL DEFAULT 'dark',
    "autoSync" BOOLEAN NOT NULL DEFAULT true,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "app_settings_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_phone_key" ON "users"("phone");

-- CreateIndex
CREATE INDEX "users_userRole_idx" ON "users"("userRole");

-- CreateIndex
CREATE UNIQUE INDEX "auth_sessions_tokenHash_key" ON "auth_sessions"("tokenHash");

-- CreateIndex
CREATE INDEX "auth_sessions_userId_idx" ON "auth_sessions"("userId");

-- CreateIndex
CREATE INDEX "auth_sessions_expiresAt_idx" ON "auth_sessions"("expiresAt");

-- CreateIndex
CREATE INDEX "otp_codes_phone_createdAt_idx" ON "otp_codes"("phone", "createdAt");

-- CreateIndex
CREATE INDEX "missions_startDate_endDate_idx" ON "missions"("startDate", "endDate");

-- CreateIndex
CREATE INDEX "meetings_date_start_idx" ON "meetings"("date", "start");

-- CreateIndex
CREATE INDEX "meetings_missionId_idx" ON "meetings"("missionId");

-- CreateIndex
CREATE INDEX "meetings_status_idx" ON "meetings"("status");

-- CreateIndex
CREATE INDEX "meeting_owners_userId_idx" ON "meeting_owners"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "meeting_owners_meetingId_userId_key" ON "meeting_owners"("meetingId", "userId");

-- CreateIndex
CREATE INDEX "participants_userId_idx" ON "participants"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "participants_meetingId_userId_key" ON "participants"("meetingId", "userId");

-- CreateIndex
CREATE INDEX "checklist_items_meetingId_idx" ON "checklist_items"("meetingId");

-- CreateIndex
CREATE UNIQUE INDEX "required_participants_meetingId_userId_key" ON "required_participants"("meetingId", "userId");

-- CreateIndex
CREATE UNIQUE INDEX "recurrences_meetingId_key" ON "recurrences"("meetingId");

-- CreateIndex
CREATE INDEX "reminder_dispatches_date_idx" ON "reminder_dispatches"("date");

-- CreateIndex
CREATE UNIQUE INDEX "reminder_dispatches_meetingId_kind_date_key" ON "reminder_dispatches"("meetingId", "kind", "date");

-- CreateIndex
CREATE INDEX "assignments_status_deadlineDate_idx" ON "assignments"("status", "deadlineDate");

-- CreateIndex
CREATE INDEX "assignments_mainDgId_idx" ON "assignments"("mainDgId");

-- CreateIndex
CREATE INDEX "assignments_missionId_idx" ON "assignments"("missionId");

-- CreateIndex
CREATE INDEX "assignments_docType_idx" ON "assignments"("docType");

-- CreateIndex
CREATE INDEX "assignment_cc_userId_idx" ON "assignment_cc"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "assignment_cc_assignmentId_userId_key" ON "assignment_cc"("assignmentId", "userId");

-- CreateIndex
CREATE UNIQUE INDEX "ext_requests_assignmentId_key" ON "ext_requests"("assignmentId");

-- CreateIndex
CREATE INDEX "assignment_events_assignmentId_at_idx" ON "assignment_events"("assignmentId", "at");

-- CreateIndex
CREATE INDEX "notifs_at_idx" ON "notifs"("at");

-- CreateIndex
CREATE INDEX "notif_reads_userId_idx" ON "notif_reads"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "notif_reads_notifId_userId_key" ON "notif_reads"("notifId", "userId");

-- AddForeignKey
ALTER TABLE "auth_sessions" ADD CONSTRAINT "auth_sessions_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "meetings" ADD CONSTRAINT "meetings_missionId_fkey" FOREIGN KEY ("missionId") REFERENCES "missions"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "meeting_owners" ADD CONSTRAINT "meeting_owners_meetingId_fkey" FOREIGN KEY ("meetingId") REFERENCES "meetings"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "meeting_owners" ADD CONSTRAINT "meeting_owners_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "participants" ADD CONSTRAINT "participants_meetingId_fkey" FOREIGN KEY ("meetingId") REFERENCES "meetings"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "participants" ADD CONSTRAINT "participants_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "checklist_items" ADD CONSTRAINT "checklist_items_meetingId_fkey" FOREIGN KEY ("meetingId") REFERENCES "meetings"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "required_participants" ADD CONSTRAINT "required_participants_meetingId_fkey" FOREIGN KEY ("meetingId") REFERENCES "meetings"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "required_participants" ADD CONSTRAINT "required_participants_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "recurrences" ADD CONSTRAINT "recurrences_meetingId_fkey" FOREIGN KEY ("meetingId") REFERENCES "meetings"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reminder_dispatches" ADD CONSTRAINT "reminder_dispatches_meetingId_fkey" FOREIGN KEY ("meetingId") REFERENCES "meetings"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "assignments" ADD CONSTRAINT "assignments_mainDgId_fkey" FOREIGN KEY ("mainDgId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "assignments" ADD CONSTRAINT "assignments_missionId_fkey" FOREIGN KEY ("missionId") REFERENCES "missions"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "assignment_cc" ADD CONSTRAINT "assignment_cc_assignmentId_fkey" FOREIGN KEY ("assignmentId") REFERENCES "assignments"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "assignment_cc" ADD CONSTRAINT "assignment_cc_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ext_requests" ADD CONSTRAINT "ext_requests_assignmentId_fkey" FOREIGN KEY ("assignmentId") REFERENCES "assignments"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "assignment_events" ADD CONSTRAINT "assignment_events_assignmentId_fkey" FOREIGN KEY ("assignmentId") REFERENCES "assignments"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "assignment_events" ADD CONSTRAINT "assignment_events_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notifs" ADD CONSTRAINT "notifs_authorId_fkey" FOREIGN KEY ("authorId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notif_reads" ADD CONSTRAINT "notif_reads_notifId_fkey" FOREIGN KEY ("notifId") REFERENCES "notifs"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notif_reads" ADD CONSTRAINT "notif_reads_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
