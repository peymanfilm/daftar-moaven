// مدل داده‌های سامانه مدیریت زمان مدیران

export type MeetingType = "urgent" | "internal" | "guest" | "prayer" | "teaching" | "council" | "headship";
export type CalendarOwner = string;
export type ParticipantStatus = "accepted" | "pending" | "declined";
export type InvitationStatus = "pending" | "accepted" | "rejected" | "rescheduled";

export interface Person {
  id: string;
  name: string;
  role: string;
  color: string; // رنگ آواتار
  photo?: string; // مسیر عکس (public/avatars) — اگر نبود حروف اول نام
  kind: "boss" | "director" | "expert";
  outOfOffice?: boolean;
}

export interface ChecklistItem {
  id: string;
  text: string;
  done: boolean;
}

export interface Meeting {
  id: string;
  title: string;
  dateKey: string; // 1404-07-23
  start: number; // دقیقه از نیمه‌شب
  end: number;
  type: MeetingType;
  owners: CalendarOwner[]; // در تقویم چه کسی دیده شود
  missionId?: string; // اگر جزو برنامه یک ماموریت است
  term?: string; // ترم تدریسی (مثلاً «۱۴۰۴-۲») — فقط برای نوع تدریس
  courseName?: string; // نام درس — فقط برای نوع تدریس
  className?: string; // کلاس/رشته (مثلاً «دهم ریاضی») — فقط برای نوع تدریس
  sessionNumber?: number; // شماره جلسه در ترم — فقط برای نوع تدریس
  recurring?: { // تنظیمات تکرار شونده — برای شورا، هیئت، تدریس roles
    pattern: "weekly" | "monthly";
    daysOfWeek?: number[]; // 0=شنبه ... 6=جمعه (برای weekly)
    dayOfMonth?: number; // 1..31 (برای monthly)
    endDateKey?: string; // تاریخ پایان تکرار
    occurrences?: number; // تعداد دفعات
  };
  isInvitation?: boolean; // آیا این جلسه از طریق دعوت'enregistrement شده است
  invitedBy?: string; // کسی که دعوت کرده است (مثلاً رئیس)
  requiredParticipants?: string[]; // présencе اجباری (مثلاً معاونین)
  location: string;
  bufferBefore: number;
  bufferAfter: number;
  participants: { personId: string; status: ParticipantStatus }[];
  checklist: ChecklistItem[];
  note: string; // یادداشت محرمانه
  createdAt: number;
}

export interface Invitation {
  id: string;
  title: string;
  senderLabel: string; // «ارسال شده توسط معاونت سازمان»
  proposerName: string;
  dateKey: string;
  start: number;
  end: number;
  location: string;
  status: InvitationStatus;
  receivedAt: number;
  proposedAlt?: { dateKey: string; start: number };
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
  proxyApproval: boolean;
  theme: "dark" | "light";
  autoSync: boolean;
}

// ---------------- ماموریت‌ها (سفرهای استانی و خارج از شهر) ----------------

/** ماموریت: بازه زمانی سفر؛ جلسات و تکالیف می‌توانند به آن پیوند بخورند */
export interface Mission {
  id: string;
  title: string; // مثال: «سفر استانی اردبیل»
  destination: string; // شهر / استان
  startDateKey: string;
  endDateKey: string;
  note: string;
  closed: boolean; // پایان‌یافته توسط کاربر
  createdAt: number;
}

export const MISSION_STATUS = {
  ongoing: "در حال انجام",
  upcoming: "پیش‌رو",
  past: "پایان‌یافته",
  closed: "بسته‌شده",
} as const;

export type MissionStatusKey = keyof typeof MISSION_STATUS;

// ---------------- تکالیف و مصوبات (مدیریت پیگیری دستورات) ----------------

export type DocType = "verbal" | "note" | "council" | "memo"; // دستور شفاهی / نامه / مصوبه / ابلاغیه
export type Importance = "normal" | "urgent" | "critical"; // عادی / فوری / آنی و حائز اهمیت
export type AssignmentStatus = "active" | "awaiting_ext" | "awaiting_closure" | "archived";

