-- طرح و مراحل (فازبندی) ابلاغیه — پیشرفت از نسبت مراحل انجام‌شده
ALTER TABLE "memo_docs" ADD COLUMN "planTitle" TEXT;
ALTER TABLE "memo_docs" ADD COLUMN "steps" JSONB;
