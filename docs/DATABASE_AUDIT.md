# گزارش ممیزی ساختار و سلامت دیتابیس — «دفتر معاون» (کارساز)

> نسخهٔ ۱ — خروجی فاز «بررسی، ممیزی و طرح اصلاح امن».
> هیچ migration، seed، reset یا اصلاحی اجرا نشده است؛ همهٔ بررسی‌های دیتابیس فقط‌خواندنی بوده‌اند.
> بر اساس دستور مالک، پس از این گزارش **متوقف می‌مانیم** تا اصلاح‌ها با تأیید صریح شروع شود.

---

## ۱) خلاصهٔ مدیریتی و وضعیت کلی

ساختار دیتابیس در محدودهٔ بررسی‌شده **سالم، منسجم و قابل قبول** است. مدل داده نرمال‌شدهٔ 3NF با جدول‌های مرجع و جداول واسط یکتا دارد، قیدهای یکتایی و کلیدهای خارجی تقریباً همه‌جا درست تعریف شده‌اند، سه‌گانهٔ «ORM ↔ migration ↔ ساختار واقعی» در محیط محلی **بدون drift** انطباق دارد، و هیچ جدول موازی، ستون بازمانده یا migration مخربی مشاهده نشد (تنها UPDATE داخل migrationها یک به‌روزرسانی هدفمند و idempotent برای «تأیید خودکار حضور معاون» است).

**ایرادهای واقعی** که این ممیزی اثبات کرد، کوچک اما واقعی‌اند و هیچ‌کدام دادهٔ فعلی را در خطر فوری قرار نمی‌دهند:

| شناسه | خلاصه | شدت | نوع |
|---|---|---|---|
| DB-F1 | جهت Cascade معکوس بین جدول‌های Doc و تکلیف + یتیم‌ماندن Doc پس از حذف تکلیف (۶ رکورد یتیم `note_docs` اثبات‌شده در محیط local) | متوسط | ایراد اثبات‌شده |
| DB-F3 | حفاظت «آخرین معاون فعال» در مسیر کاربران خارج از تراکنش است و در مسیر RBAC با سطح جداسازی READ COMMITTED در برابر دو تغییر هم‌زمان کاملاً امن نیست | بالا (اثر) / کم (احتمال) | ریسک اثبات‌شده در کد |
| DB-F5 | ۶ رکورد یتیم `note_docs` در دیتابیس محلی (پیامد DB-F1) | پایین | دادهٔ ناسازگار (فقط local؛ production بررسی‌نشده) |
| DB-F6 | صفر CHECK constraint در کل دیتابیس — قواعد بازهٔ مقادیر فقط در کد است | پایین | ایراد اثبات‌شده |
| DB-F4 | ۱۰ کلید خارجی بدون ایندکسِ ستون اول | پایین | ایراد اثبات‌شده |
| DB-F8 | راز‌های سرویس (کلید پنل پیامک، توکن دستگاه، توکن گوگل) بدون رمزنگاری در `app_settings` و DATABASE_URL پروداکشن در `chabok.json` کامیت‌شده | متوسط (امنیت) | ریسک اثبات‌شده |
| DB-F2 / DB-F11 | کامنت نادرست/گمراه‌کننده در مدل ExtRequest و MemoRecipient (سند درون‌کدی) | پایین | ایراد مستندات |
| DB-F9 | دادهٔ آزمون (۹ جلسه با تاریخ سال ۲۶۴۸) در محیط محلی | پایین | دادهٔ آزمون محلی |
| DB-F12 | نبود شواهد بکاپ/آزمون بازیابی در مخزن + اسکریپت‌های مخرب در دسترس (`db:reset`، `db:push --accept-data-loss`، `db:seed`) | متوسط (عملیاتی) | ریسک |

**خطر فوری برای داده‌های فعلی: خیر.** رفتار فعلی اپلیکیشن داده را حفظ می‌کند؛ حذف‌ها نرم‌اند یا گیت‌دارند؛ migrationها همه افزایشی/idempotent هستند و در هر بوت پروداکشن با `prisma migrate deploy` اعمال می‌شوند (مکانیزم تأییدشده در `prepare-standalone.mjs`).

**آنچه بررسی نشده (مهم):** ساختار و دادهٔ واقعی production (ghestet.ir) از این محیط در دسترس نیست و تلاشی برای دسترسی هم نشده است؛ therefore انطباق سه‌گانه فقط برای **محیط local** «انطباق کامل» است و برای production «محتمل اما تأییدنشده». کارایی زیر بار واقعی، EXPLAIN ANALYZE و آزمون بازیابی بکاپ نیز انجام نشده‌اند.

## ۲) محیط، موتور و نسخهٔ بررسی‌شده

| مورد | مقدار |
|---|---|
| محیط اتصال | **local development** — دیتابیس تعبیه‌شدهٔ توسعه روی `127.0.0.1:55432` (کلاستر در `/tmp/pgembed`، همان زیرساختِ آزمون‌های پذیرش پروژه) |
| موتور | PostgreSQL 18.6 (x86_64، کامپایل ubuntu gcc 7.5.0) |
| پایگاه داده | `daftar_moaven` — منطقهٔ زمانی سرور: Etc/UTC |
| کنترل read-only | هر اتصال ممیزی با `SET default_transaction_read_only = on` + `statement_timeout = 8s`؛ تنها دستورهای SELECT اجرا شد |
| حجم بررسی‌شده | ۳۸ جدول، ۳۱۰ قید، ۴۹ کلید خارجی، ۴۹۱ دستور ایندکس-مانند در کاتالوگ |
| کد بررسی‌شده | `prisma/schema.prisma` (۳۸ مدل)، ۲۲ پوشهٔ migration، `prisma/seed.mjs`، `scripts/dev-db.mjs`، `scripts/prepare-standalone.mjs`، `scripts/prebuilt-or-build.mjs`، `package.json`، `.github/workflows/ci.yml`، سرویس‌های `src/server/services/*` و validators |
| محیط production | **اتصال نشد و تلاشی نشد.** مکانیزم اعمال migration در production از کد استقرار استخراج شد (بخش ۵) |

