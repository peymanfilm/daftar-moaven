-- نام طرح مرتبط با مصوبه — فازبندی طرح‌ها؛ طرح‌های خارج از پروژه هم همین‌جا دیده می‌شوند
ALTER TABLE "council_docs" ADD COLUMN "planTitle" TEXT;
CREATE INDEX "council_docs_planTitle_idx" ON "council_docs"("planTitle");
