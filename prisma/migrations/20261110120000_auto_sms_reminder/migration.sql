-- یادآور پیامکی خودکار پیش از رویداد — تنظیمات سراسری (افزایشی، بدون تخریب)
ALTER TABLE "app_settings" ADD COLUMN "autoSmsReminder" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "app_settings" ADD COLUMN "autoSmsReminderLead" INTEGER NOT NULL DEFAULT 60;
