-- CreateEnum
CREATE TYPE "memo_action_status" AS ENUM ('pending', 'done');

-- AlterTable
ALTER TABLE "memo_docs" ADD COLUMN     "needsAction" BOOLEAN NOT NULL DEFAULT true;

-- AlterTable
ALTER TABLE "memo_recipients" ADD COLUMN     "actedAt" TIMESTAMP(3),
ADD COLUMN     "actionNote" TEXT,
ADD COLUMN     "actionStatus" "memo_action_status" NOT NULL DEFAULT 'pending',
ADD COLUMN     "isInternal" BOOLEAN NOT NULL DEFAULT true;
