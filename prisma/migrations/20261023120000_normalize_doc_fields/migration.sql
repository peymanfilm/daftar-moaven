-- CreateTable
CREATE TABLE "note_docs" (
    "id" TEXT NOT NULL,
    "context" TEXT,

    CONSTRAINT "note_docs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "verbal_docs" (
    "id" TEXT NOT NULL,
    "context" TEXT,
    "orderMin" INTEGER,

    CONSTRAINT "verbal_docs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "council_docs" (
    "id" TEXT NOT NULL,
    "context" TEXT,

    CONSTRAINT "council_docs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "memo_docs" (
    "id" TEXT NOT NULL,
    "context" TEXT,

    CONSTRAINT "memo_docs_pkey" PRIMARY KEY ("id")
);

-- AlterTable
ALTER TABLE "assignments" ADD COLUMN "noteDocId" TEXT;
ALTER TABLE "assignments" ADD COLUMN "verbalDocId" TEXT;
ALTER TABLE "assignments" ADD COLUMN "councilDocId" TEXT;
ALTER TABLE "assignments" ADD COLUMN "memoDocId" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "assignments_noteDocId_key" ON "assignments"("noteDocId");
CREATE UNIQUE INDEX "assignments_verbalDocId_key" ON "assignments"("verbalDocId");
CREATE UNIQUE INDEX "assignments_councilDocId_key" ON "assignments"("councilDocId");
CREATE UNIQUE INDEX "assignments_memoDocId_key" ON "assignments"("memoDocId");

-- AddForeignKey
ALTER TABLE "assignments" ADD CONSTRAINT "assignments_noteDocId_fkey" FOREIGN KEY ("noteDocId") REFERENCES "note_docs"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "assignments" ADD CONSTRAINT "assignments_verbalDocId_fkey" FOREIGN KEY ("verbalDocId") REFERENCES "verbal_docs"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "assignments" ADD CONSTRAINT "assignments_councilDocId_fkey" FOREIGN KEY ("councilDocId") REFERENCES "council_docs"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "assignments" ADD CONSTRAINT "assignments_memoDocId_fkey" FOREIGN KEY ("memoDocId") REFERENCES "memo_docs"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Backfill: کپی داده‌های موجود از ستون‌های قدیمی به جدول‌های اختصاصی (پیش از حذف ستون‌ها)
INSERT INTO "note_docs" ("id", "context")
SELECT "id", "docContext" FROM "assignments" WHERE "docType" = 'note' AND "docContext" IS NOT NULL;
UPDATE "assignments" SET "noteDocId" = "id" WHERE "docType" = 'note' AND "docContext" IS NOT NULL;

INSERT INTO "verbal_docs" ("id", "context", "orderMin")
SELECT "id", "docContext", "orderMin" FROM "assignments" WHERE "docType" = 'verbal' AND ("docContext" IS NOT NULL OR "orderMin" IS NOT NULL);
UPDATE "assignments" SET "verbalDocId" = "id" WHERE "docType" = 'verbal' AND ("docContext" IS NOT NULL OR "orderMin" IS NOT NULL);

INSERT INTO "council_docs" ("id", "context")
SELECT "id", "docContext" FROM "assignments" WHERE "docType" = 'council' AND "docContext" IS NOT NULL;
UPDATE "assignments" SET "councilDocId" = "id" WHERE "docType" = 'council' AND "docContext" IS NOT NULL;

INSERT INTO "memo_docs" ("id", "context")
SELECT "id", "docContext" FROM "assignments" WHERE "docType" = 'memo' AND "docContext" IS NOT NULL;
UPDATE "assignments" SET "memoDocId" = "id" WHERE "docType" = 'memo' AND "docContext" IS NOT NULL;

-- DropColumn
ALTER TABLE "assignments" DROP COLUMN "docContext";
ALTER TABLE "assignments" DROP COLUMN "orderMin";
