-- اورراید مجوز برای کاربر خاص — بر مجوز نقش مقدم است (اعطا یا سلب استثنایی)
CREATE TABLE "user_permission_overrides" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "permissionId" TEXT NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT false,
    "reason" TEXT NOT NULL,
    "actorId" TEXT,
    "actorName" TEXT,
    "updatedAt" TIMESTAMP(3) NOT NULL
);

-- کاربر هدف با حذف حساب، اوررایدهایش هم حذف می‌شود
ALTER TABLE "user_permission_overrides" ADD CONSTRAINT "user_permission_overrides_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE UNIQUE INDEX "user_permission_overrides_userId_permissionId_key" ON "user_permission_overrides"("userId", "permissionId");
CREATE INDEX "user_permission_overrides_userId_idx" ON "user_permission_overrides"("userId");
