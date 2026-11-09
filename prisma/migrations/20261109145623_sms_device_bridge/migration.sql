-- AlterEnum
ALTER TYPE "SmsReminderStatus" ADD VALUE 'dispatched';

-- AlterTable
ALTER TABLE "app_settings" ADD COLUMN     "smsDeviceLastSeen" TIMESTAMP(3),
ADD COLUMN     "smsDeviceToken" TEXT;

-- AlterTable
ALTER TABLE "sms_messages" ADD COLUMN     "reminderId" TEXT;

-- AddForeignKey
ALTER TABLE "sms_messages" ADD CONSTRAINT "sms_messages_reminderId_fkey" FOREIGN KEY ("reminderId") REFERENCES "sms_reminders"("id") ON DELETE SET NULL ON UPDATE CASCADE;
