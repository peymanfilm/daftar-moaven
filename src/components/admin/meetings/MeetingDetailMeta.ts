"use client";

// فراداده‌های نمایش دیالوگ جزئیات رویداد — جداشده از MeetingDetailDialog (حرکت صرف کد؛ بدون تغییر رفتار)

import { CheckCircle2, Clock3, XCircle } from "lucide-react";
import type { ParticipantStatus } from "@/lib/types";

export const STATUS_META: Record<ParticipantStatus, { label: string; color: string; icon: React.ElementType }> = {
  accepted: { label: "حاضر", color: "var(--success)", icon: CheckCircle2 },
  pending: { label: "منتظر پاسخ", color: "var(--warn)", icon: Clock3 },
  declined: { label: "عذرخواهی کرده", color: "var(--danger)", icon: XCircle },
};

export const SMS_STATUS_CLS: Record<string, string> = {
  queued: "bg-ccard2 text-cmuted",
  submitted: "bg-cprimary-soft text-cprimary",
  sent: "bg-csuccess/10 text-csuccess",
  delivered: "bg-csuccess/15 text-csuccess",
  failed: "bg-cdanger/10 text-cdanger",
  cancelled: "bg-ccard2 text-cmuted",
};

export const REMINDER_STATUS_CLS: Record<string, string> = {
  pending: "bg-cwarn/10 text-cwarn",
  sent: "bg-csuccess/10 text-csuccess",
  failed: "bg-cdanger/10 text-cdanger",
  cancelled: "bg-ccard2 text-cmuted",
};
export const REMINDER_STATUS_LABEL: Record<string, string> = {
  pending: "در انتظار ارسال",
  sent: "ارسال شد",
  failed: "ناموفق",
  cancelled: "لغوشده",
};
export const REMINDER_KIND_LABEL: Record<string, string> = {
  hours_24: "۲۴ ساعت قبل",
  night_before: "شب قبل",
  custom_minutes: "دلخواه",
};
