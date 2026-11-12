-- مجوزهای مخاطبین — الحاقی فاز ۳ (نگاشت گیت‌های موجود دفترچهٔ مخاطبین)
-- idempotent: بازاجرای امن؛ ردیف موجود دست نمی‌خورد.

INSERT INTO "role_permissions" ("id", "role", "permissionId", "enabled", "updatedAt")
SELECT
    md5('access-rp-' || v."role" || '-' || v."permissionId"),
    v."role"::"UserRole",
    v."permissionId",
    true,
    now()
FROM (VALUES
    ('boss','contacts.read'),
    ('boss','contacts.write'),
    ('secretary','contacts.read'),
    ('secretary','contacts.write')
) AS v("role", "permissionId")
ON CONFLICT ("role", "permissionId") DO NOTHING;
