-- انتشار نسخهٔ اپ موبایل + اجبار به‌روزرسانی از داخل خود اپ
CREATE TABLE "app_releases" (
    "id" TEXT NOT NULL,
    "version" TEXT NOT NULL,
    "minVersion" TEXT NOT NULL,
    "apkUrl" TEXT NOT NULL,
    "notes" TEXT NOT NULL DEFAULT '',
    "force" BOOLEAN NOT NULL DEFAULT true,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "publishedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "publishedById" TEXT,
    "publishedByName" TEXT,

    CONSTRAINT "app_releases_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "app_releases_active_publishedAt_idx" ON "app_releases"("active", "publishedAt");
