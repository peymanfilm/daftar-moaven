-- ============================================================================
-- چک‌لیست بررسی غیرمخرب پس از استقرار (نسخهٔ ۲ — بستهٔ بهینه‌سازی واکشی، فقط کد)
-- ============================================================================
-- هیچ migration دیتابیس در این بسته نیست؛ این اسکریپت فقط «دست‌نخوردگی داده» را
-- پس از استقرار کد بررسی می‌کند. هیچ نوشتن، حذف، تغییر نقش یا DDL ندارد.
-- اجرای مجموعه‌های نوشتنی (fix-acceptance / access-acceptance / synthetic-data /
-- bench run) روی production ممنوع است — آن‌ها فقط برای محیط مستقل ساخته شده‌اند.
--
-- اجرا (تراکنش READ ONLY):
--   psql "$DATABASE_URL" -f scripts/production_postdeploy_readonly.sql
-- ============================================================================

BEGIN;
SET TRANSACTION READ ONLY;
SET statement_timeout = '5s';
SET lock_timeout = '2s';

-- ۱) شمارش جداول کلیدی — باید با snapshot پیش از استقرار برابر باشد
--    (اعداد قبل را از خروجی بخش ۳ اسکریپت production_readonly_audit.sql بردارید)
SELECT 'assignments' AS tbl, count(*) FROM assignments
UNION ALL SELECT 'note_docs', count(*) FROM note_docs
UNION ALL SELECT 'verbal_docs', count(*) FROM verbal_docs
UNION ALL SELECT 'council_docs', count(*) FROM council_docs
UNION ALL SELECT 'memo_docs', count(*) FROM memo_docs
UNION ALL SELECT 'users', count(*) FROM users
UNION ALL SELECT 'notif_reads', count(*) FROM notif_reads
UNION ALL SELECT 'meetings', count(*) FROM meetings
UNION ALL SELECT 'missions', count(*) FROM missions
UNION ALL SELECT 'assignment_executors', count(*) FROM assignment_executors;

-- ۲) شمارش سندهای یتیم (بدون تکلیف) — باید با پیش از استقرار برابر باشد
SELECT count(*) AS orphan_note_docs
FROM note_docs d
WHERE NOT EXISTS (SELECT 1 FROM assignments a WHERE a."noteDocId" = d.id);

-- ۳) invariant معاون: حداقل یک «رئیس» فعال و حذف‌نشده (انتظار: ≥ 1)
SELECT count(*) AS active_bosses
FROM users
WHERE "userRole" = 'boss' AND "isActive" AND "deletedAt" IS NULL;

-- ۴) ایندکس‌های کلیدی موجود دست‌نخورده‌اند؟ (هیچ ایندکس جدیدی در این بسته نیست)
SELECT indexname
FROM pg_indexes
WHERE tablename = 'assignments'
  AND indexname IN ('assignments_status_deadlineDate_idx','assignments_mainDgId_idx','assignments_missionId_idx','assignments_docType_idx','assignments_createdById_idx')
ORDER BY indexname;

-- ۵) وضعیت migrationهای ثبت‌شده — هیچ رکورد ناقص نباید وجود داشته باشد
SELECT count(*) AS failed_migrations FROM _prisma_migrations WHERE finished_at IS NULL;

ROLLBACK; -- پایان تراکنش فقط‌خواندنی
-- ============================================================================
-- تفسیر: هر بخش که خروجی موردانتظار را نداد → «بررسی‌نشده/ناسازگار» ثبت شود؛
-- هیچ اصلاح دستی روی داده انجام نشود و در صورت شک، بیلد قبلی کد برگردد.
-- ============================================================================
