// ثابت‌های مشترک بین صفحات — رنگ/برچسب نوع جلسه و کلاس یکدست ساعت‌های محور

import type { DocType, Importance, MeetingType, ParticipantStatus } from "@/lib/types";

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

// رنگ تختِ سازمانی هر نوع جلسه — بدون گرادیان (روی هر دو تم با متن سفید کنتراست ≥ 4.5)
export const TYPE_STYLE: Record<MeetingType, { solid: string; short: string }> = {
  urgent: { solid: "#dc2626", short: "فوری" },
  internal: { solid: "#2563eb", short: "داخلی" },
  guest: { solid: "#0f766e", short: "میهمان" },
  prayer: { solid: "#15803d", short: "نماز" },
  teaching: { solid: "#7c3aed", short: "تدریس" },
  council: { solid: "#4f46e5", short: "شورا" },
  headship: { solid: "#be185d", short: "ریاسته" },
};

// نام کلاس‌ها/رشته‌ها برای نوع جلسه تدریس
export const CLASS_NAMES = [
  "دهم ریاضی",
  "دهم تجربی",
  "یازدهم ریاضی",
  "یازدهم تجربی",
  "دوازدهم ریاضی",
  "دوازدهم تجربی",
] as const;

// کلاس یکدست «همهٔ» ساعت‌های خط زمانی: یک سایز، یک وزن، یک ارتفاع خط، ارقام هم‌عرض
export const AXIS_TIME_CLASS = "num whitespace-nowrap text-[13px] font-extrabold leading-[19px] ltr";

// آیتم‌های اختصاصی هر نوع سند در فرم «ثبت و ارجاع دستور» — شماره/تاریخ/زمینه بسته به نوع سند فرق می‌کند
export const DOC_FIELD: Record<
  DocType,
  {
    hasNum: boolean; // آیا شماره دارد؟ (دستور شفاهی ندارد)
    numLabel: string; // برچسب شماره در شیت خلاصه و شناسنامه
    numPlaceholder: string;
    dateLabel: string; // برچسب تاریخ در شیت خلاصه و شناسنامه
    hint: string; // راهنمای زیر فیلد تاریخ
    ctxLabel?: string; // برچسب فیلد زمینه (فرستنده/محل/عنوان جلسه) — برای ابلاغیه وجود ندارد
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
    ctxPlaceholder: "مثال: حاشیه جلسه صبحگاهی دفتر معاونت",
  },
  council: {
    hasNum: true,
    numLabel: "شماره مصوبه",
    numPlaceholder: "شماره مصوبه (مثال: ۱۲/شورا)",
    dateLabel: "تاریخ جلسه شورا",
    hint: "تاریخ، روز برگزاری جلسهٔ شوراست",
    ctxLabel: "عنوان جلسه",
    ctxPlaceholder: "مثال: جلسه عادی شورای پژوهش",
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
  normal: { label: "عادی", color: "#2563eb", soft: "color-mix(in srgb, #2563eb 14%, transparent)" },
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
