# مستندات API — «زمان مدیران — دفتر معاونت»

مرجع قرارداد سرویس‌های HTTP سامانه. همهٔ مسیرها زیر `/api` هستند و پاسخ‌ها
JSON با ساختار یکدست برمی‌گردانند.

## قواعد کلی

- **قالب پاسخ موفق:** `{ "ok": true, "data": { ... } }`
- **قالب پاسخ خطا:** `{ "ok": false, "error": "پیام فارسی", "details": ... | null }`
- **احراز هویت:** کوکی نشست `dm_session` (HttpOnly، SameSite=Lax، در پروداکشن Secure).
  کلاینت با `credentials: "include"` درخواست می‌فرستد.
- **تاریخ‌ها:** ورودی/خروجی **شمسی** با قالب `YYYY-MM-DD` (مثال `1405-07-30`)؛
  در دیتابیس به‌صورت **میلادی** (`@db.Date`) ذخیره می‌شوند. تبدیل در لایهٔ سرور انجام می‌شود.
- **ساعت‌ها:** عدد صحیح «دقیقه از نیمه‌شب» (`0` تا `1439`). مثال: `480` = ۰۸:۰۰.
- **نقش‌ها:** `boss` (رئیس) · `director` (مدیرکل) · `expert` (کارشناس) · `secretary` (مسئول دفتر).
- **کدهای وضعیت:** `200` موفق · `201` ایجاد شد · `400` ورودی نامعتبر · `401` وارد نشده ·
  `403` دسترسی مجاز نیست · `404` یافت نشد · `409` تضاد داده · `429` محدودیت نرخ · `500` خطای سرور.
- **هدرهای امنیتی:** روی همهٔ مسیرها `X-Content-Type-Options: nosniff`،
  `X-Frame-Options: DENY`، `Referrer-Policy`، `Permissions-Policy` و `Content-Security-Policy`
  اعمال می‌شود. پاسخ‌های `/api/**` با `Cache-Control: no-store` برمی‌گردند.
- **CORS:** فقط یک مبدأ مجاز (پیش‌فرض `https://localhost` برای WebView اندروید؛
  قابل تغییر با `CORS_ALLOWED_ORIGINS`). نسخهٔ وب same-origin است.

## محدودیت نرخ (Rate limit)

| مسیر | کلید | حد | پنجره |
|---|---|---|---|
| `POST /api/auth/verify` | نام کاربری (نرمال‌شده) | ۸ | ۵ دقیقه |
| `POST /api/auth/verify` | IP | ۲۰ | ۵ دقیقه |
| `POST /api/auth/otp` | شماره همراه | ۳ | ۵ دقیقه |
| `POST /api/auth/otp` | IP | ۱۰ | ۵ دقیقه |

پس از ورود موفق، شمارندهٔ نام کاربری پاک می‌شود.

---

## احراز هویت

### `POST /api/auth/verify` — ورود با نام کاربری و رمز عبور

عمومی · محدودشده با rate limit

```json
{ "username": "rahimi", "password": "1234" }
```

پاسخ `200`:

```json
{
  "ok": true,
  "data": {
    "user": {
      "id": "boss",
      "name": "مهندس رحیمی",
      "roleTitle": "رئیس",
      "userRole": "boss",
      "username": "rahimi",
      "phone": "09120000000",
      "color": "#3b82f6",
      "photo": null,
      "outOfOffice": false,
      "isActive": true
    }
  }
}
```

پاسخ خطا: `401` با پیام یکسان «نام کاربری یا رمز عبور نادرست است» (برای جلوگیری از
افشای وجود کاربر). `429` پس از عبور از حد تلاش.

### `GET /api/auth/me` — کاربر جاری

عمومی (بدون ورود `null` برمی‌گرداند)

```json
{ "ok": true, "data": { "user": null } }
```

### `POST /api/auth/logout` — پایان نشست

```json
{ "ok": true, "data": { "loggedOut": true } }
```

### `POST /api/auth/otp` — درخواست کد یکبارمصرف (فاز بعدی)

```json
{ "phone": "09123456789" }
```

پاسخ: `{ "ok": true, "data": { "sent": false, "devCode": "12345" } }`
— `devCode` فقط در محیط توسعه برگردانده می‌شود.

---

## کاربران

### `GET /api/users`

واردشده. فهرست کاربران فعال. برای `boss`/`secretary` فیلدهای `phone`/`username`/`isActive`
هم برمی‌گردد؛ برای سایر نقش‌ها فقط شکل عمومی.

پارامترهای query: `includeInactive=true|false` · `userRole=boss|director|expert|secretary`