قاعدهٔ عدم افشا: هیچ محتوای حساس (نام، شماره، هش، توکن، متن) در این گزارش نیامده است؛ همهٔ نتایج داده‌ای به‌صورت شمارش/آمار تجمیعی است.

## ۳) محدوده و موارد بررسی‌نشده

**داخل محدوده:** طراحی جداول و ارتباط‌ها، نرمال‌سازی، فیلدها/نوع‌ها/کلیدها/قیدها، مقایسهٔ سه‌گانهٔ ORM↔migration↔DB واقعی (محلی)، سلامت داده با پرس‌وجوهای فقط‌خواندنی (محلی)، ایندکس‌ها بر اساس پرس‌وجوهای واقعی کد، مرز تراکنش‌ها و قواعد حساس کسب‌وکار، مکانیزم اعمال migration و seed در توسعه/استقرار.

**بررسی‌نشده / نامعلوم (صریح):**
1. **دیتابیس production** — ساختار، داده، حجم، drift و وضعیت `_prisma_migrations` آن. انطباق production فقط «به‌احتمال بالا» است (چون هر بوت `migrate deploy` اجرا می‌کند و migrationها افزایشی‌اند) اما **تأییدنشده**.
2. **کارایی زیر بار واقعی** — بدون EXPLAIN ANALYZE و دادهٔ واقعی حجم‌دار؛ همهٔ نظرات ایندکس «تحلیلی از روی کد» است نه اندازه‌گیری.
3. **بکاپ و بازیابی** — در مخزن هیچ اسکریپت/شواهد بکاپ نیست؛ بکاپ پلتفرمی چابکان از اینجا قابل راستی‌آزمایی نیست. عبارت «بکاپ قابل‌بازیابی تأیید شد» را نمی‌نویسیم — **تأیید نشده است**.
4. **محتوای جدول‌های پر در production** — سلامت داده فقط روی محیط local (کم‌داده) اجرا شد؛ نتایج به production تعمیم داده نمی‌شود.
5. توالی قفل/هم‌زمانی سنگین و رفتار snapshot isolation در بار موازی — فقط تحلیل استدلالی.

## ۴) نقشهٔ جداول و روابط

۳۸ جدول در ۸ خوشهٔ دامنه‌ای: هویت و نشست؛ مکان‌ها؛ ماموریت‌ها؛ جلسات و اجزا؛ واحدها/مهمانان/مخاطبین/پیامک؛ تکالیف و مصوبات؛ اعلان‌ها؛ تنظیمات و RBAC.

```mermaid
erDiagram
    users ||--o{ auth_sessions : "نشست‌ها (Cascade)"
    users ||--o{ meeting_owners : "مالک تقویم (Cascade)"
    users ||--o{ participants : "شرکت‌کننده (Cascade)"
    users ||--o{ required_participants : "حضور اجباری (Cascade)"
    users ||--o{ assignment_executors : "مجری (Cascade)"
    users ||--o{ assignment_cc : "رونوشت (Cascade)"
    users ||--o{ assignment_events : "کنشگر (SetNull)"
    users ||--o{ notif_reads : "خوانده‌شده (Cascade)"
    users |o--o{ meetings : "سازنده (SetNull)"
    users ||--o{ assignments : "مجری نخست mainDgId (RESTRICT)"
    users ||--o{ mission_companions : "همسفر (RESTRICT)"

    meetings ||--o{ participants : "دارای وضعیت پاسخ"
    meetings ||--o{ meeting_owners : "چند-مالک"
    meetings ||--o{ required_participants : ""
    meetings ||--o{ event_guests : "مهمان بیرونی (بدون FK مخاطب)"
    meetings |o--o{ locations : "locationRef (SetNull)"
    meetings }o--o| missions : "پیوند اختیاری (SetNull)"
    meetings |o--o{ org_units : "واحد برگزارکننده/میزبان (SetNull)"
    meetings ||--o| recurrences : "۱:۱ تکرار"
    meetings ||--o{ meeting_org_units : "واحدهای مرتبط M:N"
    meetings ||--o{ sms_reminders : "یادآور پیامکی"
    meetings ||--o{ sms_messages : "SetNull + snapshot عنوان"
    meetings ||--o{ reminder_dispatches : "سابقهٔ یادآوری"
    meetings ||--o{ council_docs : "SetNull"
    meetings ||--o{ meeting_templates : "بدون رابطه مستقیم"

    assignments ||--o{ assignment_events : "تاریخچهٔ چرخه"
    assignments ||--o{ assignment_executors : "مجریان چندنفره"
    assignments ||--o{ assignment_cc : ""
    assignments ||--o{ assignment_attachments : ""
    assignments ||--o{ assignment_followups : ""
    assignments ||--o| ext_requests : "درخواست در انتظار (۱:۱ یکتا)"
    assignments }o--o| note_docs : "FK معکوس — Cascade از سمت Doc"
    assignments }o--o| verbal_docs : "FK معکوس — Cascade از سمت Doc"
    assignments }o--o| council_docs : "FK معکوس — Cascade از سمت Doc"
    assignments }o--o| memo_docs : "FK معکوس — Cascade از سمت Doc"
    assignments }o--o| missions : "SetNull"
    memo_docs ||--o{ memo_recipients : "رؤیت/اقدام هر نفر"

    role_permissions }o--|| UserRole_enum : "role (بدون FK به جدول نقش — enum)"
    access_state ||--|| access_state : "singleton نسخهٔ کش"
    app_settings ||--|| app_settings : "singleton تنظیمات"
```

نکته‌های نقشه:
- `RolePermission.permissionId` و `AccessAudit.actorId/targetUserId` **عمداً FK ندارند** — کاتالوگ مجوزها و snapshot تاریخچه در کد/متن است تا حذف کاربر سابقهٔ ممیزی را نشکند (طرح مستند در `docs/ACCESS_CONTROL_SPEC.md` §۵).
- `EventGuest.contactId` بدون FK — snapshot مستقل برای اینکه حذف مخاطب، سابقهٔ جلسات را نشکند (مستند در کامنت اسکیما؛ در دادهٔ local صفر dangling).
- جهت FK جدول‌های Doc **از سمت Assignment** به Doc است (یافتهٔ DB-F1) — در نمودار با برچسب «FK معکوس» مشخص شده.

