CREATE TABLE "statistics_report_invalidations" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "reportId" TEXT NOT NULL,
  "actorId" TEXT NOT NULL,
  "reason" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "statistics_report_invalidations_reportId_fkey" FOREIGN KEY ("reportId") REFERENCES "statistics_reports"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "statistics_report_invalidations_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "statistics_report_invalidations_reportId_key" ON "statistics_report_invalidations"("reportId");
