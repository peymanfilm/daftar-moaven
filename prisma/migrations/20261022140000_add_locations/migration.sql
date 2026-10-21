-- افزودن فهرست مرجع «مکان‌های برگزاری جلسه» + پیوند اختیاری جلسه به مکان
--
-- نرمال‌سازی: نام مکان قبلاً متن آزاد و تکراری بود؛ اکنون یک جدول مرجع دارد
-- (کلید طبیعی = نام یکتا). جلسات نام نمایشی را به‌عنوان «عکس لحظه‌ای» نگه
-- می‌دارند تا سابقهٔ تاریخی دست‌نخورده بماند و در صورت لزوم به رکورد مرجع پیوند بخورند.

-- CreateEnum
CREATE TYPE "LocationKind" AS ENUM ('room', 'hall', 'external', 'online', 'other');

-- CreateTable
CREATE TABLE "locations" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "kind" "LocationKind" NOT NULL DEFAULT 'room',
    "capacity" INTEGER,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "sort" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "locations_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "locations_name_key" ON "locations"("name");

-- CreateIndex
CREATE INDEX "locations_isActive_idx" ON "locations"("isActive");

-- AlterTable
ALTER TABLE "meetings" ADD COLUMN "locationId" TEXT;

-- CreateIndex
CREATE INDEX "meetings_locationId_idx" ON "meetings"("locationId");

-- AddForeignKey
ALTER TABLE "meetings" ADD CONSTRAINT "meetings_locationId_fkey" FOREIGN KEY ("locationId") REFERENCES "locations"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- انتقال داده: مکان‌های موجودِ جلسات به فهرست مرجع منتقل و پیوند داده می‌شوند
INSERT INTO "locations" ("id", "name", "kind", "isActive", "sort", "createdAt", "updatedAt")
SELECT
    'loc_' || md5(m."location"),
    m."location",
    CASE
        WHEN m."location" LIKE '%آنلاین%' OR m."location" LIKE '%برخط%' THEN 'online'::"LocationKind"
        WHEN m."location" LIKE '%سالن%' THEN 'hall'::"LocationKind"
        WHEN m."location" LIKE '%فرمانداری%' OR m."location" LIKE '%شهرک%' OR m."location" LIKE '%استان%' THEN 'external'::"LocationKind"
        WHEN m."location" LIKE '%اتاق%' OR m."location" LIKE '%دفتر%' THEN 'room'::"LocationKind"
        ELSE 'other'::"LocationKind"
    END,
    true,
    0,
    CURRENT_TIMESTAMP,
    CURRENT_TIMESTAMP
FROM (SELECT DISTINCT "location" FROM "meetings" WHERE "location" <> '') AS m
ON CONFLICT ("name") DO NOTHING;

UPDATE "meetings" SET "locationId" = 'loc_' || md5("location")
WHERE "location" <> ''
  AND EXISTS (SELECT 1 FROM "locations" l WHERE l."id" = 'loc_' || md5("meetings"."location"));