## ۵) مقایسهٔ ORM، migrationها و ساختار واقعی

| بعد | ORM (schema.prisma) | migrationها (۲۲ پوشه) | DB واقعی محلی | نتیجه |
|---|---|---|---|---|
| جدول‌ها | ۳۸ مدل `@@map` | همهٔ جدول‌ها توسط init و الحاقی‌ها ساخته می‌شوند | ۳۸ جدول + `_prisma_migrations` | ✅ انطباق کامل |
| `_prisma_migrations` | — | ۲۲ دایرکتوری | ۲۲ رکورد | ✅ همه اعمال‌شده |
| ستون‌های جداول کلیدی | users=14، meetings=29، assignments=29، access_audit=13 | از SQLها | دقیقاً همان شمارش | ✅ بدون drift |
| قیدها | PK/unique/FK/ایندکس مطابق مدل | ۳۱۰ قید در DB (۴۹ FK: ۳۱ Cascade، ۱۶ SetNull، ۲ RESTRICT) | مطابق | ✅ |
| CHECK constraint | در ORM تعریف نشده | ساخته نشده | ۰ | سازگار اما نقطهٔ ضعف (DB-F6) |
| seed پایهٔ RBAC | — | درج idempotent `ON CONFLICT DO NOTHING` | boss=27، secretary=20، director=12 ردیف فعال؛ expert=۰ | ✅ مطابق سند طراحی |
| دادهٔ پایهٔ AccessState | singleton | درج idempotent version=1 | نسخهٔ فعلی ۲۵ (تغییرات واقعی از پنل) | ✅ سازوکار کار می‌کند |

**مکانیزم اعمال migration (استخراج‌شده از کد):** `package.json → start = prisma migrate deploy && node server.js`؛ `scripts/prepare-standalone.mjs` همین فرمان را داخل `package.json` نسخهٔ standalone بازنویسی می‌کند و CI فقط خروجی آماده را آپلود می‌کند. یعنی **هر بوت سرویس پروداکشن، migrationها را روی دیتابیس واقعی اعمال می‌کند** — پس هر migration آینده باید افزایشی/idempotent و بی‌نیاز به توقف باشد (الگوی فعلی مخزن همین است). شکست migration یعنی بوت ناموفق سرویس — ریسک عملیاتی ثبت‌شده (DB-F12).
**seed (`prisma/seed.mjs`)** مخرب است (deleteMany دادهٔ عملیاتی + بازسازی ۶ کاربر رسمی با رمز پیش‌فرض) اما نه در CI و نه در start صدا زده نمی‌شود؛ فقط فرمان دستی `npm run db:seed`. جدول‌های RBAC را seed پاک نمی‌کند (خوب). در آنجا هم `scripts/db:push --accept-data-loss` و `db:reset` در `package.json` معرض اجرای اشتباه هستند (DB-F12).

## ۶) ارزیابی نرمال‌سازی

**جمع‌بندی: مدل در سطح 3NF سالم است و BCNF لازم نیست.** موارد زیر تحلیل شد:

1. **1NF —** هیچ ستون چندمقداری رابطه‌ای وجود ندارد؛ گروه‌های تکرارشوندهٔ واقعی رابطه‌ای شده‌اند (شرکت‌کنندگان/مجریان/رونوشت‌ها/مخاطبان ابلاغیه هرکدام جدول جدا با unique ترکیبی). سه استثنای JSON عمداً باقی است: `Recurrence.daysOfWeek` (آرایهٔ عددی)، `CouncilDoc.steps` ({id,title,done})، `MeetingTemplate.participants/guests` (snapshot). این‌ها دادهٔ کم‌عمق/snapshot یک‌مالکی‌اند، پرس‌وجوی رابطه‌ای روی‌شان لازم نیست و id/یکتایی داخلشان فقط معنای نمایشی دارد — «ترجیح طراحی موجه» است نه نقص؛ فقط `MeetingTemplate.participants` به شناسهٔ کاربر ارجاع می‌دهد که با حذف قطعی کاربر dangling می‌شود (در local صفر؛ ریسک پایین — DB-F10).
2. **2NF/3NF —** جدول‌های واسط همه کلید جزئی ندارند (unique ترکیبی) و وابستگی جزئی مشاهده نشد. وابستگی انتقالی قابل‌ذکر: `Meeting.location` (متن) + `locationRef` — snapshot نمایشی عمدی با پیوند اختیاری به مرجع؛ مشابه `SmsMessage.meetingTitle` (snapshot حسابرسی پس از حذف جلسه). اینها denormalization عمدی و مستندند.
3. **دادهٔ مشتق —** `Assignment.remindersSent` شمارندهٔ کش‌شده با منبع حقیقت `AssignmentEvent(action=reminder)`؛ در local اختلاف صفر بود. سازوکار همگام‌سازی در همان تراکنش سرویس است (کد بررسی شد). قاعدهٔ تفسیر: شمارنده فقط برای UI/مرتب‌سازی؛ منبع حقیقت رویدادهاست.
4. **snapshot تاریخی ≠ تکرار اشتباه —** فیلدهای snapshot (actorName، targetUserName، meetingTitle، location) برای بقای تاریخچه پس از حذف/تغییر منبع طراحی شده‌اند و منبع زندهٔ خودشان را دارند؛ این الگو با دادهٔ ممیزی یکی نیست و درست است.
5. **enumهای PostgreSQL —** `UserRole` چهار مقدار دارد و `expert` عمداً «خوابیده» است (بدون مجوز و داده؛ مطابق تصمیم مصوب) — نقص نیست. enumهای چندگانهٔ وضعیت (MeetingStatus، SmsStatus، AssignmentAction و…) با گردش کار کد سازگارند و در دادهٔ local هیچ مقدار خارج از enum وجود ندارد (ناممکن هم هست، چون نوع enum است).
6. **چندمنظوره‌ها —** یافت نشد. `Participant.role` (نقش فرد در جلسه) و `User.roleTitle` (عنوان نمایشی) جدای از `UserRole` — تفکیک معنایی درست است.

