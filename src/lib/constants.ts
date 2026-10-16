// ثابت‌های مشترک بین صفحات — رنگ/برچسب نوع جلسه و کلاس یکدست ساعت‌های محور

import type { Importance, MeetingType, ParticipantStatus } from "@/lib/types";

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

// کلاس یکدست «همهٔ» ساعت‌های خط زمانی: یک سایز، یک وزن، یک ارتفاع خط، ارقام هم‌عرض
export const AXIS_TIME_CLASS = "num whitespace-nowrap text-[13px] font-extrabold leading-[19px] ltr";

// ---------------- تکالیف و مصوبات ----------------

// رنگ تختِ هر درجه اهمیت — soft با همان الگوی color-mix بقیهٔ فایل (٪۱۴ آلفا، بدون گرادیان)
export const IMPORTANCE_STYLE: Record<Importance, { label: string; color: string; soft: string }> = {
  normal: { label: "عادی", color: "#2563eb", soft: "color-mix(in srgb, #2563eb 14%, transparent)" },
  urgent: { label: "فوری", color: "#d97706", soft: "color-mix(in srgb, #d97706 14%, transparent)" },
  critical: { label: "آنی و حائز اهمیت", color: "#dc2626", soft: "color-mix(in srgb, #dc2626 14%, transparent)" },
};
