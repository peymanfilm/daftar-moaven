-- CreateTable
CREATE TABLE "users" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "roleTitle" TEXT NOT NULL,
    "userRole" TEXT NOT NULL,
    "username" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "passwordHash" TEXT,
    "color" TEXT NOT NULL,
    "photo" TEXT,
    "outOfOffice" BOOLEAN NOT NULL DEFAULT false,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "auth_sessions" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "userAgent" TEXT,
    "ip" TEXT,
    "expiresAt" DATETIME NOT NULL,
    "revokedAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "auth_sessions_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "otp_codes" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "phone" TEXT NOT NULL,
    "codeHash" TEXT NOT NULL,
    "purpose" TEXT NOT NULL DEFAULT 'login',
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "maxAttempts" INTEGER NOT NULL DEFAULT 5,
    "expiresAt" DATETIME NOT NULL,
    "consumedAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE "locations" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "kind" TEXT NOT NULL DEFAULT 'room',
    "capacity" INTEGER,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "sort" INTEGER NOT NULL DEFAULT 0,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "missions" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "title" TEXT NOT NULL,
    "destination" TEXT NOT NULL,
    "startDate" DATETIME NOT NULL,
    "endDate" DATETIME NOT NULL,
    "note" TEXT NOT NULL DEFAULT '',
    "isClosed" BOOLEAN NOT NULL DEFAULT false,
    "closedAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    "contactFrom" INTEGER,
    "contactTo" INTEGER
);

-- CreateTable
CREATE TABLE "mission_companions" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "missionId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "mission_companions_missionId_fkey" FOREIGN KEY ("missionId") REFERENCES "missions" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "mission_companions_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "trip_stops" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "missionId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "location" TEXT,
    "date" DATETIME NOT NULL,
    "startMin" INTEGER NOT NULL,
    "endMin" INTEGER,
    "note" TEXT,
    "sort" INTEGER NOT NULL DEFAULT 0,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "trip_stops_missionId_fkey" FOREIGN KEY ("missionId") REFERENCES "missions" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "meetings" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "title" TEXT NOT NULL,
    "date" DATETIME NOT NULL,
    "start" INTEGER NOT NULL,
    "end" INTEGER NOT NULL,
    "type" TEXT NOT NULL,
    "location" TEXT NOT NULL,
    "locationId" TEXT,
    "bufferBefore" INTEGER NOT NULL DEFAULT 0,
    "bufferAfter" INTEGER NOT NULL DEFAULT 0,
    "note" TEXT NOT NULL DEFAULT '',
    "status" TEXT NOT NULL DEFAULT 'scheduled',
    "cancelledAt" DATETIME,
    "cancelReason" TEXT,
    "term" TEXT,
    "courseName" TEXT,
    "className" TEXT,
    "sessionNumber" INTEGER,
    "missionId" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "meetings_locationId_fkey" FOREIGN KEY ("locationId") REFERENCES "locations" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "meetings_missionId_fkey" FOREIGN KEY ("missionId") REFERENCES "missions" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "meeting_owners" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "meetingId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    CONSTRAINT "meeting_owners_meetingId_fkey" FOREIGN KEY ("meetingId") REFERENCES "meetings" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "meeting_owners_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "participants" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "meetingId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "respondedAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "participants_meetingId_fkey" FOREIGN KEY ("meetingId") REFERENCES "meetings" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "participants_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "checklist_items" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "meetingId" TEXT NOT NULL,
    "text" TEXT NOT NULL,
    "isDone" BOOLEAN NOT NULL DEFAULT false,
    "sort" INTEGER NOT NULL DEFAULT 0,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "checklist_items_meetingId_fkey" FOREIGN KEY ("meetingId") REFERENCES "meetings" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "required_participants" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "meetingId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    CONSTRAINT "required_participants_meetingId_fkey" FOREIGN KEY ("meetingId") REFERENCES "meetings" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "required_participants_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "recurrences" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "meetingId" TEXT NOT NULL,
    "pattern" TEXT NOT NULL,
    "daysOfWeek" JSONB NOT NULL,
    "dayOfMonth" INTEGER,
    "endDate" DATETIME,
    "occurrences" INTEGER,
    CONSTRAINT "recurrences_meetingId_fkey" FOREIGN KEY ("meetingId") REFERENCES "meetings" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "reminder_dispatches" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "meetingId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "date" DATETIME NOT NULL,
    "sentAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "reminder_dispatches_meetingId_fkey" FOREIGN KEY ("meetingId") REFERENCES "meetings" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "assignments" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "docType" TEXT NOT NULL,
    "letterNo" TEXT NOT NULL,
    "regDate" DATETIME NOT NULL,
    "title" TEXT NOT NULL,
    "mainDgId" TEXT NOT NULL,
    "importance" TEXT NOT NULL DEFAULT 'normal',
    "deadlineDate" DATETIME NOT NULL,
    "deadlineMin" INTEGER NOT NULL,
    "expectedAction" TEXT NOT NULL,
    "progress" INTEGER NOT NULL DEFAULT 0,
    "lastAction" TEXT NOT NULL DEFAULT '',
    "status" TEXT NOT NULL DEFAULT 'active',
    "remindersSent" INTEGER NOT NULL DEFAULT 0,
    "closedDate" DATETIME,
    "finalApprover" TEXT,
    "delayDays" INTEGER,
    "defectNote" TEXT,
    "extRejectedReason" TEXT,
    "followUpDate" DATETIME,
    "followUpLabel" TEXT,
    "noteDocId" TEXT,
    "verbalDocId" TEXT,
    "councilDocId" TEXT,
    "memoDocId" TEXT,
    "missionId" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "assignments_mainDgId_fkey" FOREIGN KEY ("mainDgId") REFERENCES "users" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "assignments_noteDocId_fkey" FOREIGN KEY ("noteDocId") REFERENCES "note_docs" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "assignments_verbalDocId_fkey" FOREIGN KEY ("verbalDocId") REFERENCES "verbal_docs" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "assignments_councilDocId_fkey" FOREIGN KEY ("councilDocId") REFERENCES "council_docs" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "assignments_memoDocId_fkey" FOREIGN KEY ("memoDocId") REFERENCES "memo_docs" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "assignments_missionId_fkey" FOREIGN KEY ("missionId") REFERENCES "missions" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "note_docs" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "context" TEXT
);