## ۷) ایرادهای فیلدها، قیود و روابط (ثبت یافته‌ها)

هر یافته: شناسه، محل دقیق، شواهد، شدت، نوع (اثبات‌شده / ریسک احتمالی / ترجیح طراحی / نیاز آینده) و پیشنهاد. **هیچ اصلاحی اجرا نشده است.**

### DB-F1 — جهت Cascade معکوس Doc↔Assignment + یتیم‌شدن Doc (اثبات‌شده — شدت متوسط)
- **محل:** `prisma/schema.prisma:718-726` (روابط `noteDoc/verbalDoc/councilDoc/memoDoc`) و `src/server/services/assignments.ts:827-830` (`deleteAssignment`).
- **شواهد:** FK از سمت `assignments` به جدول‌های Doc با `ON DELETE CASCADE` تعریف شده (تأیید در کاتالوگ قیدهای DB محلی). یعنی (الف) حذف مستقیم یک ردیف Doc در سطح DB، **کل تکلیف را cascade می‌کند**؛ (ب) حذف تکلیف از سرویس، Doc آن را حذف نمی‌کند و ردیف Doc یتیم می‌ماند. در DB محلی **۶ ردیف یتیم `note_docs`** شمارش شد (بخش ۸). `MemoRecipient` هم با حذف `memo_docs` Cascade می‌شود اما Doc بدون Assignment یتیم می‌ماند.
- **پیامد واقعی:** مسیر عادی اپ حذف Doc را صدا نمی‌زند، پس (الف) امروز فعال نمی‌شود؛ اما هر نگهداری دستی/اسکریپت اشتباه روی جدول‌های Doc می‌تواند تکلیف را بی‌صدا حذف کند. رشد آرام رکوردهای یتیم (ب) اثبات شده و گزارش‌های آیندهٔ «مکاتبات» را آلوده می‌کند.
- **پیشنهاد (فقط طرح، نیازمند تأیید):** در یک migration آینده: expand → حذف ردیف‌های یتیم **نه**؛ ابتدا گزارش دقیق یتیم‌ها و تصمیم انسانی برای هر رکورد (پیوند مجدد/نگهداری جدا/بایگانی منطقی) → سپس `ALTER` جهت رفتار FK به `ON DELETE RESTRICT` از سمت Doc و افزودن پاک‌سازی Doc در `deleteAssignment` در همان تراکنش (contract). هیچ رکوردی در طرح حذف نمی‌شود مگر با تأیید مالک.

### DB-F3 — حفاظت «آخرین معاون فعال» در برابر هم‌زمانی کاملاً بسته نیست (ریسک اثبات‌شده در کد — شدت اثر بالا، احتمال کم)
- **محل:** `src/server/services/users.ts` (`updateUser` ~خط ۸۲-۹۹ و `deleteUser` ~خط ۱۳۶-۱۷۱) و `src/server/services/access.ts:311-373` (`changeUserRole`).
- **شواهد:** در `users.ts` شمارش boss فعال و update/delete دو پرس‌وجوی جدا بدون `$transaction` هستند. در `changeUserRole` شمارش داخل تراکنش است اما سطح جداسازی پیش‌فرض READ COMMITTED است و روی سطرهای boss قفل (`FOR UPDATE`) یا SERIALIZABLE وجود ندارد؛ دو درخواست هم‌زمان روی دو معاونِ آخر هر دو شمارش قدیمی می‌بینند و هر دو commit می‌کنند.
- **پیامد:** سامانه بدون معاون فعال می‌ماند — تصمیم تمدید و مدیریت دسترسی قفل می‌شود و چون `access.users.assign_role` برای مسئول دفتر قفل مطلق است، **بازگشت با UI ممکن نیست** و اصلاح نیازمند دسترسی مستقیم DB است.
- **پیشنهاد (نیازمند تأیید؛ تغییر کد اجرایی):** در هر سه مسیر، داخل تراکنش ابتدا `SELECT id FROM users WHERE "userRole"='boss' AND "isActive" AND "deletedAt" IS NULL FOR UPDATE` (یا `accessState` singleton به‌عنوان قفل راه‌بان) و سپس تصمیم؛ بدون تغییر مدل. ترتیب قفل ثابت (مثلاً ORDER BY id) تا deadlock نشود.

### DB-F6 — صفر CHECK constraint (اثبات‌شده — شدت پایین)
- **محل:** کل اسکیما؛ نمونه‌های قاعدهٔ بدون enforce دیتابیسی: `progress ∈ 0..100` (`schema.prisma:696`)، `start/end ∈ 0..1439` (`278-279`)، `deadlineMin`، `workStart/workEnd`، `AssignmentExecutor.order ≥ 0`، `AccessState.version ≥ 1`.
- **شواهد:** پرس‌وجوی کاتالوگ قیدها در DB محلی: `CHECK constraints: 0`. همهٔ این قواعد فقط در validators zod هستند (که خودشان سالم‌اند).
- **پیامد:** هر نوشتنِ خارج از مسیر API (اسکریپت، SQL دستی، ابزار migration آینده) می‌تواند مقدار نامعتبر بگذارد بدون هیچ مقاومتی از دیتابیس. در دادهٔ local هیچ مورد نامعتبری نیست (بخش ۸).
- **پیشنهاد (نیازمند تأیید):** افزودن CHECKهای additive به‌صورت `ADD CONSTRAINT ... CHECK (...) NOT VALID` سپس `VALIDATE CONSTRAINT` (بدون قفل طولانی، سازگار با دادهٔ موجود). فقط برای بازه‌های عددی بی‌ابهام.

