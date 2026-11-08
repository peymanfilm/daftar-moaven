-- AlterTable
ALTER TABLE "council_docs" ADD COLUMN     "adoptedDate" TIMESTAMP(3),
ADD COLUMN     "authority" TEXT,
ADD COLUMN     "finalResult" TEXT,
ADD COLUMN     "meetingId" TEXT,
ADD COLUMN     "obstacles" TEXT,
ADD COLUMN     "steps" JSONB,
ADD COLUMN     "text" TEXT;

-- CreateIndex
CREATE INDEX "council_docs_meetingId_idx" ON "council_docs"("meetingId");

-- AddForeignKey
ALTER TABLE "council_docs" ADD CONSTRAINT "council_docs_meetingId_fkey" FOREIGN KEY ("meetingId") REFERENCES "meetings"("id") ON DELETE SET NULL ON UPDATE CASCADE;
