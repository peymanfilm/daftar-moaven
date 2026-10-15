// داده‌های اولیه سازمانی (Seed) — نسبت به تاریخ امروز شمسی تولید می‌شود

import type { Invitation, Meeting, Mission, Notif, Person, Settings } from "./types";
import { addDaysKey, dateToKey } from "./jalali";

export const PEOPLE: Person[] = [
  { id: "boss", name: "مهندس رحیمی", role: "معاون اجرایی (رئیس)", color: "#2f7df6", photo: "/avatars/boss.jpg", kind: "boss" },
  { id: "dg", name: "دکتر کریمی", role: "مدیرکل برنامه‌ریزی", color: "#7c3aed", photo: "/avatars/dg.jpg", kind: "director" },
  { id: "ali", name: "علی رضایی", role: "مدیر پارک فناوری", color: "#0ea5e9", photo: "/avatars/ali.jpg", kind: "director" },
  { id: "maryam", name: "مریم کریمی‌نیا", role: "مدیر اداری و مالی", color: "#db2777", photo: "/avatars/maryam.jpg", kind: "director" },
  { id: "hossein", name: "حسین مرادی", role: "مدیر فناوری اطلاعات", color: "#059669", photo: "/avatars/hossein.jpg", kind: "director", outOfOffice: true },
  { id: "fateme", name: "فاطمه احمدی", role: "مدیر امور بین‌الملل", color: "#d97706", photo: "/avatars/fateme.jpg", kind: "director" },
  { id: "sara", name: "سارا محمدی", role: "کارشناس ارشد", color: "#e11d48", photo: "/avatars/sara.jpg", kind: "expert" },
  { id: "mohammad", name: "محمد کاظمی", role: "کارشناس برنامه‌ریزی", color: "#4f46e5", photo: "/avatars/mohammad.jpg", kind: "expert" },
  { id: "zahra", name: "زهرا حسینی", role: "کارشناس ارشد", color: "#0891b2", photo: "/avatars/zahra.jpg", kind: "expert" },
];

export function personById(id: string): Person {
  return PEOPLE.find((p) => p.id === id) ?? PEOPLE[0];
}

export const DEFAULT_SETTINGS: Settings = {
  workDays: [0, 1, 2, 3], // شنبه تا چهارشنبه
  workStart: 8 * 60,
  workEnd: 15 * 60,
  specialAlert: true,
  proxyApproval: true,
  theme: "dark",
  autoSync: true,
};

const now = () => Date.now();

