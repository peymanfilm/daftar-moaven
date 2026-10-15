// مدل داده‌های سامانه مدیریت زمان مدیران

export type MeetingType = "urgent" | "internal" | "guest" | "prayer";
export type CalendarOwner = "boss" | "dg" | "me";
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
};
