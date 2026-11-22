"use client";

// نشان وضعیت چرخهٔ عمر رویداد — از MeetingDetailScreen جدا شده (طرح تقسیم، ردیف ۱۱)
import { CheckCircle2, Clock3, XCircle } from "lucide-react";
import { MEETING_STATUS_META, type ParticipantStatus } from "@/lib/types";
export const STATUS_META: Record<ParticipantStatus, { label: string; color: string; icon: React.ElementType; bg: string }> = {
  accepted: { label: "حاضر", color: "var(--success)", icon: CheckCircle2, bg: "color-mix(in srgb, var(--success) 10%, transparent)" },
  pending: { label: "منتظر پاسخ", color: "var(--warn)", icon: Clock3, bg: "color-mix(in srgb, var(--warn) 10%, transparent)" },
  declined: { label: "عذرخواهی کرده", color: "var(--danger)", icon: XCircle, bg: "color-mix(in srgb, var(--danger) 10%, transparent)" },
};

/** نشان وضعیت چرخهٔ عمر رویداد — جمع‌وجور، همیشه آیکون + متن (بدون وابستگی صرف به رنگ) */
export function LifecycleBadge({ status }: { status: "scheduled" | "done" | "cancelled" }) {
  const meta =
    status === "done"
      ? { label: MEETING_STATUS_META.done.short, color: "var(--success)", icon: CheckCircle2 }
      : status === "cancelled"
        ? { label: MEETING_STATUS_META.cancelled.short, color: "var(--danger)", icon: XCircle }
        : { label: MEETING_STATUS_META.scheduled.short, color: "var(--muted)", icon: Clock3 };
  const Icon = meta.icon;
  return (
    <span
      className="flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-extrabold"
      style={{ color: meta.color, background: `color-mix(in srgb, ${meta.color} 10%, transparent)` }}
      role="status"
    >
      <Icon size={12} aria-hidden />
      {meta.label}
    </span>
  );
}

