// ثابت‌های مشترک بین صفحات — رنگ/برچسب نوع رویداد و کلاس یکدست ساعت‌های progenitor

import type { DocType, Importance, MeetingType, ParticipantStatus } from "@/lib/types";
import type * as React from "react";

export const PARTICIPANT_STATUS_META: Record<ParticipantStatus, { label: string; colorVar: string }> = {
  accepted: { label: "حاضر", colorVar: "var(--success)" },
  pending: { label: "در انتظار پاسخ", colorVar: "var(--warn)" },
  declined: { label: "عذرخواهی کرده", colorVar: "var(--danger)" },
};

export const CARD_PARTICIPANT_STATUS: Record<ParticipantStatus, { label: string; color: string }> = {
  accepted: { label: "تأیید کرده", color: "var(--success)" },
  pending: { label: "در انتظار پاسخ", color: "var(--warn)" },
  declined: { label: "اعلام عدم حضور", color: "var(--danger)" },
};

import { BookOpen, GraduationCap, Building2, Send as SendIcon, User, Users, Crown } from "lucide-react";

// رنگ تختِ سازمانی هر نوع رویداد — بدون گرادیان، فقط از توکن‌های Tailwind/ globals.css
// short = برچسب «نوع» (بدون دامنه) — برای بچ کامل از meetingBadgeLabel() استفاده شود
export const TYPE_STYLE: Record<MeetingType, { bg: string; text: string; short: string }> = {
  // داخل سازمانی
  internal_teaching: { bg: "bg-cprimary", text: "text-cprimary", short: "تدریس" },
  internal_training: { bg: "bg-cprimary-soft", text: "text-cprimary", short: "بازدید" },
  internal_deputy: { bg: "bg-cprimary", text: "text-cprimary", short: "جلسه" },
  internal_external_deputy: { bg: "bg-ccard2", text: "text-csoft", short: "جلسه" },
  internal_applicant: { bg: "bg-ccard2", text: "text-ctext", short: "ملاقات" },
  internal_presidency: { bg: "bg-ccard2", text: "text-csoft", short: "ریاست" },
  // برون سازمانی
  external_teaching: { bg: "bg-cprimary", text: "text-cprimary", short: "تدریس" },
  external_training: { bg: "bg-cprimary-soft", text: "text-cprimary", short: "بازدید" },
  external_applicant: { bg: "bg-ccard2", text: "text-ctext", short: "ملاقات" },
  external_meeting: { bg: "bg-csuccess/15", text: "text-csuccess", short: "جلسه" },
};

/**
 * توکن رنگ هر نوع رویداد — منبع یگانه برای تقویم و فهرست رویدادها.
 * فقط نام توکن؛ سایه‌های ملایم با color-mix ساخته می‌شوند (بدون hex در کامپوننت).
 */
export const MEETING_TYPE_TONE: Record<MeetingType, string> = {
  internal_teaching: "--cyan",
  external_teaching: "--cyan",
  internal_training: "--indigo",
  external_training: "--indigo",
  internal_deputy: "--primary",
  internal_external_deputy: "--primary",
  // «ریاست» خنثی (اسلیت) — قرمز فقط برای هشدار (لغو/هشدار اهمیت) است نه رنگ کارت
  internal_presidency: "--slate",
  internal_applicant: "--warn",
  external_applicant: "--warn",
  external_meeting: "--success",
};

/** سه سایهٔ رنگ نوع رویداد: متن، زمینهٔ ملایم، زمینهٔ خیلی ملایم و خط */
export function meetingTone(type: MeetingType) {
  const token = MEETING_TYPE_TONE[type] ?? "--primary";
  return {
    token,
    color: `var(${token})`,
    soft: `color-mix(in srgb, var(${token}) 12%, transparent)`,
    softer: `color-mix(in srgb, var(${token}) 6%, transparent)`,
    line: `color-mix(in srgb, var(${token}) 34%, transparent)`,
  };
}

// آیکون هر نوع رویداد (فقط lucide-react — مطابق قواعد طراحی)
export const MEETING_TYPE_ICONS: Record<MeetingType, React.ComponentType<{ size?: number; strokeWidth?: number }>> = {
  // داخل سازمانی
  internal_teaching: BookOpen,
  internal_training: GraduationCap,
  internal_deputy: Building2,
  internal_external_deputy: SendIcon,
  internal_applicant: User,
  internal_presidency: Crown,
  // برون سازمانی
  external_teaching: BookOpen,
  external_training: GraduationCap,
  external_applicant: User,
  external_meeting: Users,
};

// نام کلاس‌ها/رشته‌ها برای نوع رویداد تدریس
export const CLASS_NAMES = [
  "دهم ریاضی",
  "دهم تجربی",
  "یازدهم ریاضی",
  "یازدهم تجربی",
  "دوازدهم ریاضی",
  "دوازدهم تجربی",
] as const;

// کلاس یکدست «همهٔ» ساعت‌های خط زمانی: یک سایز، یک وزن، یک ارتفاع خط، ارقام هم‌عرض
export const AXIS_TIME_CLASS = "num whitespace-nowrap text-[15px] font-extrabold leading-[19px] ltr";

