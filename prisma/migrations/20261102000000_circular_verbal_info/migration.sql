-- CreateEnum
CREATE TYPE "memo_ack_status" AS ENUM ('not_acknowledged', 'acknowledged', 'declined');

-- AlterTable
ALTER TABLE "verbal_docs" ADD COLUMN     "completionDate" TIMESTAMP(3),
ADD COLUMN     "executionResult" TEXT,
ADD COLUMN     "issueDate" TIMESTAMP(3),
ADD COLUMN     "issuerLabel" TEXT,
ADD COLUMN     "issuerPersonId" TEXT,
ADD COLUMN     "receiverLabel" TEXT,
ADD COLUMN     "receiverPersonId" TEXT,
ADD COLUMN     "registrantPersonId" TEXT;

-- AlterTable
ALTER TABLE "memo_docs" ADD COLUMN     "completionDate" TIMESTAMP(3),
ADD COLUMN     "description" TEXT,
ADD COLUMN     "publishDate" TIMESTAMP(3),
ADD COLUMN     "result" TEXT,
ADD COLUMN     "source" TEXT;

-- CreateTable
CREATE TABLE "memo_recipients" (
    "id" TEXT NOT NULL,
    "memoId" TEXT NOT NULL,
    "personId" TEXT NOT NULL,
    "name" TEXT,
    "role" TEXT,
    "ackStatus" "memo_ack_status" NOT NULL DEFAULT 'not_acknowledged',
    "acknowledgedAt" TIMESTAMP(3),
    "ackNote" TEXT,

    CONSTRAINT "memo_recipients_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "memo_recipients_memoId_personId_key" ON "memo_recipients"("memoId", "personId");

-- AddForeignKey
ALTER TABLE "memo_recipients" ADD CONSTRAINT "memo_recipients_memoId_fkey" FOREIGN KEY ("memoId") REFERENCES "memo_docs"("id") ON DELETE CASCADE ON UPDATE CASCADE;

