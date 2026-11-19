CREATE TYPE "StatisticsGrantKind" AS ENUM ('membership', 'supervision');

CREATE TABLE "statistics_grants" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "userId" TEXT NOT NULL,
  "unitId" TEXT NOT NULL,
  "kind" "StatisticsGrantKind" NOT NULL,
  "canWrite" BOOLEAN NOT NULL DEFAULT false,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "statistics_grants_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "statistics_grants_unitId_fkey" FOREIGN KEY ("unitId") REFERENCES "org_units"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "statistics_grants_userId_unitId_kind_key" ON "statistics_grants"("userId", "unitId", "kind");
CREATE INDEX "statistics_grants_unitId_idx" ON "statistics_grants"("unitId");

CREATE TABLE "statistics_grant_audits" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "actorId" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "unitId" TEXT NOT NULL,
  "kind" "StatisticsGrantKind" NOT NULL,
  "canWrite" BOOLEAN NOT NULL,
  "action" TEXT NOT NULL,
  "reason" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "statistics_grant_audits_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "statistics_grant_audits_unitId_fkey" FOREIGN KEY ("unitId") REFERENCES "org_units"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE INDEX "statistics_grant_audits_userId_unitId_createdAt_idx" ON "statistics_grant_audits"("userId", "unitId", "createdAt");

CREATE TABLE "statistics_topics" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "unitId" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "unitLabel" TEXT NOT NULL,
  "revision" INTEGER NOT NULL DEFAULT 0,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "statistics_topics_unitId_fkey" FOREIGN KEY ("unitId") REFERENCES "org_units"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE INDEX "statistics_topics_unitId_idx" ON "statistics_topics"("unitId");

CREATE TABLE "statistics_reports" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "topicId" TEXT NOT NULL,
  "revision" INTEGER NOT NULL,
  "referenceDate" TIMESTAMP(3) NOT NULL,
  "total" INTEGER NOT NULL,
  "snapshot" JSONB NOT NULL,
  "description" TEXT NOT NULL DEFAULT '',
  "source" TEXT NOT NULL DEFAULT '',
  "authorId" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "statistics_reports_topicId_fkey" FOREIGN KEY ("topicId") REFERENCES "statistics_topics"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "statistics_reports_authorId_fkey" FOREIGN KEY ("authorId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "statistics_reports_topicId_revision_key" ON "statistics_reports"("topicId", "revision");
CREATE INDEX "statistics_reports_topicId_referenceDate_revision_idx" ON "statistics_reports"("topicId", "referenceDate", "revision");