### DB-F4 — ۱۰ کلید خارجی بدون ایندکس ستون اول (اثبات‌شده — شدت پایین)
- **محل/شواهد:** پرس‌وجوی کاتالوگ با تطبیق دقیق ستون اول FK با ستون اول ایندکس‌ها:
  `mission_companions.userId`، `required_participants.userId`، `assignment_cc.userId`، `assignment_events.actorId`، `notifs.authorId`، `assignment_attachments.createdById`، `assignment_followups.createdById`، `meetings.createdById`، `contacts.createdById`، `sms_messages.reminderId`.
- **پیامد:** PostgreSQL برای FK ایندکس خودکار نمی‌سازد؛ این ستون‌ها در پرس‌وجوهای واقعی کد کم‌ارجاع‌اند (عمدتاً `countReferences` هنگام حذف کاربر). در حجم فعلی اثر قابل اندازه‌گیری ندارد؛ ادعای بهبود عملکرد نمی‌کنیم.
- **پیشنهاد (نیازمند تأیید):** `CREATE INDEX CONCURRENTLY` روی ۴ ستونِ پرس‌وجوشده در `countReferences` (events.actorId، attachments.createdById، followups.createdById، cc.userId)؛ بقیه اختیاری.

### DB-F8 — راز‌ها در دیتابیس و مخزن (ریسک اثبات‌شده — شدت متوسط، امنیت)
- **محل:** `schema.prisma:1023-1031` (`googleContactsToken`، `smsDeviceToken`، `smsPanelApiKey`) و `chabok.json` (DATABASE_URL production کامیت‌شده؛ مقدار در این گزارش افشا نمی‌شود).
- **پیامد:** خواندن DB یا مخزن = دسترسی به کانال پیامک سازمانی و رازها؛ ارتباط مستقیم با «حفظ داده» ندارد اما هر طرح اصلاح آینده باید نسبت به آن آگاه باشد.
- **پیشنهاد (نیازمند تأیید):** رمزنگاری at-rest در لایهٔ سرویس یا انتقال به متغیر محیطی/Secret Manager؛ حذف DATABASE_URL از مخزن در فرصت مناسب (به‌همراه چرخش رازها).

### DB-F2 — کامنت نادرست مدل ExtRequest (اثبات‌شده — فقط مستندات، شدت پایین)
- **محل:** `prisma/schema.prisma:922-933`.
- **شواهد:** بالای `ExtRequest` نوشته «تاریخچهٔ کامل چرخهٔ تکلیف (audit trail)»؛ این توصیف `AssignmentEvent` است. رفتار واقعی کد (`assignments.ts:606-617`): پس از تصمیم تمدید، ردیف `extRequest` **حذف می‌شود**؛ پس ExtRequest «صف درخواست در انتظار» است و تاریخچه در `AssignmentEvent` می‌ماند. `ExtRequest.status` نیز ندارد (سند طراحی §۱-۵ همین را مستند کرده).
- **پیشنهاد:** اصلاح متن کامنت در فرصت بعدی کامیت عادی (بدون migration). قابلیت «درخواست تمدید چندمرحله‌ای با وضعیت» نیازی اعلام‌شده نیست — به‌عنوان نیاز آینده ثبت می‌شود نه نقص.

### DB-F11 — تناقض کامنت/نوع در `MemoRecipient.personId` (اثبات‌شده — شدت پایین)
- **محل:** `prisma/schema.prisma:843-859`.
- **شواهد:** کامنت می‌گوید «برای مخاطب خارجی خالی می‌آید» اما ستون `String NOT NULL` است؛ کد (`assignments.ts:208-227`) برای خارجی‌ها شناسهٔ مصنوعی می‌سازد و با `isInternal=false` تفکیک می‌کند؛ رؤیت برای خارجی مسدود است. رفتار سازگار است؛ فقط کامنت گمراه‌کننده است و ستون دو معنا (شناسهٔ کاربر واقعی/مصنوعی) را در یک ستون حمل می‌کند — ترجیح طراحی با ریسک آلودگی معنایی پایین.
- **پیشنهاد:** اصلاح کامنت؛ اگر روزی مخاطب خارجی رؤیت‌پذیر شود، ستون `externalName`/جدا‌سازی مدل را آن‌وقت تصمیم بگیرید (نیاز آینده).

### DB-F10 — snapshotهای بدون FK (ترجیح طراحی موجه + ریسک پایین dangling)
- **محل:** `EventGuest.contactId`، `VerbalDoc.issuerPersonId/receiverPersonId/registrantPersonId`، `AccessAudit.actorId/targetUserId`، `SmsMessage.createdById`، `MeetingTemplate.organizerUnitId/hostUnitId/participants(Json)`.
- **شواهد:** بررسی health در local: صفر dangling در همهٔ این ستون‌ها (بخش ۸). ناسازگاری کوچک: `Meeting` به OrgUnit FK دارد ولی `MeetingTemplate` شناسهٔ واحد را بدون رابطه نگه می‌دارد — آگاهانه برای استقلال snapshot الگو.
- **پیشنهاد:** بدون تغییر؛ فقط در «حذف قطعی کاربر» (مسیر نادر `deleteUser` وقتی references=0 است) دقت شود که این ستون‌های بدون FK نیامده‌اند در `countReferences` (`verbalDocs.personIds`, `smsMessages.createdById`) — در عمل چون هر ارجاع دیگری هم ندارد حذف می‌شود، اثر عملی صفر است؛ برای آینده کامنت شمارش کامل‌تر پیشنهاد می‌شود.

### DB-F7 — حذف نرم کاربر × unique(phone, username) (ترجیح طراحی آگاهانه — بدون ایراد)
- **شواهد:** `users.username/phone` unique بی‌قید حذف‌شده‌ها؛ `deleteUser` دو حالته است: بدون سابقه = حذف کامل، با سابقه = بایگانی؛ مسیر بازیابی (`restoreArchived`) موجود است. یعنی تعارض «شمارهٔ قفل‌شده» طراحی‌شده حل شده است. در local هیچ کاربر بایگانی‌شده‌ای نیست.
- **پیامد/پیشنهاد:** بدون تغییر. فقط هنگام «ساخت کاربر جدید با شمارهٔ کاربر بایگانی» پیام خطا شفاف فارسی موجود است.

