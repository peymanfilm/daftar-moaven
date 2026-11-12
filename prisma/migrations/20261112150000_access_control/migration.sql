-- ============================================================================
-- کنترل دسترسی داینامیک (فاز RBAC):
--   • role_permissions  — مجوز فعال هر نقش (فقط مجوزهای غیرقفل؛ قفل‌ها در کد)
--   • access_audit      — تاریخچهٔ تغییر نقش و مجوز (فقط ثبت، بدون ویرایش/حذف)
--   • access_state      — نسخهٔ تنظیمات دسترسی برای ابطال کش سرور
-- seed ماتریس اولیه idempotent است (ON CONFLICT DO NOTHING) — بازاجرای امن،
-- بدون بازنشانی تنظیمات مدیر و بدون تغییر هیچ دادهٔ موجود دیگر.
-- ============================================================================

CREATE TABLE "role_permissions" (
    "id" TEXT NOT NULL,
    "role" "UserRole" NOT NULL,
    "permissionId" TEXT NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "role_permissions_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "role_permissions_role_permissionId_key" ON "role_permissions"("role", "permissionId");

CREATE TABLE "access_audit" (
    "id" TEXT NOT NULL,
    "actorId" TEXT,
    "actorName" TEXT,
    "actorRole" TEXT,
    "action" TEXT NOT NULL,
    "targetUserId" TEXT,
    "targetUserName" TEXT,
    "targetRole" TEXT,
    "permissionId" TEXT,
    "before" JSONB,
    "after" JSONB,
    "reason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "access_audit_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "access_audit_createdAt_idx" ON "access_audit"("createdAt");
CREATE INDEX "access_audit_targetUserId_idx" ON "access_audit"("targetUserId");

CREATE TABLE "access_state" (
    "id" TEXT NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "access_state_pkey" PRIMARY KEY ("id")
);

-- رکورد یکتای نسخه — اگر از قبل هست دست نمی‌خورد (بازاجرای امن)
INSERT INTO "access_state" ("id", "version", "updatedAt")
VALUES ('singleton', 1, now())
ON CONFLICT ("id") DO NOTHING;

-- ماتریس اولیهٔ مجوزها مطابق سند طراحی (docs/ACCESS_CONTROL_SPEC.md بخش ۳-۲):
--   • ردیف فقط برای مجوزهای «در سقف مصوب» هر نقش ساخته می‌شود
--   • مجوزهای قفل‌خاموش (مثل تأیید تمدید برای مسئول دفتر) ردیف نمی‌گیرند
--   • نبودِ ردیف برای نقش/مجوز = پیش‌فرض کاتالوگ کد (deny-by-default)
INSERT INTO "role_permissions" ("id", "role", "permissionId", "enabled", "updatedAt")
SELECT
    md5('access-rp-' || v."role" || '-' || v."permissionId"),
    v."role"::"UserRole",
    v."permissionId",
    true,
    now()
FROM (VALUES
    -- معاون (boss) — سقف کامل دفتر
    ('boss','meetings.read'),
    ('boss','meetings.create'),
    ('boss','meetings.update'),
    ('boss','meetings.delete'),
    ('boss','assignments.read'),
    ('boss','assignments.create'),
    ('boss','assignments.issue'),
    ('boss','assignments.update'),
    ('boss','assignments.delete'),
    ('boss','responses.read'),
    ('boss','responses.create'),
    ('boss','responses.update'),
    ('boss','responses.delete'),
    ('boss','extensions.read'),
    ('boss','extensions.request'),
    ('boss','extensions.approve'),
    ('boss','extensions.reject'),
    ('boss','users.manage'),
    ('boss','settings.manage'),
    ('boss','missions.write'),
    ('boss','access.users.read'),
    ('boss','access.users.assign_role'),
    ('boss','access.roles.read'),
    ('boss','access.roles.update_permissions'),
    ('boss','access.audit.read'),
    -- مسئول دفتر (secretary)
    ('secretary','meetings.read'),
    ('secretary','meetings.create'),
    ('secretary','meetings.update'),
    ('secretary','meetings.delete'),
    ('secretary','assignments.read'),
    ('secretary','assignments.create'),
    ('secretary','assignments.issue'),
    ('secretary','assignments.update'),
    ('secretary','assignments.delete'),
    ('secretary','responses.read'),
    ('secretary','responses.create'),
    ('secretary','responses.update'),
    ('secretary','responses.delete'),
    ('secretary','extensions.read'),
    ('secretary','extensions.request'),
    ('secretary','users.manage'),
    ('secretary','settings.manage'),
    ('secretary','missions.write'),
    -- مدیرکل (director) — دامنهٔ محدود سقف‌شده
    ('director','meetings.read'),
    ('director','meetings.create'),
    ('director','meetings.update'),
    ('director','meetings.delete'),
    ('director','assignments.read'),
    ('director','responses.read'),
    ('director','responses.create'),
    ('director','responses.update'),
    ('director','responses.delete'),
    ('director','extensions.read'),
    ('director','extensions.request'),
    ('director','missions.write')
) AS v("role", "permissionId")
ON CONFLICT ("role", "permissionId") DO NOTHING;
