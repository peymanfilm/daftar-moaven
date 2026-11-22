// — بخشی از مدل داده‌های سامانه کارساز — جدایش دامنه‌ای (بازآرایی P3؛ فقط جابجایی)
// اشخاص، مخاطبین، واحدهای سازمانی، اعلان‌ها و تنظیمات — مشترک وب و موبایل

/** مخاطب دفترچهٔ سازمانی — مشترک وب و موبایل */
export interface Contact {
  id: string;
  name: string;
  mobile?: string | null;
  position?: string | null;
  org?: string | null;
  notes?: string | null;
  createdAt: number;
}

/** واحد سازمانی (معاونت/ادارهٔ کل/واحد) */
export interface OrgUnit {
  id: string;
  name: string;
  isActive: boolean;
}

export interface Person {
  id: string;
  name: string;
  role: string;
  color: string; // رنگ آواتار
  photo?: string; // مسیر عکس (public/avatars) — اگر نبود حروف اول نام
  kind: "boss" | "director" | "expert" | "secretary";
  outOfOffice?: boolean;
}

export type NotifKind = "reminder" | "moved" | "invite" | "cancel" | "info" | "accepted" | "rejected";

export interface Notif {
  id: string;
  kind: NotifKind;
  title: string;
  body: string;
  at: number; // epoch ms
  read: boolean;
}

export interface Settings {
  workDays: number[]; // 0=شنبه ... 6=جمعه
  workStart: number; // دقیقه
  workEnd: number;
  specialAlert: boolean;
  theme: "dark" | "light";
  autoSync: boolean;
  sysReminders: boolean; // یادآور اعلان سیستمی اندروید — حتی وقتی اپ بسته است
  reminderLead: number; // چند دقیقه قبل از رویداد اعلان بیاید (۵/۱۰/۱۵/۳۰)
  morningDigest: boolean; // خلاصه برنامه امروز، صبح هر روز کاری
  digestMin: number; // ساعت ارسال خلاصه صبح (دقیقه از نیمه‌شب)
  autoSmsReminder: boolean; // یادآور پیامکی خودکار پیش از رویداد (تنظیم دفتر)
  autoSmsReminderLead: number; // چند دقیقه قبل از شروع (۵..۱۰۰۸۰)
  councilTitles: string[]; // عناوین جلسات پرتکرار — انتخاب سریع در ثبت مصوبه (مدیریت در تنظیمات دفتر)
}