## ۸) نتایج سلامت داده‌های موجود (فقط‌خواندنی — محیط: local dev)

هر بررسی: قاعدهٔ مورد انتظار → روش → نتیجه → محدودیت. همه با پرس‌وجوهای SELECT روی `127.0.0.1:55432/daftar_moaven` در سشن `default_transaction_read_only=on`.

| # | قاعدهٔ مورد انتظار | روش | نتیجه (local) | قضاوت |
|---|---|---|---|---|
| H1 | هیچ Doc یتیم نباشد | LEFT JOIN به assignments از روی ستون‌های FK سمت تکلیف | `note_docs`: **۶ یتیم**؛ `verbal/council/memo_docs`: ۰ | ⚠️ یافتهٔ واقعی (DB-F5) |
| H2 | `ext_requests` فقط برای تکلیف `awaiting_ext` | JOIN با assignments | کل: ۰ | ✅ (دادهٔ تکلیف در local خالی است) |
| H3 | شمارندهٔ `remindersSent` = تعداد eventهای `reminder` | مقایسهٔ تجمیعی | ۰ اختلاف از ۰ تکلیف | ✅ (برای production نامعلوم) |
| H4 | `memo_recipients.isInternal=true` ⇔ personId در users | ضدJOIN | ۰ مورد | ✅ |
| H5 | personIdهای `verbal_docs` معتبر باشند | ضدJOIN سه‌گانه | ۰ | ✅ |
| H6 | `sms_messages.createdById` معتبر | ضدJOIN | ۰ | ✅ |
| H7 | `event_guests.contactId` معتبر (یا NULL) | ضدJOIN | ۰ dangling | ✅ |
| H8 | کاربران موجود در snapshot الگوها معتبر باشند | پیمایش JSONB | ۰ الگوی معیوب | ✅ |
| H9 | یکتایی phone/username | با شمارش (unique constraint فعال) | تخلف صفر | ✅ |
| H10 | بازهٔ progress/minutes/dates معتبر | شمارش شرطی | همهٔ مقادیر در بازه؛ `updated_at < created_at`: ۰ | ✅ |
| H11 | تاریخ جلسات منطقی (بین ۲۰۰۰ و ۲۱۰۰) | شمارش شرطی | **۹ جلسه از ۹ خارج بازه — همه تاریخ ۲۶۴۸-۰۲-۰۱، وضعیت همهٔ cancelled** | ⚠️ دادهٔ آزمون محلی (DB-F9)؛ ورودی تاریخ بدون سقف بازه در API قابل عبور است — ریسک اعتبارسنجی نرم |
| H12 | توزیع نقش‌ها مطابق مصوبه | GROUP BY | boss=1 فعال، secretary=1، director=4، expert=0، بایگانی=۰ | ✅ |
| H13 | نسخهٔ RBAC و تاریخچهٔ دسترسی سالم | شمارش | `access_state` version=۲۵؛ `access_audit`: ۱۲ role_changed + ۱۲ permission_changed | ✅ سازوکار زنده |
| H14 | نشست‌ها منسجم | شمارش | ۳۸ نشست: ۲۱ فعال، ۱۷ ابطال‌شده | ✅ (حجم dev) |
| H15 | ارجاع کاربران بایگانی‌شده در participants/executors | JOIN | ۰ (هیچ بایگانی‌شده‌ای وجود ندارد) | ✅ نامختصص |

**محدودیت و اطمینان:** حجم local کم است (۹ جلسه، ۰ تکلیف، ۶ کاربر) — این بررسی «کامل برای local، صفر برای production» است. یافتهٔ H1 الگوی DB-F1 را در عمل اثبات می‌کند اما شمارش واقعی production نیازمند همین پرس‌وجوهای فقط‌خواندنی روی DB پروداکشن است (پیشنهاد اجرا پس از تأیید شما). هیچ رکوردی ادغام/اصلاح/حذف نشد و رکوردهای یتیم «برای تصمیم انسانی» علامت‌گذاری پیشنهادی شده‌اند فقط در همین گزارش.

## ۹) ایندکس‌ها، پرس‌وجوها و تراکنش‌ها

**ایندکس‌ها (تحلیل از روی کد + کاتالوگ، بدون EXPLAIN):**
- پوشش خوب: همهٔ FKهای پرکاربرد ستون اول ایندکس دارند؛ الگوهای فیلتر اصلی پوشش داده شده‌اند — `assignments(status, deadlineDate)` برای کارتابل، `meetings(date,start)` برای تقویم، `sms_messages(status, scheduledFor)` برای زمان‌بند، `sms_reminders(status, sendAt)`، `access_audit(createdAt)` و `(targetUserId)` برای صفحهٔ تاریخچه، `role_permissions(role, permissionId)` یکتا که پرس‌وجوی role-leading را هم رایگان می‌دهد، `auth_sessions(expiresAt)` برای پاک‌سازی.
- ایندکس‌های یکتای ترکیبی (مثلاً `participants(meetingId,userId)`) ستون دوم را برای پرس‌وجوهای «جلسه‌های من» پوشش نمی‌دهند — همان‌جا ایندکس جدا `userId` گذاشته شده (ایندکس تکراری نیست، الگو درست).
- مفقود: فقط DB-F4 (۱۰ مورد کم‌اثر). **ایندکس تکراری/بی‌فایده یافت نشد.**
- N+1 و پرس‌وجوی ضعیف اگر در کد باشد، جزو «ایراد کد» است نه ساختار DB — در این فاز فقط ساختار ممیزی شد؛ نکتهٔ کلی: `currentUser()` هر درخواست join می‌خواند (سند طراحی، آگاهانه برای بی‌کش‌بودن نقش).