export function seedMeetings(): Meeting[] {
  const today = dateToKey(new Date());
  const t1 = addDaysKey(today, 1);
  const t2 = addDaysKey(today, 2);
  const t3 = addDaysKey(today, 3);
  const t4 = addDaysKey(today, 4);

  const list: Meeting[] = [
    {
      id: "m1",
      title: "جلسه شورای راهبردی معاونت",
      dateKey: today,
      start: 10 * 60,
      end: 11 * 60 + 30,
      type: "internal",
      owners: ["boss", "me"],
      location: "اتاق جلسات اختصاصی معاونت",
      bufferBefore: 15,
      bufferAfter: 0,
      participants: [
        { personId: "dg", status: "accepted" },
        { personId: "ali", status: "accepted" },
        { personId: "sara", status: "accepted" },
        { personId: "mohammad", status: "pending" },
        { personId: "zahra", status: "declined" },
      ],
      checklist: [
        { id: "c1", text: "کاتالوگ پروژه‌های نیمه‌اول", done: true },
        { id: "c2", text: "پرونده ارباب‌رجوع (شرکت آرین)", done: false },
        { id: "c3", text: "فایل صورت‌جلسه قبل", done: true },
      ],
      note: "پیش از جلسه، گزارش عملکرد سه‌ماهه را برای رئیس جداگانه ارسال شود. موضوع انتقال دکتر حسینی محرمانه است و در صورت‌جلسه قید نشود.",
      createdAt: now() - 86400000 * 2,
    },
    {
      id: "m2",
      title: "هم‌اندیشی فردی با مدیرکل",
      dateKey: today,
      start: 10 * 60 + 45,
      end: 11 * 60 + 15,
      type: "urgent",
      owners: ["boss", "dg", "me"],
      location: "دفتر مدیرکل",
      bufferBefore: 10,
      bufferAfter: 10,
      participants: [
        { personId: "dg", status: "accepted" },
        { personId: "boss", status: "accepted" },
      ],
      checklist: [{ id: "c4", text: "سرفصل‌های بودجه ۱۴۰۵", done: false }],
      note: "فقط رئیس و مسئول دفتر: بحث ارتقای ساختار معاونت مطرح می‌شود.",
      createdAt: now() - 86400000,
    },
    {
      id: "m3",
      title: "اذان ظهر، اقامه نماز و استراحت",
      dateKey: today,
      start: 12 * 60 + 30,
      end: 13 * 60,
      type: "prayer",
      owners: ["boss", "dg", "me"],
      location: "نمازخانه سازمان",
      bufferBefore: 0,
      bufferAfter: 0,
      participants: [],
      checklist: [],
      note: "",
      createdAt: now() - 86400000 * 2,
    },
    {
      id: "m4",
      title: "بررسی تندرو گزارش عملکرد",
      dateKey: today,
      start: 13 * 60 + 15,
      end: 14 * 60,
      type: "internal",
      owners: ["boss", "me"],
      location: "اتاق جلسات اختصاصی معاونت",
      bufferBefore: 15,
      bufferAfter: 15,
      participants: [
        { personId: "ali", status: "accepted" },
        { personId: "mohammad", status: "accepted" },
        { personId: "fateme", status: "pending" },
      ],
      checklist: [{ id: "c5", text: "داشبورد شاخص‌ها", done: true }],
      note: "",
      createdAt: now() - 43200000,
    },
    {
      id: "m5",
      title: "ملاقات ارباب‌رجوع: هلدینگ فناوران البرز",
      dateKey: today,
      start: 14 * 60 + 30,
      end: 15 * 60 + 15,
      type: "guest",
      owners: ["boss", "me"],
      location: "سالن کنفرانس",
      bufferBefore: 15,
      bufferAfter: 0,
      participants: [
        { personId: "dg", status: "accepted" },
        { personId: "maryam", status: "accepted" },
      ],
      checklist: [
        { id: "c6", text: "کاتالوگ معاونت", done: false },
        { id: "c7", text: "چای و پذیرایی", done: false },
      ],
      note: "تاکید بر قرارداد حمایت از شرکت‌های دانش‌بنیان؛ رئیس ترجیح می‌دهد بدون عکاسی باشد.",
      createdAt: now() - 3600000,
    },
    // ---- فردا ----
    {
      id: "m6",
      title: "جلسه هم‌اندیشی بودجه سالانه",
      dateKey: t1,
      start: 9 * 60,
      end: 10 * 60 + 30,
      type: "internal",
      owners: ["boss", "me"],
      location: "اتاق جلسات اختصاصی معاونت",
      bufferBefore: 15,
      bufferAfter: 15,
      participants: [
        { personId: "dg", status: "pending" },
        { personId: "maryam", status: "accepted" },
        { personId: "mohammad", status: "accepted" },
      ],
      checklist: [{ id: "c8", text: "جدول اعتبارات پیشنهادی", done: false }],
      note: "",
      createdAt: now() - 7200000,
    },
    {
      id: "m7",
      title: "جلسه فوری با مدیرکل (محرمانه)",
      dateKey: t1,
      start: 11 * 60,
      end: 11 * 60 + 45,
      type: "urgent",
      owners: ["boss", "dg", "me"],
      location: "دفتر مدیرکل",
      bufferBefore: 10,
      bufferAfter: 10,
      participants: [{ personId: "dg", status: "accepted" }],
      checklist: [],
      note: "بدون اطلاع به سایر مدیران؛ فقط دستور رئیس.",
      createdAt: now() - 5400000,
    },
    {
      id: "m8",
      title: "ملاقات هیئت تجاری خارجی",
      dateKey: t1,
      start: 13 * 60,
      end: 14 * 60 + 30,
      type: "guest",
      owners: ["boss", "me"],
      location: "سالن کنفرانس",
      bufferBefore: 30,
      bufferAfter: 15,
      participants: [
        { personId: "fateme", status: "accepted" },
        { personId: "ali", status: "pending" },
      ],
      checklist: [{ id: "c9", text: "ترجمه هم‌زمان", done: false }],
      note: "",
      createdAt: now() - 3600000,
    },
    // ---- پس‌فردا و بقیه هفته ----
    {
      id: "m9",
      title: "بررسی پیشرفت پروژه‌های عمرانی",
      dateKey: t2,
      start: 8 * 60 + 30,
      end: 10 * 60,
      type: "internal",
      owners: ["boss", "me"],
      location: "اتاق جلسات اختصاصی معاونت",
      bufferBefore: 15,
      bufferAfter: 0,
      participants: [
        { personId: "ali", status: "accepted" },
        { personId: "hossein", status: "declined" },
        { personId: "sara", status: "pending" },
      ],
      checklist: [],
      note: "",
      createdAt: now() - 86400000,
    },
    {
      id: "m10",
      title: "هم‌اندیشی مدیران معاونت",
      dateKey: t3,
      start: 10 * 60,
      end: 12 * 60,
      type: "internal",
      owners: ["boss", "dg", "me"],
      location: "اتاق جلسات اختصاصی معاونت",
      bufferBefore: 15,
      bufferAfter: 15,
      participants: [
        { personId: "dg", status: "accepted" },
        { personId: "maryam", status: "accepted" },
        { personId: "ali", status: "accepted" },
        { personId: "fateme", status: "accepted" },
        { personId: "hossein", status: "pending" },
      ],
      checklist: [],
      note: "",
      createdAt: now() - 86400000,
    },
    // ---- جلسات ماموریت استانی (پیوند با ms1) ----
    {
      id: "m12",
      title: "دیدار با فرماندار و شورای برنامه‌ریزی استان",
      dateKey: t2,
      start: 10 * 60,
      end: 11 * 60 + 30,
      type: "guest",
      owners: ["boss", "me"],
      missionId: "ms1",
      location: "فرمانداری اردبیل",
      bufferBefore: 20,
      bufferAfter: 10,
      participants: [
        { personId: "dg", status: "accepted" },
        { personId: "fateme", status: "accepted" },
      ],
      checklist: [
        { id: "c10", text: "پرونده طرح‌های نیمه‌تمام استان", done: false },
        { id: "c11", text: "سوالات هتل و بلیت هیئت", done: true },
      ],
      note: "محور اصلی: رفع گلوگاه اعتبارات طرح‌های نیمه‌تمام.",
      createdAt: now() - 86400000,
    },
    {
      id: "m13",
      title: "بازدید از شهرک صنعتی و جلسه با سرمایه‌گذاران",
      dateKey: t3,
      start: 9 * 60,
      end: 11 * 60,
      type: "internal",
      owners: ["boss", "me"],
      missionId: "ms1",
      location: "شهرک صنعتی اردبیل",
      bufferBefore: 30,
      bufferAfter: 0,
      participants: [
        { personId: "ali", status: "accepted" },
        { personId: "fateme", status: "pending" },
      ],
      checklist: [{ id: "c12", text: "لیست سرمایه‌گذاران مرتبط", done: false }],
      note: "",
      createdAt: now() - 43200000,
    },
    {
      id: "m11",
      title: "دیدار ارباب‌رجوع: دانشگاه صنعتی شریف",
      dateKey: t4,
      start: 9 * 60 + 30,
      end: 10 * 60 + 45,
      type: "guest",
      owners: ["boss", "me"],
      location: "سالن کنفرانس",
      bufferBefore: 15,
      bufferAfter: 0,
      participants: [{ personId: "fateme", status: "accepted" }],
      checklist: [],
      note: "",
      createdAt: now() - 43200000,
    },
  ];
  return list;
}