// آیتم‌های اختصاصی هر نوع سند در فرم «ثبت و ارجاع دستور» — شماره/تاریخ/زمینه بسته به نوع سند فرق می‌کند
export const DOC_FIELD: Record<
  DocType,
  {
    hasNum: boolean; // آیا شماره دارد؟ (دستور شفاهی ندارد)
    numLabel: string; // برچسب شماره در شیت خلاصه و شناسنامه
    numPlaceholder: string;
    dateLabel: string; // برچسب تاریخ در شیت خلاصه و شناسنامه
    hint: string; // راهنمای زیر فیلد تاریخ
    ctxLabel?: string; // برچسب فیلد زمینه (فرستنده/محل/عنوان رویداد) — برای ابلاغیه وجود ندارد
    ctxPlaceholder?: string;
    ctxOptions?: string[]; // اگر داشته باشد، به‌جای متن آزاد گزینه‌چینی نمایش داده می‌شود
  }
> = {
  note: {
    hasNum: true,
    numLabel: "شماره نامه",
    numPlaceholder: "شماره نامه / اندیکاتور",
    dateLabel: "تاریخ وصول نامه",
    hint: "تاریخ ثبت، همان روز وصول نامه در دبیرخانه است",
    ctxLabel: "فرستنده نامه",
    ctxPlaceholder: "اداره کل / ارگان فرستنده",
  },
  verbal: {
    hasNum: false,
    numLabel: "",
    numPlaceholder: "",
    dateLabel: "تاریخ دستور",
    hint: "تاریخ و ساعت، لحظهٔ اعلام شفاهی دستور توسط رئیس است",
    ctxLabel: "محل و بستر دستور",
    ctxPlaceholder: "مثال: حاشیه رویداد صبحگاهی دفتر معاونت",
  },
  council: {
    hasNum: true,
    numLabel: "شماره مصوبه",
    numPlaceholder: "شماره مصوبه (مثال: ۱۲/شورا)",
    dateLabel: "تاریخ رویداد شورا",
    hint: "تاریخ، روز برگزاری رویدادٔ شوراست",
    ctxLabel: "عنوان رویداد",
    ctxPlaceholder: "مثال: رویداد عادی شورای پژوهش",
  },
  memo: {
    hasNum: true,
    numLabel: "شماره ابلاغیه",
    numPlaceholder: "شماره ابلاغیه",
    dateLabel: "تاریخ ابلاغ",
    hint: "تاریخ، روز صدور ابلاغیه است",
  },
};

// ---------------- تکالیف و مصوبات ----------------

// رنگ تختِ هر درجه اهمیت — soft با همان الگوی color-mix بقیهٔ فایل (٪۱۴ آلفا، بدون گرادیان)
export const IMPORTANCE_STYLE: Record<Importance, { label: string; color: string; soft: string }> = {
  normal: { label: "عادی", color: "#64748b", soft: "color-mix(in srgb, #64748b 14%, transparent)" },
  urgent: { label: "فوری", color: "#d97706", soft: "color-mix(in srgb, #d97706 14%, transparent)" },
  critical: { label: "آنی و حائز اهمیت", color: "#dc2626", soft: "color-mix(in srgb, #dc2626 14%, transparent)" },
};

// ---------------- فواصل زمانی (میلی‌ثانیه) ----------------

/** ۱۵ ثانیه — HomeScreen */
export const REFRESH_INTERVAL_FAST = 15_000;
/** ۳۰ ثانیه — اکثر صفحات (Dashboard, Status, Directors, FollowUps, ActivePane) */
export const REFRESH_INTERVAL_NORMAL = 30_000;
/** ۸۰۰ میلی‌ثانیه — timeout برای sync در SettingsScreen */
export const SYNC_TIMEOUT = 800;
/** ۱۵۰۰ میلی‌ثانیه — timeout بستن context audio در SettingsScreen */
export const AUDIO_CLOSE_TIMEOUT = 1500;
/** ۴ ثانیه — delay ریست در ReopenButton */
export const REOPEN_RESET_DELAY = 4_000;

// ---------------- محاسبات زمانی ----------------

/** تعداد دقایق در یک روز */
export const MINUTES_PER_DAY = 1440;
/** میلی‌ثانیه در یک دقیقه */
export const MS_PER_MINUTE = 60_000;

// ---------------- پیشرفت تکلیف ----------------

/** حداکثر درصد پیشرفت */
export const PROGRESS_MAX = 100;
/** گام افزایش/کاهش پیشرفت */
export const PROGRESS_STEP = 10;

// ---------------- صوت (هرتز) ----------------

/** نت A5 — ۸۸۰ هرتز */
export const NOTE_A5 = 880;
/** نت D6 — ۱۱۷۴.۶۶ هرتز */
export const NOTE_D6 = 1174.66;
/** نت G6 — ۱۵۶۷.۹۸ هرتز */
export const NOTE_G6 = 1567.98;
/** فاصله زمانی بین نت‌ها (ثانیه) */
export const AUDIO_NOTE_INTERVAL = 0.16;
/** مدت هر نت (ثانیه) */
export const AUDIO_NOTE_DURATION = 0.3;
/** زمان attack برای envelope صوتی (ثانیه) */
export const AUDIO_NOTE_ATTACK = 0.03;
/** مدت کل هر نوت شامل fade (ثانیه) */
export const AUDIO_NOTE_TOTAL = 0.32;
