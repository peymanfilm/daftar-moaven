-- موضوع مصوبه (گزینهٔ «موضوع» فرم تکلیف) + ایندکس‌های سرعت داشبورد مدیریتی
--
-- ایندکس‌ها کوئری‌های /api/stats را سریع می‌کنند:
--   • updatedAt            → گزارش «تکالیف راکد» (۱۴ روز بی‌به‌روزرسانی)
--   • followUpDate         → گزارش «پیگیری‌های هفتهٔ جاری»
--   • (importance, status) → گزارش «بحرانی در جریان»
--   • remindersSent        → گزارش «بیشترین تذکر پیامکی»
--   • (action, at)         → «سلامت چرخهٔ اختتام/تمدید» و فید «فعالیت‌های اخیر»

ALTER TABLE "council_docs" ADD COLUMN "subject" TEXT;

CREATE INDEX "Assignment_updatedAt_idx" ON "assignments"("updatedAt");
CREATE INDEX "Assignment_followUpDate_idx" ON "assignments"("followUpDate");
CREATE INDEX "Assignment_importance_status_idx" ON "assignments"("importance", "status");
CREATE INDEX "Assignment_remindersSent_idx" ON "assignments"("remindersSent");
CREATE INDEX "AssignmentEvent_action_at_idx" ON "assignment_events"("action", "at");
