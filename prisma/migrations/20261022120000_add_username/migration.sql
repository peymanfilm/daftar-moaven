-- افزودن «نام کاربری» به‌عنوان شناسهٔ ورود (به‌جای شماره همراه)
--
-- روش سه‌مرحله‌ای تا دادهٔ موجود از بین نرود:
--   ۱) ستون به‌صورت NULL اضافه می‌شود
--   ۲) ردیف‌های موجود از شمارهٔ همراه مقدار می‌گیرند (مقداری یکتا و از قبل موجود)
--   ۳) قید NOT NULL و UNIQUE اعمال می‌شود

-- AlterTable
ALTER TABLE "users" ADD COLUMN "username" TEXT;

-- پرکردن ردیف‌های موجود: از شمارهٔ همراه به‌عنوان نام کاربری موقت استفاده می‌شود
UPDATE "users" SET "username" = "phone" WHERE "username" IS NULL;

-- AlterTable
ALTER TABLE "users" ALTER COLUMN "username" SET NOT NULL;

-- CreateIndex
CREATE UNIQUE INDEX "users_username_key" ON "users"("username");