```json
{
  "ok": true,
  "data": {
    "users": [
      {
        "id": "dg",
        "name": "دکتر کریمی",
        "roleTitle": "مدیرکل",
        "userRole": "director",
        "color": "#8b5cf6",
        "photo": "/avatars/dg.png",
        "outOfOffice": false
      }
    ]
  }
}
```

### `POST /api/users` — افزودن کاربر

`boss`/`secretary`

```json
{
  "name": "سارا محمدی",
  "roleTitle": "کارشناس",
  "userRole": "expert",
  "username": "sara",
  "phone": "09121234567",
  "color": "#14b8a6",
  "password": "1234"
}
```

پاسخ `201` با `{ "ok": true, "data": { "user": { ... } } }`.
نام کاربری و شمارهٔ همراه باید یکتا باشند؛ در غیر این صورت `409`.

### `GET|PATCH|DELETE /api/users/:id`

`boss`/`secretary`. `PATCH` بدنهٔ جزئی می‌پذیرد (شامل `isActive` و `password`).
با تغییر رمز یا `isActive:false` همهٔ نشست‌های کاربر باطل می‌شود.
`DELETE` = غیرفعال‌سازی نرم (حفظ تاریخچه) + ابطال نشست‌ها.

---

## جلسات

### `GET /api/meetings`

واردشده. query: `from`, `to` (dateKey)، `ownerId`, `missionId`, `type`, `status`,
`includeCancelled=true`.

```json
{
  "ok": true,
  "data": {
    "meetings": [
      {
        "id": "mt1",
        "title": "جلسهٔ هیئت‌رئیسه",
        "dateKey": "1405-07-30",
        "start": 540,
        "end": 630,
        "type": "headship",
        "location": "اتاق جلسات معاونت",
        "locationId": "loc1",
        "bufferBefore": 15,
        "bufferAfter": 0,
        "note": "",
        "status": "scheduled",
        "cancelReason": null,
        "owners": ["boss", "me"],
        "participants": [{ "personId": "dg", "status": "pending" }],
        "checklist": [{ "id": "ck1", "text": "آماده‌سازی پروژکتور", "done": false }],
        "requiredParticipants": [],
        "createdAt": 1761153000000
      }
    ]
  }
}
```

> **رازداری:** فیلد `note` یادداشت محرمانهٔ مسئول دفتر است و **فقط برای `boss`/`secretary`**
> مقدار می‌گیرد؛ برای سایر نقش‌ها همیشه رشتهٔ خالی `""` است. همین قاعده در `PATCH`
> نیز اعمال می‌شود (نقش‌های غیرمجاز نمی‌توانند آن را بازنویسی کنند).

### `POST /api/meetings` — ثبت جلسه

واردشده. `201` برمی‌گرداند.

```json
{
  "title": "جلسهٔ هماهنگی",
  "date": "1405-07-30",
  "start": 960,
  "end": 1020,
  "type": "internal",
  "location": "اتاق جلسات معاونت",
  "bufferBefore": 15,
  "bufferAfter": 0,
  "note": "",
  "owners": ["boss", "me"],
  "participants": [{ "userId": "dg", "status": "pending" }],
  "checklist": [{ "text": "آماده‌سازی", "isDone": false }],
  "required": [],
  "recurrence": null
}
```

خطای `400` اگر `end <= start` باشد.

### `GET|PATCH|DELETE /api/meetings/:id`

واردشده. `PATCH` بدنهٔ جزئی می‌پذیرد و مجموعه‌های وابسته (owners/participants/checklist/required)
را در صورت ارسال جایگزین می‌کند. `DELETE` = لغو نرم (`status=cancelled`) با بدنهٔ اختیاری
`{ "reason": "..." }` (حذف فیزیکی وجود ندارد).

### `POST /api/meetings/:id/response`

فقط شرکت‌کنندهٔ همان جلسه.

```json
{ "status": "accepted" }
```

مقادیر مجاز: `accepted` · `pending` · `declined`.

### `POST|PATCH|DELETE /api/meetings/:id/checklist`

واردشده.

```json
{ "text": "آماده‌سازی پروژکتور" }
```

```json
{ "itemId": "ck1", "isDone": true }
```

حذف: `DELETE /api/meetings/:id/checklist?itemId=ck1`

### `POST /api/meetings/:id/restore`

واردشده. احیای جلسهٔ لغوشده.

---

## تکالیف و مصوبات

### `GET /api/assignments`

واردشده. query: `status`, `mainDgId`, `missionId`, `includeArchived=true`.

