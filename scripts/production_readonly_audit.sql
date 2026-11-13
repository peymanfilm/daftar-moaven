-- ============================================================================
-- ممیزی فقط‌خواندنی production — «دفتر معاون» (کارساز)
-- نسخهٔ آماده برای اجرا پس از تأمین دسترسی read-only منطبق
--
-- روش اجرا (مالک/اپراتور، از مسیر امن — نه از چت):
--   psql "<رشتهٔ اتصال فقط از کانال امن>" -f production_readonly_audit.sql -o audit_out.txt
--   «رشتهٔ اتصال را در چت، لاگ یا هر فایل تحویلی قرار ندهید.»
--
-- قواعد این اسکریپت:
--   * فقط SELECT و خوانش کاتالوگ؛ هیچ نوشتن/CREATE/ALTER/GRANT/dump ندارد.
--   * تراکنش READ ONLY + statement_timeout/lock_timeout محدود (بند ۴ دستور مالک).
--   * خروجی فقط آمار تجومیعی است؛ هیچ نام، شماره، متن، هش یا رازی برنمی‌گردد.
--   * اگر پرس‌وجویی خطای timeout داد: همان مورد را «بررسی‌نشده» ثبت کنید و
--     timeout را افزایش ندهید (طبق دستور مالک).
--   * مقایسهٔ نهایی خروجی با گزارش DATABASE_AUDIT.md (بخش‌های ۲، ۴، ۸) آفلاین
--     توسط ایجنت انجام می‌شود.
-- ============================================================================

-- ۰) محدودسازی سطح نشست (تنظیم سرور تغییر نمی‌کند؛ فقط این نشست)
SET statement_timeout = '5s';
SET lock_timeout = '2s';
SET idle_in_transaction_session_timeout = '30s';
SET client_min_messages = warning;

BEGIN TRANSACTION READ ONLY;

-- ---------------------------------------------------------------------------
-- ۱) هویت محیط و موتور (بدون نمایش اطلاعات اتصال)
-- هدف: تأیید اینکه اتصال به دیتابیس صحیح است (مقایسه با انتظار: PostgreSQL با
-- همان نسخهٔ خانوادهٔ ۱۸، نام DB مشخص، نقش اتصال = نقش فقط‌خواندنی ممیزی)
SELECT version() AS engine,
       current_database() AS database_name,
       current_user AS connected_as,
       pg_is_in_recovery() AS in_recovery,
       current_setting('transaction_read_only') AS session_read_only;

-- ---------------------------------------------------------------------------
-- ۲) وضعیت migrationها (مقایسه با ۲۲ migration مخزن)
-- انتظار: applied_migrations = 22 و problematic = 0
SELECT count(*) AS applied_migrations,
       count(*) FILTER (WHERE failed OR finished_at IS NULL) AS problematic,
       max(started_at) AS last_migration_started_at
FROM _prisma_migrations;

SELECT migration_name, finished_at, applied_steps_count
FROM _prisma_migrations
ORDER BY started_at DESC
LIMIT 5;

-- ---------------------------------------------------------------------------
-- ۳) آمار کاتالوگ ساختار (مقایسه با local: ۳۸ جدول، صفر CHECK، ۴۹ FK)
SELECT
  (SELECT count(*) FROM information_schema.tables
    WHERE table_schema='public' AND table_type='BASE TABLE')  AS base_tables,
  (SELECT count(*) FROM information_schema.table_constraints
    WHERE constraint_schema='public' AND constraint_type='CHECK') AS check_constraints,
  (SELECT count(*) FROM information_schema.table_constraints
    WHERE constraint_schema='public' AND constraint_type='FOREIGN KEY') AS fk_constraints,
  (SELECT count(*) FROM information_schema.table_constraints
    WHERE constraint_schema='public' AND constraint_type='UNIQUE') AS unique_constraints,
  (SELECT count(*) FROM pg_indexes WHERE schemaname='public') AS index_count,
  (SELECT count(*) FROM pg_type t
    WHERE t.typnamespace='public'::regnamespace AND t.typtype='e') AS enum_types;

