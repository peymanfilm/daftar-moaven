-- مجریان چندگانهٔ تکلیف — جدول رابطه‌ای همانند assignment_cc تا:
--   • چند اداره کل (و دفتر) بتوانند هم‌زمان مجری یک تکلیف باشند
--   • نام و سمت زمان ثبت از رابطهٔ user حفظ شود (حتی پس از حذف نرم کاربر)
-- ستون mainDgId در assignments دست‌نخورده می‌ماند و «مجری نخست» را نشان می‌دهد.

CREATE TABLE "assignment_executors" (
    "id" TEXT NOT NULL,
    "assignmentId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "order" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "assignment_executors_pkey" PRIMARY KEY ("id")
);

-- Create unique constraint to prevent duplicate executor rows per assignment
CREATE UNIQUE INDEX "assignment_executors_assignmentId_userId_key" ON "assignment_executors"("assignmentId", "userId");

-- Create index for fast lookup of assignments by executor (کارتابل مجری)
CREATE INDEX "assignment_executors_userId_idx" ON "assignment_executors"("userId");

-- Add foreign keys (cascade like assignment_cc)
ALTER TABLE "assignment_executors" ADD CONSTRAINT "assignment_executors_assignmentId_fkey" FOREIGN KEY ("assignmentId") REFERENCES "assignments"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "assignment_executors" ADD CONSTRAINT "assignment_executors_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- بازپروری: تکالیف موجود با مجریِ تک‌نفرهٔ قدیمی (mainDgId) به‌عنوان مجری نخست ثبت می‌شوند
-- تا هیچ کارتابل و پاسخگویی از دست نرود
INSERT INTO "assignment_executors" ("id", "assignmentId", "userId", "order")
SELECT md5(random()::text || a.id || 'executor'), a.id, a."mainDgId", 0
FROM "assignments" a;
