// ثابت‌های مشترک بین صفحات — رنگ/برچسب نوع جلسه و کلاس یکدست ساعت‌های محور

import type { Importance, MeetingType } from "@/lib/types";

// رنگ تختِ سازمانی هر نوع جلسه — بدون گرادیان (روی هر دو تم با متن سفید کنتراست ≥ 4.5)
export const TYPE_STYLE: Record<MeetingType, { solid: string; short: string }> = {
  urgent: { solid: "#dc2626", short: "فوری" },
  internal: { solid: "#2563eb", short: "داخلی" },
  guest: { solid: "#0f766e", short: "میهمان" },
  prayer: { solid: "#15803d", short: "نماز" },
};

// کلاس یکدست «همهٔ» ساعت‌های خط زمانی: یک سایز، یک وزن، یک ارتفاع خط، ارقام هم‌عرض
export const AXIS_TIME_CLASS = "num whitespace-nowrap text-[12px] font-bold leading-[18px]";

// ---------------- تکالیف و مصوبات ----------------

// رنگ تختِ هر درجه اهمیت — soft با همان الگوی color-mix بقیهٔ فایل (٪۱۴ آلفا، بدون گرادیان)
export const IMPORTANCE_STYLE: Record<Importance, { label: string; color: string; soft: string }> = {
  normal: { label: "عادی", color: "#2563eb", soft: "color-mix(in srgb, #2563eb 14%, transparent)" },
  urgent: { label: "فوری", color: "#d97706", soft: "color-mix(in srgb, #d97706 14%, transparent)" },
  critical: { label: "آنی و حائز اهمیت", color: "#dc2626", soft: "color-mix(in srgb, #dc2626 14%, transparent)" },
};