export interface ExtRequest {
  newDateKey: string; // تاریخ پیشنهادی جدید
  newMin: number; // دقیقه پایان مهلت پیشنهادی
  reason: string; // دلیل درخواست تمدید
  requestedAt: number; // epoch ms
}

export interface Assignment {
  id: string;
  docType: DocType;
  letterNo: string; // شماره نامه / اندیکاتور
  regDateKey: string; // تاریخ ثبت
  title: string; // موضوع کوتاه
  mainDgId: string; // مدیرکل مجری اصلی (پاسخگو) — از PEOPLE (kind==="director")
  ccDgIds: string[]; // ادارات کل همکار / رونوشت
  importance: Importance;
  deadlineDateKey: string; // تاریخ مهلت اقدام
  deadlineMin: number; // دقیقه پایان مهلت
  expectedAction: string;
  progress: number; // 0..100 گام ۱۰
  lastAction: string;
  status: AssignmentStatus;
  missionId?: string; // اگر جزو برنامه یک ماموریت است
  createdAt: number;
  updatedAt: number;
  extRequest?: ExtRequest;
  extRejectedReason?: string;
  defectNote?: string; // نقص ذکرشده هنگام رد اختتام
  remindersSent: number;
  closedDateKey?: string;
  finalApprover?: "deputy" | "office";
  delayDays?: number; // منفی=تعجیل، مثبت=تاخیر
  followUpDateKey?: string; // تاریخ معین برای پیگیری / پاسخ مورد انتظار
  followUpLabel?: string; // لیبل پیگیری (مثلاً «پاسخ تا ۱۴۰۴-۰۵-۲۰»)
  docContext?: string; // زمینهٔ اختصاصی نوع سند (فرستنده نامه / محل دستور / عنوان جلسه / صادرکننده ابلاغیه)
  orderMin?: number; // ساعت دستور شفاهی — فقط برای «دستور شفاهی»
}

/** ورودی فرم «ثبت و ارجاع دستور جدید» — بقیهٔ فیلدها در addAssignment ساخته می‌شود */
export interface NewAssignmentInput {
  docType: DocType;
  letterNo: string;
  regDateKey: string;
  title: string;
  mainDgId: string;
  ccDgIds: string[];
  importance: Importance;
  deadlineDateKey: string;
  deadlineMin: number;
  expectedAction: string;
  missionId?: string;
  followUpDateKey?: string; // تاریخ معین برای پیگیری / پاسخ مورد انتظار
  followUpLabel?: string; // لیبل پیگیری (مثلاً «پاسخ تا ۱۴۰۴-۰۵-۲۰»)
  docContext?: string; // زمینهٔ اختصاصی نوع سند (فرستنده نامه / محل دستور / عنوان جلسه / صادرکننده ابلاغیه)
  orderMin?: number; // ساعت دستور شفاهی — فقط برای «دستور شفاهی»
}

export const DOC_TYPE_LABEL: Record<DocType, string> = {
  verbal: "دستور شفاهی",
  note: "نامه",
  council: "مصوبه",
  memo: "ابلاغیه",
};

export const IMPORTANCE_LABEL: Record<Importance, string> = {
  normal: "عادی",
  urgent: "فوری",
  critical: "آنی و حائز اهمیت",
};

export const ASSIGNMENT_STATUS_LABEL: Record<AssignmentStatus, string> = {
  active: "در حال اقدام",
  awaiting_ext: "در انتظار تمدید",
  awaiting_closure: "در انتظار اختتام",
  archived: "خاتمه‌یافته و بایگانی‌شده",
};

export const LOCATIONS = [
  "اتاق جلسات اختصاصی معاونت",
  "دفتر مدیرکل",
  "سالن کنفرانس",
  "برگزاری آنلاین",
];

export const MEETING_TYPE_LABEL: Record<MeetingType, string> = {
  urgent: "فوری / محرمانه",
  internal: "جلسه داخلی",
  guest: "ملاقات ارباب‌رجوع",
  prayer: "نماز و استراحت",
  teaching: "تدریس / درس شرکتی",
  council: "شورای المصطفی",
  headship: "هیئت ریاسه",
};
