// ساخت آیکون‌های اعلان اندروید
//
// اعلان‌های اندروید دو آیکون دارند:
//   ۱) آیکون کوچک نوار وضعیت (smallIcon) — باید تک‌رنگ و شفاف باشد؛ اگر نباشد
//      اندروید یک آیکون عمومی و زشت نشان می‌دهد.
//   ۲) آیکون بزرگ (largeIcon) — لوگوی رنگی برنامه که در سمت راست اعلان دیده می‌شود.
//
// این اسکریپت هر دو را در android/app/src/main/res/drawable می‌سازد.
// اگر پلتفرم اندروید ساخته نشده باشد (مثلاً روی سرور وب) بی‌صدا رد می‌شود.

import { copyFileSync, existsSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const root = process.cwd();
const res = join(root, "android", "app", "src", "main", "res");

if (!existsSync(res)) {
  console.log("[android-notification-icon] پلتفرم اندروید وجود ندارد — رد شد.");
  process.exit(0);
}

const drawable = join(res, "drawable");
mkdirSync(drawable, { recursive: true });

// لوگوی کارساز (میلهٔ K + تیک) به‌صورت تک‌رنگ سفید روی پس‌زمینهٔ شفاف
const smallIcon = `<?xml version="1.0" encoding="utf-8"?>
<!-- آیکون تک‌رنگ اعلان — از public/icon.svg مشتق شده است -->
<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="24dp"
    android:height="24dp"
    android:viewportWidth="24"
    android:viewportHeight="24">
    <group
        android:scaleX="0.0781"
        android:scaleY="0.0781"
        android:translateX="2.2"
        android:translateY="3.2">
        <path
            android:pathData="M200,52 L132,140 Q128,172 154,172 L62,172"
            android:strokeColor="#FFFFFFFF"
            android:strokeWidth="34"
            android:strokeLineCap="round"
            android:strokeLineJoin="round" />
        <path
            android:pathData="M50,114 L58,126 L78,98"
            android:strokeColor="#FFFFFFFF"
            android:strokeWidth="30"
            android:strokeLineCap="round"
            android:strokeLineJoin="round" />
    </group>
</vector>
`;

writeFileSync(join(drawable, "ic_stat_karsaz.xml"), smallIcon, "utf8");

const largeSrc = join(root, "public", "icon-512.png");
if (existsSync(largeSrc)) {
  copyFileSync(largeSrc, join(drawable, "ic_large_karsaz.png"));
}

console.log("[android-notification-icon] آیکون‌های اعلان ساخته شد: ic_stat_karsaz، ic_large_karsaz");
