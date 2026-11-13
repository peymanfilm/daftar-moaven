-- چرخهٔ عمر واقعی Doc ↔ Assignment (یافتهٔ ممیزی DB-F1):
--   * ساخت Doc فقط درون ایجاد/ویرایش تکلیف رخ می‌دهد (nested create در همان تراکنش سرویس).
--   * هیچ مسیر API یا صفحه‌ای Doc را مستقل نمی‌سازد یا حذف نمی‌کند.
--   * رفتار قبلی ON DELETE CASCADE از سمت Doc یعنی حذف دستی/اسکریپتی یک ردیف Doc،
--     کل تکلیف مرتبط را بی‌صدا حذف می‌کرد؛ و حذف تکلیف، Doc را یتیم می‌گذاشت.
--
-- این migration فقط رفتار DELETE را به RESTRICT تغییر می‌دهد:
--   * حذف مستقل Doc در حالی که تکلیف به آن ارجاع دارد → خطای روشن، نه حذف بی‌صدا.
--   * پاک‌سازی Doc هنگام حذف تکلیف به کد سرویس (deleteAssignment، همان تراکنش) منتقل شد.
--
-- سازگاری با دادهٔ موجود: هیچ رکوردی حذف یا تغییر نمی‌کند. مقدارهای ارجاع‌دار
-- assignments.noteDocId/verbalDocId/councilDocId/memoDocId قبلاً با همان قید enforce
-- شده‌اند، پس اعتبارسنجی دوباره همهٔ ردیف‌ها را می‌گذراند. رکوردهای یتیم موجود (سمت Doc
-- بدون تکلیف) با این قید تضادی ندارند و دست‌نخورده می‌مانند.
-- UPDATE CASCADE قبلی حفظ می‌شود و نام قیدها همان نام قبلی است تا ORM بدون drift بماند.
--
-- محدودیت زمان انتظار قفل: این migration برای drop/add قیدها قفل ACCESS EXCLUSIVE
-- کوتاه روی جدول assignments (و برای لحظه هم روی جدول‌های doc) می‌گیرد. برای
-- جلوگیری از صف‌شدن طولانی پشت تراکنش‌های بلندِ در حال اجرا، بعد از ۱۰ ثانیه
-- منتظر ماندن، گزاره شکست می‌خورد و کل migration (در یک تراکنش) rollback می‌شود؛
-- در بازهٔ کم‌ترافیک دوباره اجرا کنید. خودِ اعتبارسنجیِ قید جدید طول آن به تعداد
-- ردیف‌های assignments بستگی دارد و از این محدودیت مستقل است.
SET lock_timeout = '10s';

ALTER TABLE "assignments" DROP CONSTRAINT "assignments_noteDocId_fkey";
ALTER TABLE "assignments" ADD CONSTRAINT "assignments_noteDocId_fkey" FOREIGN KEY ("noteDocId") REFERENCES "note_docs"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "assignments" DROP CONSTRAINT "assignments_verbalDocId_fkey";
ALTER TABLE "assignments" ADD CONSTRAINT "assignments_verbalDocId_fkey" FOREIGN KEY ("verbalDocId") REFERENCES "verbal_docs"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "assignments" DROP CONSTRAINT "assignments_councilDocId_fkey";
ALTER TABLE "assignments" ADD CONSTRAINT "assignments_councilDocId_fkey" FOREIGN KEY ("councilDocId") REFERENCES "council_docs"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "assignments" DROP CONSTRAINT "assignments_memoDocId_fkey";
ALTER TABLE "assignments" ADD CONSTRAINT "assignments_memoDocId_fkey" FOREIGN KEY ("memoDocId") REFERENCES "memo_docs"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