**تراکنش‌ها و هم‌زمانی:**
- تغییر نقش و تغییر مجوز: `$transaction` تعاملی + audit + `accessState.version++` + ابطال نشست هدف در همان تراکنش ✅؛ کش سرور با `invalidateAccessSnapshot()` پس از commit.
- کنترل نسخهٔ خوش‌بینانه در تغییر مجوز (`expectedVersion` → 409) **خارج از** تراکنش است؛ دو PATCH هم‌زمان می‌توانند هر دو از گیت نسخه رد شوند (audit هر دو ثبت می‌شود؛ حالت خرابی داده ایجاد نمی‌کند) — ریسک کم، ثبت شد.
- جلسه/پیامک: ایجاد و لغو سری در `$transaction`؛ `meeting-sms` حذف یادآورهای pending هم‌زمان با وضعیت.
- ضعف هم‌زمانی واقعی همان DB-F3 است (last-boss). قواعد دیگر حساس (سقف مجوزهای قفل) در کاتالوگ کد است و جدول نمی‌تواند قفل را باز کند — enforce دوبل کد+پنل بررسی و تأیید شد.

**ریسک تغییرات ساختاری آینده:** جدول‌های عملیاتی از مسیر API هرگز hard-delete نمی‌شوند (تکلیف استثناست؛ جلسه فقط cancel، کاربر گیت‌دار، ماموریت و پیوست گیت‌دار)، پس migrationهای آینده روی جداول پرِ production فقط READ-heavy خواهند بود؛ با این حال `ALTER ... ADD CONSTRAINT NOT VALID + VALIDATE` الگوی کم‌قفل پیشنهادی است و `CREATE INDEX CONCURRENTLY` (خارج تراکنش migration معمولی Prisma — نیازمند `prisma migrate` با دقت یا اجرای دستی مستند‌شده).

## ۱۰) تطبیق با قواعد کسب‌وکار و کنترل دسترسی

مدل‌ها با نام واقعی‌شان از کد تأیید شدند: `User.userRole` (`schema.prisma:43`)، `RolePermission` (1098)، `AccessAudit` (1111)، `AccessState` (1137)، `AuthSession` (85)، `AssignmentExecutor` (892)، `AssignmentCc` (879)، `MemoRecipient` (840)، `ExtRequest` (923)، `AssignmentEvent` (935).

| قاعدهٔ کسب‌وکار | مدل دادهٔ پاسخ‌گو | ارزیابی |
|---|---|---|
| سه نقش فعال معاون/مسئول دفتر/مدیرکل | `UserRole` + ردیف‌های `role_permissions` (boss=۲۷، secretary=۲۰، director=۱۲؛ expert=۰) | ✅ منبع واحد؛ نقش در `User.userRole` تک‌مقداری — چندنقشی موضوعیت ندارد |
| مالکیت جلسات ≠ شرکت‌کننده | `MeetingOwner` (مالک تقویم، M:N) جدا از `Participant` (وضعیت پاسخ) جدا از `Meeting.createdById` (مبنای مجوز ویرایش) | ✅ سه مفهوم سه‌جای جدا؛ قواعد دامنه در `scope.ts` روی همین‌ها |
| تکالیف و تخصیص به مدیرکل‌ها | `Assignment.mainDgId` (مجری نخست، RESTRICT به کاربر) + `AssignmentExecutor` چندنفره با order + `AssignmentCc` | ✅ سازگار؛ RESTRICT جلوی حذف قطعی مجریِ دارای تکلیف را می‌گیرد |
| پاسخ مستقل هر مدیرکل در تکلیف مشترک | امروز `progress/lastAction` روی خود `Assignment` است (پاسخ per-assignment) | ⚠️ **قابلیت پیاده‌نشده — نقص داده نیست.** جدولی برای پاسخ per-DG وجود ندارد و طبق سند طراحی ثبت‌شده است؛ اگر مصوب شود نیازمند جدول جدید است (نیاز آینده) |
| درخواست تمدید، تصمیم‌گیرنده و تاریخچه | `ExtRequest` (صف درخواست در انتظار، ۱:۱ یکتا) + `AssignmentEvent(request_ext/approve_ext/reject_ext)` + قید `extensions.approve` فقط boss | ✅ در حد مستندشده؛ ستون status ندارد (مستند؛ DB-F2) |
| نقش کاربر و مجوزهای قابل‌تنظیم | `RolePermission(role,permissionId,enabled)` با unique ترکیبی؛ کاتالوگ/قفل‌ها تک‌منبع در `src/server/permissions.ts` | ✅ جدول هرگز قفل را باز نمی‌کند؛ deny-by-default |
| تاریخچهٔ تغییر دسترسی و نسخهٔ ابطال کش | `AccessAudit` (فقط‌ثبت، snapshot نام فاعل) + `AccessState.version` (بومپ در همان تراکنش) | ✅ زنده و سالم (version=۲۵ در dev) |
| نشست‌ها و ابطال پس از تغییر نقش | `AuthSession.revokedAt`؛ `changeUserRole` همهٔ نشست‌های باز هدف را در همان تراکنش ابطال می‌کند | ✅؛ حفاظت last-boss در همین مسیر داری ضعف هم‌زمانی است (DB-F3) |

**پاسخ به پرسش‌های مشخص دستور:**
- **منبع حقیقت موازی برای نقش/مجوز؟** خیر — نقش فقط `User.userRole`، مجوز فقط `RolePermission` + کاتالوگ کد، مسیر عمومی فرم ویرایش کاربر دیگر `userRole` نمی‌پذیرد (`updateUserSchema.omit({userRole})` — شکاف قدیمی سند بسته شده). فقط `queries.userRole` در validators (خط ۸۷) فیلترِ GET است نه نوشتن.
- **حذف/تغییر کاربر سابقه را مخدوش می‌کند؟** خیر — حذف نرم پیش‌فرض، حذف کامل فقط با صفر ارجاع، snapshot نام در audit/executors، RESTRICT روی mainDgId و mission_companions.userId. ضعف جزئی DB-F10 (ستون‌های بدون FK در شمارش ارجاع) اثر عملی ندارد.
- **تراکنش/هم‌زمانی برای قواعد حساس کافی است؟** برای تغییر مجوز و نسخهٔ کش: بله در حد نیاز. برای last-boss: **کافی نیست** (DB-F3). برای تعارض نسخهٔ خوش‌بینانه: ریسک کم ثبت‌شده.

