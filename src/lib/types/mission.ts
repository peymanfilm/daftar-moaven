// — بخشی از مدل داده‌های سامانه کارساز — جدایش دامنه‌ای (بازآرایی P3؛ فقط جابجایی)
// ماموریت‌ها (سفرهای استانی و خارج از شهر) و برنامهٔ ساعتی سفر

// ---------------- ماموریت‌ها (سفرهای استانی و خارج از شهر) ----------------

/** ماموریت: بازه زمانی سفر؛ رویدادها و تکالیف می‌توانند به آن پیوند بخورند */
export interface Mission {
  id: string;
  title: string; // مثال: «سفر استانی اردبیل»
  destination: string; // شهر / استان
  startDateKey: string;
  endDateKey: string;
  note: string;
  closed: boolean; // پایان‌یافته توسط کاربر
  createdAt: number;
  stops?: TripStop[]; // برنامه ساعتی سفر (حالت سفر) — حتی رویداد در قطار/خودرو
  companions?: string[]; // همسفران (personId از PEOPLE)
  contactFrom?: number; // پنجره دسترس‌پذیری: از ساعت (دقیقه)
  contactTo?: number; // پنجره دسترس‌پذیری: تا ساعت (دقیقه)
}

/** نوع آیتم‌های برنامه ساعتی سفر — رویداد در مسیر (ماشین/قطار) هم نوع اول‌شه */
export type TripStopKind =
  | "flight"
  | "train"
  | "car"
  | "meeting"
  | "visit"
  | "rest"
  | "checkin";

export interface TripStop {
  id: string;
  kind: TripStopKind;
  title: string;
  location?: string;
  dateKey: string; // کدام روز سفر
  startMin: number; // دقیقه از نیمه‌شب
  endMin?: number; // اختیاری — برای رویداد/بازدید طولانی
  note?: string;
}

export const TRIP_STOP_LABEL: Record<TripStopKind, string> = {
  flight: "پرواز",
  train: "قطار",
  car: "خودرو",
  meeting: "رویداد در مسیر",
  visit: "بازدید و مراسم",
  rest: "استراحت",
  checkin: "اسکان",
};

export const MISSION_STATUS = {
  ongoing: "در حال انجام",
  upcoming: "پیش‌رو",
  past: "پایان‌یافته",
  closed: "بسته‌شده",
} as const;

export type MissionStatusKey = keyof typeof MISSION_STATUS;
