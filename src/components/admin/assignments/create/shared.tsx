"use client";

// چیپ سه‌حالتهٔ مجری/رونوشت — از CreateAssignmentDialog جدا شده (طرح تقسیم، ردیف ۱۴)
import type { Candidate, RoleState } from "./doc-types";
import { Avatar } from "@/components/app/Avatar";
/**
 * چیپ سه‌حالتهٔ مجری/رونوشت — هر لمس نقش را می‌چرخاند: بدون نقش ← مجری ← رونوشت ← بدون نقش.
 * وضعیت در متن چیپ نوشته می‌شود تا رنگ تنها شاخص نباشد.
 */
export function RoleChip({
  candidate,
  state,
  onCycle,
}: {
  candidate: Candidate;
  state: RoleState;
  onCycle: () => void;
}) {
  const { label, avatarName, photo, color, preserved } = candidate;
  const cls =
    state === "exec"
      ? "border-cprimary bg-cprimary text-white"
      : state === "cc"
        ? "border-cprimary/40 bg-cprimary-soft text-cprimary"
        : preserved
          ? "border-cborder bg-ccard2 text-cmuted hover:border-cprimary/40"
          : "border-cborder bg-ccard2 text-csoft hover:border-cprimary/40";
  const text = state === "exec" ? `مجری: ${label}` : state === "cc" ? `رونوشت: ${label}` : label;
  const stateLabel = state === "exec" ? "مجری" : state === "cc" ? "رونوشت" : "بدون نقش";
  return (
    <button
      type="button"
      onClick={onCycle}
      aria-label={`${label} — نقش فعلی: ${stateLabel}؛ با لمس، نقش بعدی اعمال می‌شود`}
      title={stateLabel}
      className={
        "flex min-h-[38px] max-w-full cursor-pointer items-center gap-2 rounded-full border px-3 py-1.5 text-[12.5px] font-bold transition-colors " +
        cls
      }
    >
      <Avatar name={avatarName} color={color} src={photo ?? undefined} size={20} />
      <span className="truncate">{text}</span>
    </button>
  );
}

