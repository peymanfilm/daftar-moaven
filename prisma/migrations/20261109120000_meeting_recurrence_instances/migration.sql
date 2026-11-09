-- بسط رویدادهای تکراری: پیوند هر نمونهٔ تولیدشده به رویداد ریشهٔ سری
-- (نمونه‌ها رویدادهای مستقل‌اند با چرخهٔ عمر خودشان؛ فقط برای ردگیری به ریشه لینک می‌شوند)

-- AlterTable
ALTER TABLE "meetings" ADD COLUMN "recurrenceOfId" TEXT;

-- CreateIndex
CREATE INDEX "meetings_recurrenceOfId_idx" ON "meetings"("recurrenceOfId");

-- AddForeignKey
ALTER TABLE "meetings" ADD CONSTRAINT "meetings_recurrenceOfId_fkey" FOREIGN KEY ("recurrenceOfId") REFERENCES "meetings"("id") ON DELETE CASCADE ON UPDATE CASCADE;