// ---------------- ماموریت اولیه (سفر استانی) ----------------

export function seedMissions(): Mission[] {
  const today = dateToKey(new Date());
  const t2 = addDaysKey(today, 2);
  const t3 = addDaysKey(today, 3);
  return [
    {
      id: "ms1",
      title: "سفر استانی اردبیل",
      destination: "اردبیل",
      startDateKey: t2,
      endDateKey: t3,
      note: "همراهی رئیس در سفر استانی؛ هتل و بلیت قطعی است. برنامه روز دوم با تاخیر احتمالی پرواز جابه‌جا می‌شود.",
      closed: false,
      createdAt: now() - 3600000 * 20,
    },
  ];
}

export function seedInvitations(): Invitation[] {
  const today = dateToKey(new Date());
  const t1 = addDaysKey(today, 1);
  const t2 = addDaysKey(today, 2);
  return [
    {
      id: "inv1",
      title: "جلسه هم‌اندیشی بودجه سالانه",
      senderLabel: "ارسال شده توسط معاونت سازمان",
      proposerName: "مدیرکل سازمان",
      dateKey: t1,
      start: 10 * 60,
      end: 11 * 60 + 30,
      location: "اتاق جلسات هیئت‌مدیره",
      status: "pending",
      receivedAt: now() - 3600000 * 5,
    },
    {
      id: "inv2",
      title: "بررسی پیشرفت پروژه‌های عمرانی",
      senderLabel: "ارسال شده توسط معاونت برنامه‌ریزی",
      proposerName: "مدیرکل برنامه‌ریزی",
      dateKey: t2,
      start: 14 * 60 + 30,
      end: 16 * 60,
      location: "سالن کنفرانس مرکزی",
      status: "pending",
      receivedAt: now() - 3600000 * 26,
    },
    {
      id: "inv3",
      title: "جلسه ارزیابی عملکرد واحدها",
      senderLabel: "ارسال شده توسط مدیرکل",
      proposerName: "مدیرکل توسعه و مدیریت",
      dateKey: t2,
      start: 9 * 60,
      end: 10 * 60 + 15,
      location: "دفتر مدیرکل",
      status: "pending",
      receivedAt: now() - 3600000 * 50,
    },
  ];
}