-- ---------------------------------------------------------------------------
-- ۴) برآورد حجم جدول‌ها (فقط کاتالوگ — بدون اسکن)
-- هدف: تصمیم دربارهٔ اینکه کدام شمارش‌های گام ۵ امن‌اند
SELECT relname AS table_name,
       n_live_tup AS estimated_rows,
       pg_size_pretty(pg_total_relation_size(c.oid)) AS total_size
FROM pg_stat_user_tables s
JOIN pg_class c ON c.oid = s.relid
WHERE s.schemaname = 'public'
ORDER BY n_live_tup DESC
LIMIT 40;

-- ---------------------------------------------------------------------------
-- ۵) شمارش دقیق جدول‌های کلیدی — فقط اگر برآورد گام ۴ برای همان جدول
--    کمتر از ۱۰۰٬۰۰۰ ردیف بود؛ در غیر این صورت آن سطر را «بررسی‌نشده» ثبت کنید
SELECT 'users' AS table_name, count(*) AS exact_rows FROM users
UNION ALL SELECT 'assignments', count(*) FROM assignments
UNION ALL SELECT 'meetings', count(*) FROM meetings
UNION ALL SELECT 'note_docs', count(*) FROM note_docs
UNION ALL SELECT 'verbal_docs', count(*) FROM verbal_docs
UNION ALL SELECT 'council_docs', count(*) FROM council_docs
UNION ALL SELECT 'memo_docs', count(*) FROM memo_docs
UNION ALL SELECT 'ext_requests', count(*) FROM ext_requests
UNION ALL SELECT 'assignment_events', count(*) FROM assignment_events
UNION ALL SELECT 'access_audit', count(*) FROM access_audit
UNION ALL SELECT 'auth_sessions', count(*) FROM auth_sessions
UNION ALL SELECT 'sms_messages', count(*) FROM sms_messages;

-- ---------------------------------------------------------------------------
-- ۶) سلامت داده — H1: یتیم‌های Doc (پیامد DB-F1) — فقط شمارش
-- انتظار طبق گزارش local: note_docs=۶، بقیه=۰ (تعمیم به production ممنوع است)
SELECT 'note_docs_orphans' AS check_name, count(*) AS found
FROM note_docs d
WHERE NOT EXISTS (SELECT 1 FROM assignments a WHERE a."noteDocId" = d.id)
UNION ALL
SELECT 'verbal_docs_orphans', count(*)
FROM verbal_docs d
WHERE NOT EXISTS (SELECT 1 FROM assignments a WHERE a."verbalDocId" = d.id)
UNION ALL
SELECT 'council_docs_orphans', count(*)
FROM council_docs d
WHERE NOT EXISTS (SELECT 1 FROM assignments a WHERE a."councilDocId" = d.id)
UNION ALL
SELECT 'memo_docs_orphans', count(*)
FROM memo_docs d
WHERE NOT EXISTS (SELECT 1 FROM assignments a WHERE a."memoDocId" = d.id);

-- ---------------------------------------------------------------------------
-- ۷) سلامت داده — H2: ext_requests فقط برای تکلیف «در انتظار تمدید»
SELECT count(*) AS ext_requests_on_non_awaiting
FROM ext_requests x
JOIN assignments a ON a.id = x."assignmentId"
WHERE a.status <> 'awaiting_ext';

-- ---------------------------------------------------------------------------
-- ۸) سلامت داده — H3: شمارندهٔ کش‌شدهٔ remindersSent در برابر رویدادهای واقعی
SELECT count(*) AS assignments_with_counter_drift
FROM (
  SELECT a.id,
         a."remindersSent" AS cached_count,
         count(e.id) FILTER (WHERE e.action = 'reminder') AS event_count
  FROM assignments a
  LEFT JOIN assignment_events e ON e."assignmentId" = a.id
  GROUP BY a.id, a."remindersSent"
) t
WHERE t.cached_count <> t.event_count;

-- ---------------------------------------------------------------------------
-- ۹) سلامت داده — H4: سازگاری isInternal/personId در memo_recipients
SELECT 'internal_but_person_missing' AS check_name, count(*) AS found
FROM memo_recipients mr
WHERE mr."isInternal" = true
  AND NOT EXISTS (SELECT 1 FROM users u WHERE u.id = mr."personId")