```json
{
  "ok": true,
  "data": {
    "assignments": [
      {
        "id": "as1",
        "docType": "note",
        "letterNo": "۱۲۳/۴۵۶",
        "regDateKey": "1405-07-25",
        "title": "پیگیری مصوبهٔ شورا",
        "mainDgId": "dg",
        "ccDgIds": ["ali"],
        "importance": "urgent",
        "deadlineDateKey": "1405-08-05",
        "deadlineMin": 720,
        "expectedAction": "بررسی و اعلام نتیجه",
        "progress": 40,
        "lastAction": "بررسی اولیه انجام شد",
        "status": "active",
        "missionId": null,
        "remindersSent": 0,
        "createdAt": 1761153000000,
        "updatedAt": 1761153000000
      }
    ]
  }
}
```

### `POST /api/assignments` — ثبت و ابلاغ دستور

واردشده. `201`.

```json
{
  "docType": "note",
  "letterNo": "۱۲۳/۴۵۶",
  "regDate": "1405-07-25",
  "title": "پیگیری مصوبهٔ شورا",
  "mainDgId": "dg",
  "cc": ["ali"],
  "importance": "urgent",
  "deadlineDate": "1405-08-05",
  "deadlineMin": 720,
  "expectedAction": "بررسی و اعلام نتیجه",
  "followUpDate": "1405-07-28",
  "followUpLabel": "پاسخ تا ۱۴۰۵-۰۷-۲۸",
  "docContext": "شورای اداری"
}
```

### `GET /api/assignments/:id`

واردشده. جزئیات + تاریخچهٔ رویدادها.

```json
{
  "ok": true,
  "data": {
    "assignment": { "...": "مانند فهرست" },
    "events": [
      {
        "id": "ev1",
        "action": "progress",
        "detail": "پیشرفت ۴۰٪ — بررسی اولیه انجام شد",
        "at": 1761153000000,
        "actorId": "dg",
        "actorName": "دکتر کریمی",
        "actorRoleTitle": "مدیرکل"
      }
    ]
  }
}
```

### `PATCH /api/assignments/:id`

**فقط `boss`/`secretary`** (اقدام دبیرخانه). بدنهٔ جزئی؛ فقط فیلدهای ارسالی تغییر می‌کنند.

### `POST /api/assignments/:id/progress`

مجری (`mainDgId`) یا رونوشت (`cc`) یا `boss`/`secretary`.

```json
{ "progress": 60, "lastAction": "مکاتبه با واحد فنی" }
```

رسیدن به `progress: 100` وضعیت را خودکار به `awaiting_closure` می‌برد.

### `POST|PATCH /api/assignments/:id/extension`

- `POST` (مجری/رونوشت): `{ "newDate": "1405-08-12", "newMin": 720, "reason": "..." }`
- `PATCH` (رئیس/دفتر): `{ "approve": true }`

### `POST|PATCH /api/assignments/:id/closure`

- `POST` (مجری/رونوشت): بدنهٔ خالی — اعلام پایان اقدام.
- `PATCH` (رئیس/دفتر): `{ "approve": true }` برای بایگانی یا
  `{ "approve": false, "defectNote": "شرح نقص" }` برای بازگرداندن.

### `POST /api/assignments/:id/terminate` · `POST /api/assignments/:id/reopen` · `POST /api/assignments/:id/reminder`

همه **فقط `boss`/`secretary`**. بدون بدنه.

### `PATCH /api/assignments/:id/mission`

مجری/رونوشت یا رئیس/دفتر.

```json
{ "missionId": "ms1" }
```

`{ "missionId": null }` پیوند را باز می‌کند.

---

## ماموریت‌ها

### `GET /api/missions`

واردشده. query: `includeClosed=true`.

```json
{
  "ok": true,
  "data": {
    "missions": [
      {
        "id": "ms1",
        "title": "سفر استانی اردبیل",
        "destination": "اردبیل",
        "startDateKey": "1405-07-28",
        "endDateKey": "1405-07-30",
        "note": "",
        "closed": false,
        "createdAt": 1761153000000
      }
    ]
  }
}
```

### `POST /api/missions`

واردشده. `201`.

```json
{
  "title": "سفر استانی اردبیل",
  "destination": "اردبیل",
  "startDate": "1405-07-28",
  "endDate": "1405-07-30",
  "note": ""
}
```

خطای `400` اگر `endDate < startDate` باشد.

### `GET|PATCH|DELETE /api/missions/:id`

واردشده. `GET` جزئیات + `links` (جلسات و تکالیف پیوندخورده). `PATCH` شامل
`isClosed` برای بستن/بازکردن. `DELETE` حذف می‌کند و پیوندها `SetNull` می‌شوند
(برای حفظ تاریخچه، «بستن» ترجیح دارد).

---

## مکان‌ها و اتاق‌ها

### `GET /api/locations`

واردشده. query: `includeInactive=true`, `kind=room|hall|external|online|other`.
`meetingCount` فقط برای `boss`/`secretary` محاسبه می‌شود.

