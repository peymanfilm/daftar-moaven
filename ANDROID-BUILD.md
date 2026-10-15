# راهنمای ساخت خروجی اندروید (APK) و انتشار در کافه‌بازار و مایکت

این اپلیکیشن به‌صورت «وب‌اپ موبایل‌فرست» ساخته شده و با روش استاندارد **Capacitor (TWA/WebView)** به یک اپ اندروید بومی تبدیل می‌شود. این همان روشی است که بسیاری از اپ‌های سازمانی ایرانی برای انتشار در کافه‌بازار و مایکت استفاده می‌کنند؛ فایل خروجی یک APK واقعی اندروید است (نه لینک وب).

---

## گام ۰ — پیش‌نیازها (روی سیستم خودتان)

- **Node.js 20+** و **npm**
- **Android Studio** (برای SDK، Build-Tools و شبیه‌ساز) — `platform-tools` و `SDK 34` حتماً نصب باشد
- **JDK 17** (همراه Android Studio نصب می‌شود)

## گام ۱ — نصب Capacitor در همین پروژه

```bash
npm install @capacitor/core @capacitor/cli @capacitor/android
npx cap init   # اگر capacitor.config.ts موجود است، این مرحله لازم نیست
```

فایل `capacitor.config.ts` از قبل در ریشه پروژه آماده است:

- `appId: ir.deputyship.executivetime` (شناسه یکتا؛ اگر صاحب دامنه هستید می‌توانید تغییر دهید)
- `appName: زمان مدیران`
- `webDir: out` (خروجی استاتیک Next.js)

## گام ۲ — ساخت نسخه استاتیک وب

برای WebView نیازی به سرور Node نیست؛ خروجی استاتیک بسازید:

```bash
npm run build:static
```

(اسکریپت `build:static` در `package.json` تنظیم شده: `next build` با `output: export`)

## گام ۳ — افزودن پلتفرم اندروید و ساخت APK

```bash
npx cap add android
npx cap sync
npx cap open android
```

در Android Studio:

1. منوی **Build → Build Bundle(s)/APK(s) → Build APK(s)**
2. فایل خروجی در `android/app/build/outputs/apk/debug/app-debug.apk` ساخته می‌شود
3. برای نسخه نهایی (امضاشده): **Build → Generate Signed Bundle / APK → APK**
   - یک **Keystore** بسازید و امن نگه دارید (برای به‌روزرسانی‌های بعدی در بازار/مایکت همان امضا الزامی است)

## گام ۴ — آیکون‌ها و اسپلش

```bash
npm install -D @capacitor/assets
# فایل آیکون ۱۰۲۴×۱۰۲۴ و اسپلش ۲۷۳۲×۲۷۳۲ را در assets/ بگذارید
npx capacitor-assets generate --android
```

آیکون طرح‌نما در `public/icon.svg` موجود است (نمودار رشد + تیک، سرمه‌ای/آبی).

## گام ۵ — مجوزهای بیومتریک (اثر انگشت)

در `android/app/src/main/AndroidManifest.xml` این مجوزها را اضافه کنید تا دکمه «ورود با اثر انگشت» روی دستگاه واقعی کار کند:

```xml
<uses-permission android:name="android.permission.USE_BIOMETRIC" />
<uses-permission android:name="android.permission.USE_FINGERPRINT" />
<uses-permission android:name="android.permission.CALL_PHONE" />
<uses-permission android:name="android.permission.SEND_SMS" />
<uses-permission android:name="android.permission.POST_NOTIFICATIONS" />
```

## گام ۶ — انتشار

| مارکت | نکات |
|------|------|
| **کافه‌بازار** | پنل developer.cafebazaar.ir → «افزودن برنامه» → آپلود APK امضاشده + توضیحات فارسی + اسکرین‌شات (می‌توانید از همین ۸ صفحه طراحی استفاده کنید) |
| **مایکت** | پنل developer.myket.ir → مراحل مشابه؛ سقف حجم APK بالاتر است |
| **نصب مستقیم سازمانی** | فایل APK را می‌توانید بدون مارکت، مستقیم روی گوشی مدیران نصب کنید (فایل‌های ناشناس/موبایل بازار) |

**مهم:** برای پذیرش در هر دو مارکت، توضیح دهید که اپ فقط به شبکه داخلی سازمان متصل می‌شود و داده شخصی جمع‌آوری نمی‌کند (سیاست حریم خصوصی صفحه ساده‌ای کافی است).

## گام ۷ — اتصال به سرور واقعی

داده‌های فعلی دمو (mock) هستند و در `src/lib/data.ts` نگهداری می‌شوند. برای اتصال به سامانه سازمانی:

1. در `src/lib/store.ts` عملیات CRUD با API واقعی جایگزین شود
2. آدرس سرور را در `capacitor.config.ts → server.url` (یا متغیر محیطی) قرار دهید
3. برای احراز هویت واقعی، OTP پیامکی و بیومتریک با `/api/auth` سرور خودتان پایپ‌لاین کنید

---

## ساختار صفحات پیاده‌سازی‌شده

| # | صفحه | مسیر کد |
|---|------|---------|
| ۱ | ورود و امنیت سازمانی | `src/components/app/LoginScreen.tsx` |
| ۲ | میزکار و تقویم هوشمند | `src/components/app/DashboardScreen.tsx` |
| ۳ | ثبت و تنظیم جلسه | `src/components/app/CreateMeetingScreen.tsx` |
| ۴ | شناسنامه جلسه | `src/components/app/MeetingDetailScreen.tsx` |
| ۵ | کارتابل دعوت‌نامه‌ها | `src/components/app/InvitationsScreen.tsx` |
| ۶ | مرکز اعلان‌ها | `src/components/app/NotificationsScreen.tsx` |
| ۷ | وضعیت زنده مدیران و اتاق‌ها | `src/components/app/StatusScreen.tsx` |
| ۸ | تنظیمات دفتر | `src/components/app/SettingsScreen.tsx` |

تقویم شمسی: `src/lib/jalali.ts` — اعداد فارسی: `src/lib/format.ts` — حالت کلی: `src/lib/store.ts`
