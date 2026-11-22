import { z } from "zod";

/** انتشار نسخهٔ جدید اپ موبایل — از تب «تنظیمات» پنل مدیریت (مجوز settings.manage) */
export const appReleasePublishSchema = z.object({
  /** نسخهٔ جدید — semver سه‌جزئی، هم‌ارز versionName در android/app/build.gradle */
  version: z.string().trim().regex(/^\d+\.\d+\.\d+$/, "قالب نسخه: سه عدد با نقطه (مثال: 1.9.0)").max(20),
  /** حداقل نسخهٔ مجاز — نصب‌شدهٔ قدیمی‌تر از این، بلاک اجباری می‌شود */
  minVersion: z.string().trim().regex(/^\d+\.\d+\.\d+$/, "قالب نسخه: سه عدد با نقطه (مثال: 1.8.0)").max(20),
  /** لینک مستقیم دانلود APK — باید https باشد (cleartext در اپ بسته است) */
  apkUrl: z
    .string()
    .trim()
    .url("لینک معتبر وارد کنید")
    .max(500)
    .refine((u) => u.startsWith("https://"), "لینک دانلود باید https باشد"),
  /** شرح تغییرات — در کارت به‌روزرسانی نمایش داده می‌شود */
  notes: z.string().trim().max(4000).default(""),
  /** اجبار کامل: هر نسخهٔ قدیمی‌تر از نسخهٔ جدید هم بلاک می‌شود */
  force: z.boolean().default(true),
});
export type AppReleasePublishInput = z.infer<typeof appReleasePublishSchema>;