-- CreateTable
CREATE TABLE "verbal_docs" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "context" TEXT,
    "orderMin" INTEGER
);

-- CreateTable
CREATE TABLE "council_docs" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "context" TEXT
);

-- CreateTable
CREATE TABLE "memo_docs" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "context" TEXT
);

-- CreateTable
CREATE TABLE "assignment_cc" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "assignmentId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    CONSTRAINT "assignment_cc_assignmentId_fkey" FOREIGN KEY ("assignmentId") REFERENCES "assignments" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "assignment_cc_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "ext_requests" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "assignmentId" TEXT NOT NULL,
    "newDate" DATETIME NOT NULL,
    "newMin" INTEGER NOT NULL,
    "reason" TEXT NOT NULL,
    "requestedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ext_requests_assignmentId_fkey" FOREIGN KEY ("assignmentId") REFERENCES "assignments" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "assignment_events" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "assignmentId" TEXT NOT NULL,
    "actorId" TEXT,
    "action" TEXT NOT NULL,
    "detail" TEXT NOT NULL DEFAULT '',
    "at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "assignment_events_assignmentId_fkey" FOREIGN KEY ("assignmentId") REFERENCES "assignments" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "assignment_events_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "users" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "notifs" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "kind" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "authorId" TEXT,
    "at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "notifs_authorId_fkey" FOREIGN KEY ("authorId") REFERENCES "users" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "notif_reads" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "notifId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "readAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "notif_reads_notifId_fkey" FOREIGN KEY ("notifId") REFERENCES "notifs" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "notif_reads_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "app_settings" (
    "id" TEXT NOT NULL PRIMARY KEY DEFAULT 'global',
    "workDays" JSONB NOT NULL,
    "workStart" INTEGER NOT NULL DEFAULT 480,
    "workEnd" INTEGER NOT NULL DEFAULT 900,
    "specialAlert" BOOLEAN NOT NULL DEFAULT true,
    "theme" TEXT NOT NULL DEFAULT 'dark',
    "autoSync" BOOLEAN NOT NULL DEFAULT true,
    "sysReminders" BOOLEAN NOT NULL DEFAULT true,
    "reminderLead" INTEGER NOT NULL DEFAULT 10,
    "morningDigest" BOOLEAN NOT NULL DEFAULT true,
    "digestMin" INTEGER NOT NULL DEFAULT 480,
    "updatedAt" DATETIME NOT NULL
);

-- CreateIndex
CREATE UNIQUE INDEX "users_username_key" ON "users"("username");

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
CREATE UNIQUE INDEX "locations_name_key" ON "locations"("name");

-- CreateIndex
CREATE INDEX "locations_isActive_idx" ON "locations"("isActive");

-- CreateIndex
CREATE INDEX "missions_startDate_endDate_idx" ON "missions"("startDate", "endDate");

-- CreateIndex
CREATE INDEX "mission_companions_missionId_idx" ON "mission_companions"("missionId");

-- CreateIndex
CREATE UNIQUE INDEX "mission_companions_missionId_userId_key" ON "mission_companions"("missionId", "userId");

-- CreateIndex
CREATE INDEX "trip_stops_missionId_date_startMin_idx" ON "trip_stops"("missionId", "date", "startMin");

-- CreateIndex
CREATE INDEX "meetings_date_start_idx" ON "meetings"("date", "start");

-- CreateIndex
CREATE INDEX "meetings_missionId_idx" ON "meetings"("missionId");

-- CreateIndex
CREATE INDEX "meetings_status_idx" ON "meetings"("status");

-- CreateIndex
CREATE INDEX "meetings_locationId_idx" ON "meetings"("locationId");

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
CREATE UNIQUE INDEX "assignments_noteDocId_key" ON "assignments"("noteDocId");

-- CreateIndex
CREATE UNIQUE INDEX "assignments_verbalDocId_key" ON "assignments"("verbalDocId");

-- CreateIndex
CREATE UNIQUE INDEX "assignments_councilDocId_key" ON "assignments"("councilDocId");

-- CreateIndex
CREATE UNIQUE INDEX "assignments_memoDocId_key" ON "assignments"("memoDocId");

-- CreateIndex
CREATE INDEX "assignments_status_deadlineDate_idx" ON "assignments"("status", "deadlineDate");

-- CreateIndex
CREATE INDEX "assignments_mainDgId_idx" ON "assignments"("mainDgId");

-- CreateIndex
CREATE INDEX "assignments_missionId_idx" ON "assignments"("missionId");

-- CreateIndex
CREATE INDEX "assignments_docType_idx" ON "assignments"("docType");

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
