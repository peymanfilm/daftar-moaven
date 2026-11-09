-- تأیید خودکار حضور معاون پژوهش (نقش boss) در رویدادهای موجود
--
-- قاعدهٔ سازمانی: معاون پژوهش نیازی به تأیید حضور ندارد — حضورش همیشه تأیید است.
-- منطق سرور از این پس هنگام ایجاد/ویرایش رویداد این را تضمین می‌کند؛ این مایگریشن
-- فقط رویدادهای پیش از این تغییر را به همان وضعیت می‌رساند (idempotent).
--
-- respondedAt فقط اگر خالی باشد با زمان اجرا پر می‌شود تا پاسخ‌های قبلی حفظ شود.

UPDATE participants p
SET status = 'accepted',
    "respondedAt" = COALESCE(p."respondedAt", NOW())
FROM users u
WHERE p."userId" = u.id
  AND u."userRole" = 'boss'
  AND u."isActive" = true
  AND p.status <> 'accepted';
