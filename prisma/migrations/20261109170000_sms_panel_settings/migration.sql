-- پنل پیامک سازمانی — مقداردهی اولیه از صفحهٔ تنظیمات (به‌جای متغیر محیطی اجباری)
-- اگر این فیلدها خالی باشند، سرور به متغیرهای محیطی SMS_PROVIDER_URL/SMS_API_KEY/SMS_SENDER برمی‌گردد.

-- AlterTable
ALTER TABLE "app_settings" ADD COLUMN     "smsPanelApiKey" TEXT,
ADD COLUMN     "smsPanelSender" TEXT,
ADD COLUMN     "smsPanelUrl" TEXT;