```json
{
  "ok": true,
  "data": {
    "locations": [
      {
        "id": "loc1",
        "name": "اتاق جلسات معاونت",
        "kind": "room",
        "capacity": 12,
        "isActive": true,
        "sort": 0,
        "createdAt": 1761153000000,
        "meetingCount": 4
      }
    ]
  }
}
```

### `POST /api/locations`

`boss`/`secretary`. `201`. نام باید یکتا باشد (وگرنه `409`).

```json
{ "name": "سالن اجتماعات", "kind": "hall", "capacity": 80, "sort": 1 }
```

### `GET|PATCH|DELETE /api/locations/:id`

`boss`/`secretary`. `PATCH` بدنهٔ جزئی؛ `{ "isActive": true }` تنها برای فعال‌سازی مجدد.
`DELETE` = غیرفعال‌سازی نرم.

---

## اعلان‌ها

### `GET /api/notifs`

واردشده. query: `unreadOnly=true`, `limit` (حداکثر ۵۰۰، پیش‌فرض ۱۰۰).

```json
{
  "ok": true,
  "data": {
    "notifs": [
      {
        "id": "n1",
        "kind": "reminder",
        "title": "تذکر پیگیری",
        "body": "تذکر پیگیری «...» ارسال شد.",
        "at": 1761153000000,
        "read": false
      }
    ]
  }
}
```

### `POST /api/notifs` — ثبت اعلان سراسری

`boss`/`secretary`. `201`.

```json
{ "kind": "info", "title": "اطلاعیه", "body": "جلسهٔ فردا لغو شد." }
```

### `POST /api/notifs/read`

واردشده. یکی از دو شکل:

```json
{ "all": true }
```

```json
{ "ids": ["n1", "n2"] }
```

پاسخ: `{ "ok": true, "data": { "marked": 2 } }`

---

## تنظیمات دفتر

### `GET /api/settings`

واردشده.

```json
{
  "ok": true,
  "data": {
    "settings": {
      "workDays": [0, 1, 2, 3],
      "workStart": 480,
      "workEnd": 900,
      "specialAlert": true,
      "theme": "dark",
      "autoSync": true
    }
  }
}
```

### `PATCH /api/settings`

`boss`/`secretary`. بدنهٔ جزئی با همان کلیدها (مثل `{ "theme": "light" }`).

---

## آمار و گزارش‌ها

### `GET /api/stats`

`boss`/`secretary`.

```json
{
  "ok": true,
  "data": {
    "assignments": {
      "total": 12,
      "active": 5,
      "awaitingExt": 1,
      "awaitingClosure": 2,
      "archived": 4,
      "overdue": 1,
      "dueSoon": 2,
      "byImportance": { "normal": 6, "urgent": 4, "critical": 2 },
      "onTimeRate": 83,
      "avgDelayDays": 1.2
    },
    "meetings": {
      "total": 13,
      "scheduled": 12,
      "cancelled": 1,
      "upcoming": 7,
      "today": 3,
      "byType": [{ "type": "internal", "count": 5 }]
    },
    "workload": [
      {
        "userId": "dg",
        "name": "دکتر کریمی",
        "roleTitle": "مدیرکل",
        "active": 3,
        "overdue": 1,
        "archived": 2
      }
    ],
    "generatedAt": 1761153000000,
    "todayKey": "1405-07-30"
  }
}
```

---

## ماتریس دسترسی (خلاصه)

| عملیات | boss | secretary | director | expert |
|---|---|---|---|---|
| ورود / خروج / me | ✅ | ✅ | ✅ | ✅ |
| مشاهدهٔ جلسات، تکالیف، ماموریت‌ها، مکان‌ها، اعلان‌ها | ✅ | ✅ | ✅ | ✅ |
| مشاهدهٔ یادداشت محرمانهٔ جلسه | ✅ | ✅ | ❌ | ❌ |
| ثبت/ویرایش/لغو جلسه و چک‌لیست | ✅ | ✅ | ✅ | ✅ |
| ثبت تکلیف | ✅ | ✅ | ✅ | ✅ |
| ویرایش فیلدهای تکلیف (`PATCH`) | ✅ | ✅ | ❌ | ❌ |
| ثبت پیشرفت/تمدید/اعلام پایان | ✅ | ✅ | مجری/رونوشت | مجری/رونوشت |
| تصمیم تمدید/اختتام/خاتمه/بازگشایی/تذکر | ✅ | ✅ | ❌ | ❌ |
| مدیریت کاربران و مکان‌ها | ✅ | ✅ | ❌ | ❌ |
| تنظیمات دفتر و آمار | ✅ | ✅ | ❌ | ❌ |
| اعلان سراسری | ✅ | ✅ | ❌ | ❌ |
