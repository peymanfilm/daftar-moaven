-- CreateEnum
CREATE TYPE "note_corr_kind" AS ENUM ('incoming', 'outgoing', 'internal');

-- AlterTable
ALTER TABLE "note_docs" ADD COLUMN     "corrKind" "note_corr_kind",
ADD COLUMN     "needsReply" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "receiver" TEXT,
ADD COLUMN     "replyDate" TIMESTAMP(3),
ADD COLUMN     "replyNote" TEXT,
ADD COLUMN     "sender" TEXT;
