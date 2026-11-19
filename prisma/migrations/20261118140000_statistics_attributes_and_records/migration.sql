-- ویژگی‌ها و رکوردهای ریز آمار (تجمیع خودکار پایین به بالا)
--
-- این migration فقط افزایشی است: سه جدول جدید می‌سازد و هیچ جدول یا ستون
-- موجودی را تغییر نمی‌دهد و هیچ داده‌ای را حذف نمی‌کند.
--
-- چرا ویژگی و مقدار مجاز: تا کاربر «افغانستان» را تایپ نکند و «افغانستان »
-- با فاصلهٔ اضافه دو گروه جدا نسازد. تجمیع دقیق فقط با مقادیر از پیش
-- تعریف‌شده ممکن است.
--
-- سلسله‌مراتب (parentId) امکان می‌دهد کشورها زیر «خارج از ایران» قرار
-- بگیرند و مقدار والد خودکار از جمع فرزندان ساخته شود، نه دستی.

CREATE TABLE "statistics_attributes" (
    "id" TEXT NOT NULL,
    "topicId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "position" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "statistics_attributes_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "statistics_attribute_values" (
    "id" TEXT NOT NULL,
    "attributeId" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "parentId" TEXT,
    "position" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "statistics_attribute_values_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "statistics_records" (
    "id" TEXT NOT NULL,
    "reportId" TEXT NOT NULL,
    "position" INTEGER NOT NULL DEFAULT 0,
    "label" TEXT NOT NULL DEFAULT '',
    "values" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "statistics_records_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "statistics_attributes_topicId_idx" ON "statistics_attributes"("topicId");

CREATE INDEX "statistics_attribute_values_attributeId_parentId_idx" ON "statistics_attribute_values"("attributeId", "parentId");

CREATE INDEX "statistics_records_reportId_idx" ON "statistics_records"("reportId");

ALTER TABLE "statistics_attributes" ADD CONSTRAINT "statistics_attributes_topicId_fkey" FOREIGN KEY ("topicId") REFERENCES "statistics_topics"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "statistics_attribute_values" ADD CONSTRAINT "statistics_attribute_values_attributeId_fkey" FOREIGN KEY ("attributeId") REFERENCES "statistics_attributes"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "statistics_attribute_values" ADD CONSTRAINT "statistics_attribute_values_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "statistics_attribute_values"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "statistics_records" ADD CONSTRAINT "statistics_records_reportId_fkey" FOREIGN KEY ("reportId") REFERENCES "statistics_reports"("id") ON DELETE CASCADE ON UPDATE CASCADE;