UNION ALL
SELECT 'external_but_person_is_user', count(*)
FROM memo_recipients mr
WHERE mr."isInternal" = false
  AND EXISTS (SELECT 1 FROM users u WHERE u.id = mr."personId");

-- ---------------------------------------------------------------------------
-- ۱۰) سلامت داده — H6/H7: ارجاع‌های بدون FK (dangling) — فقط شمارش
SELECT 'sms_created_by_missing' AS check_name, count(*) AS found
FROM sms_messages s
WHERE s."createdById" IS NOT NULL
  AND NOT EXISTS (SELECT 1 FROM users u WHERE u.id = s."createdById")
UNION ALL
SELECT 'event_guest_contact_missing', count(*)
FROM event_guests g
WHERE g."contactId" IS NOT NULL
  AND NOT EXISTS (SELECT 1 FROM contacts c WHERE c.id = g."contactId");

-- ---------------------------------------------------------------------------
-- ۱۱) سلامت داده — H9: یکتایی نام‌کاربری/تلفن (حتی با قید unique، برای اطمینان)
SELECT 'duplicate_username_extra_rows' AS check_name, COALESCE(SUM(c - 1), 0) AS found
FROM (SELECT username, count(*) AS c FROM users GROUP BY username HAVING count(*) > 1) s
UNION ALL
SELECT 'duplicate_phone_extra_rows', COALESCE(SUM(c - 1), 0)
FROM (SELECT phone, count(*) AS c FROM users WHERE phone IS NOT NULL GROUP BY phone HAVING count(*) > 1) s;

-- ---------------------------------------------------------------------------
-- ۱۲) سلامت داده — H10: بازهٔ مقادیر (پیش‌بینیِ پیامد DB-F6 در عمل)
SELECT 'progress_out_of_0_100' AS check_name, count(*) AS found
FROM assignments WHERE progress < 0 OR progress > 100
UNION ALL
SELECT 'deadlineMin_out_of_0_1439', count(*)
FROM assignments WHERE "deadlineMin" < 0 OR "deadlineMin" > 1439
UNION ALL
SELECT 'updated_before_created', count(*)
FROM assignments WHERE "updatedAt" < "createdAt";

-- ---------------------------------------------------------------------------
-- ۱۳) سلامت داده — H11: تاریخ جلسات منطقی (سقف بازه؛ دادهٔ آزمون production؟)
SELECT count(*) AS meetings_outside_2000_2100
FROM meetings WHERE "date" < '2000-01-01' OR "date" > '2100-01-01';

-- ---------------------------------------------------------------------------
-- ۱۴) سلامت داده — H12/H13/H14: توزیع نقش‌ها، وضعیت RBAC، نشست‌ها
SELECT userRole, count(*) AS total,
       count(*) FILTER (WHERE "isActive" AND "deletedAt" IS NULL) AS active
FROM users GROUP BY userRole ORDER BY userRole;

SELECT "version" AS access_state_version FROM access_state LIMIT 1;

SELECT action, count(*) AS events FROM access_audit GROUP BY action ORDER BY action;

SELECT count(*) FILTER (WHERE "revokedAt" IS NULL) AS active_sessions,
       count(*) FILTER (WHERE "revokedAt" IS NOT NULL) AS revoked_sessions
FROM auth_sessions;

-- ---------------------------------------------------------------------------
-- ۱۵) ستون‌های FK برای مقایسهٔ آفلاین ایندکس‌ها (DB-F4) — خروجی کاتالوگ کوچک
SELECT tc.table_name, kcu.column_name
FROM information_schema.table_constraints tc
JOIN information_schema.key_column_usage kcu
  ON tc.constraint_name = kcu.constraint_name
 AND tc.constraint_schema = kcu.constraint_schema
WHERE tc.constraint_type = 'FOREIGN KEY'
  AND tc.constraint_schema = 'public'
ORDER BY tc.table_name, kcu.column_name;

-- ---------------------------------------------------------------------------
-- پایان: فقط پایان تراکنش (هیچ تغییری اعمال نشده و نمی‌شود)
ROLLBACK;