export function seedNotifs(): Notif[] {
  return [
    {
      id: "n1",
      kind: "reminder",
      title: "یادآوری ۱۵ دقیقه تا شروع جلسه",
      body: "جلسه شورای راهبردی معاونت به‌زودی آغاز می‌شود.",
      at: now() - 1000 * 60 * 12,
      read: false,
    },
    {
      id: "n2",
      kind: "moved",
      title: "جلسه هم‌اندیشی بودجه سالانه جابه‌جا شد",
      body: "به ساعت ۱۱:۰۰ منتقل شد.",
      at: now() - 1000 * 60 * 45,
      read: false,
    },
    {
      id: "n3",
      kind: "invite",
      title: "دعوت‌نامه جدید از مدیرکل دریافت شد",
      body: "برای جلسه ارزیابی عملکرد واحدها.",
      at: now() - 1000 * 60 * 95,
      read: false,
    },
    {
      id: "n4",
      kind: "cancel",
      title: "لغو جلسه گروه توسعه",
      body: "به دلیل هم‌پوشانی با کمیسیون معاونت لغو شد.",
      at: now() - 1000 * 60 * 60 * 5,
      read: true,
    },
    {
      id: "n5",
      kind: "moved",
      title: "تغییر زمان جلسه با مدیرعامل",
      body: "زمان جلسه از ۱۱:۴۵ به ۱۳:۰۰ تغییر یافت.",
      at: now() - 1000 * 60 * 60 * 7,
      read: true,
    },
    {
      id: "n6",
      kind: "info",
      title: "اطلاعیه مهم اداری",
      body: "دستورالعمل جدید در سامانه جلسات بارگذاری شد.",
      at: now() - 1000 * 60 * 60 * 9,
      read: true,
    },
  ];
}