## ۱۱) طرح اصلاح مرحله‌بندی‌شده و اولویت‌ها (فقط طرح — اجرا با تأیید شما)

**پیش‌شرط همهٔ مراحل (بدون استثنا):** تهیهٔ بکاپ امن از production + **آزمون بازیابی در محیط جدا** (بکاپ بدون آزمون بازیابی قبول نیست؛ امروز هیچ شواهد بکاپی در مخزن نیست). شمارش رکوردهای production با همان پرس‌وجوهای فقط‌خواندنی این ممیزی قبل از شروع هر مرحله، به‌عنوان «نقشهٔ مبدأ» ثبت شود.

| مرحله | محتوا | شدت/اولویت | نوع تغییر | توقف سرویس؟ | rollback |
|---|---|---|---|---|---|
| M0 | مستندسازی: اصلاح کامنت‌های ExtRequest و MemoRecipient (DB-F2، DB-F11) و کامنت `countReferences` | پایین | فقط کامنت/docs | خیر | commit revert |
| M1 | سلامت‌سنجی production: اجرای ۱۵ پرس‌وجوی H روی DB واقعی فقط‌خواندنی + ثبت نتایج در این گزارش | پایین | فقط خواندن | خیر | — |
| M2 | فهرست رسمی رکوردهای یتیم production (پیامد DB-F1) + تصمیم انسانی تک‌رکوردی (هیچ حذف خودکار) | متوسط | فقط خواندن+تصمیم | خیر | — |
| M3 | ایندکس‌های مفقود کم‌اثر (DB-F4) با `CREATE INDEX CONCURRENTLY`، مستند در migration با `@deprecated note` یا اجرای دستی ثبت‌شده | پایین | additive | خیر | DROP INDEX |
| M4 | CHECKهای additive با `NOT VALID → VALIDATE` (DB-F6): progress، minutes، order، version | پایین | additive | خیر | DROP CONSTRAINT |
| M5 | بستن raceحفاظت last-boss (DB-F3): `SELECT ... FOR UPDATE` داخل تراکنش در سه مسیر + آزمون هم‌زمانی اختصاصی | بالا (اولویت ۱ از نظر امنیت منطق) | فقط کد سرویس | خیر | revert کد |
| M6 | اصلاح جهت FK جدول‌های Doc به RESTRICT + پاک‌سازی Doc در تراکنش حذف تکلیف (DB-F1) — expand (مهاجرت قید جدید) → validate (هیچ حذف‌فعال نبود) → contract (قید قدیمی drop) | متوسط | migration + کد | خیر (migration کوتاه) | revert migration (قید additive) |
| M7 | مدیریت رازها (DB-F8): رمزنگاری ستون‌های راز یا انتقال به env + چرخش راز + حذف DATABASE_URL از مخزن | متوسط | کد + زیرساخت | خیر (با هم‌زمانی نسخه‌های قدیمی) | بازگشت به خواندن ستون |
| M8 | (اختیاری، نیاز آینده) سقف بازهٔ تاریخ ورودی API برای جلوگیری از دادهٔ آزمون‌وار (DB-F9)؛ و جدول پاسخ per-DG اگر مصوب شد | پایین | کد/migration جدید | خیر | revert |

**اصول حاکم بر اجرا (هر مرحله):** expand → backfill (دسته‌ای، قابل‌ادامه، با شمارش قبل/بعد) → validate (شمارش نگاشت، مقایسهٔ معنا) → contract (فقط با تأیید جداگانه و گذشت دورهٔ سازگاری). **هیچ ستون/جدول قدیمی پس از این ممیزی «برای حذف آماده» تلقی نمی‌شود؛** حذف فیزیکی هر چیزی نیازمند تصمیم و تأیید جداگانهٔ شماست. تغییرات هم‌زمان: هر migration باید idempotent و افزایشی باشد چون هر بوت `migrate deploy` اجرا می‌شود (بخش ۵).

## ۱۲) پرسش‌ها و تصمیم‌های نیازمند تأیید شما

1. **اجازهٔ اجرای M1** (پرس‌وجوهای فقط‌خواندنی روی دیتابیس production برای اتمام بخش سلامت داده) — بدون آن، بخش ۸ فقط برای local معتبر است.
2. **وضعیت بکاپ:** آیا چابکان بکاپ خودکار فعال دارد؟ اگر نه، M0.5 (راه‌اندازی بکاپ روزانه + یک آزمون بازیابی مستند) پیش از هر M بعدی باید اجرا شود.
3. **تصمیم دربارهٔ ۶ رکورد یتیم `note_docs` محلی و یتیم‌های احتمالی production** پس از M2: پیوند مجدد / نگهداری جدا / بایگانی منطقی — تک‌رکورد با تأیید شما.
4. **تأیید M5** (قفل سطری last-boss) به‌عنوان اولین اصلاح کد اجرایی — پیشنهاد من همین است که اول اجرا شود.
5. **تصمیم دربارهٔ DB-F6/F4** (CHECKها و ایندکس‌ها): اجرا یا به تعویق — اجرا بی‌خطر و additive است ولی ضرورت فوری ندارد.
6. **DB-F8:** آیا حذف DATABASE_URL از `chabok.json` و چرخش رازها الان انجام شود (نیازمند هماهنگی استقرار) یا در فصل بعدی؟
7. **نیاز آیندهٔ پاسخ مستقل per-DG** (تکلیف مشترک): آیا ورود به طراحی آن در فاز بعدی مدنظر است؟ (فقط پرسش؛ در این فاز هیچ کاری نشده.)

---

### یادداشت پایانی محدوده
این گزارش «انطباق کامل production» ادعا نمی‌کند؛ آنچه تأیید شد: انطباق ORM↔migration↔DB در محیط local، سلامت قواعد ساختاری در کد، و دو یافتهٔ داده‌ای واقعی (یتیم‌ها و دادهٔ آزمون) در همان محیط. مابقی با M1/M2 قابل تکمیل است.
