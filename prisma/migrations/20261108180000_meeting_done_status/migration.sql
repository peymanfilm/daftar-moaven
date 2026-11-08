-- وضعیت جدید «done» برای چرخهٔ عمر رویداد — انجام شد (برگزار و تمام شده)
ALTER TYPE "MeetingStatus" ADD VALUE IF NOT EXISTS 'done';
