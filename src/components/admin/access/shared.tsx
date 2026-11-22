"use client";

// اجزای مشترک پن‌های کنترل دسترسی — از AccessTab جدا شده (طرح تقسیم، ردیف ۲)
import {
  Briefcase,
  Building2,
  CalendarDays,
  Car,
  CheckCircle2,
  ClipboardList,
  Clock,
  Crown,
  KeyRound,
  Lock,
  MessageSquare,
  Minus,
  Settings2,
  Users,
} from "lucide-react";
import type { AccessOverview } from "@/lib/admin-api";
export const ROLE_EFFECT_HINT: Record<string, string> = {
  boss: "دید سازمانی کامل؛ ثبت و مدیریت رویداد/تکلیف برای همه؛ تصمیم تمدید؛ مدیریت دسترسی.",
  secretary: "دید سازمانی کامل؛ ثبت و مدیریت رویداد/تکلیف برای همه؛ بدون اختیار تأیید/رد تمدید.",
  director: "فقط کار خودش: رویدادهای مرتبط با خود، تکالیف اختصاص‌یافته به خود و پاسخ خودش.",
};

/**
 * شناسنامهٔ هر نقش — آیکون + جفت‌رنگ اختصاصی (رنگ معنادار نقش، نه تزئینی).
 * قاعدهٔ اسکیل «Color Only»: رنگ هرگز به‌تنهایی معنا نمی‌دهد — آیکون و متن
 * همیشه همراه رنگ می‌آیند (Crown/Briefcase/Building2 + برچسب فارسی).
 */
export const ROLE_META: Record<string, { label: string; icon: React.ElementType; color: string; soft: string }> = {
  boss: {
    label: "معاون (رئیس)",
    icon: Crown,
    color: "var(--primary)",
    soft: "var(--primary-soft)",
  },
  secretary: {
    label: "مسئول دفتر",
    icon: Briefcase,
    color: "var(--indigo)",
    soft: "color-mix(in srgb, var(--indigo) 14%, transparent)",
  },
  director: {
    label: "مدیرکل",
    icon: Building2,
    color: "var(--success)",
    soft: "color-mix(in srgb, var(--success) 14%, transparent)",
  },
};

/**
 * آیکون معنادار هر گروه مجوز — برای اسکن سریع.
 * آیکون همیشه همراه عنوان فارسی می‌آید (رنگ و شکل هرگز تنها حامل معنا نیست).
 */
export const GROUP_ICON: Record<string, React.ElementType> = {
  meetings: CalendarDays,
  assignments: ClipboardList,
  responses: MessageSquare,
  extensions: Clock,
  users: Users,
  settings: Settings2,
  missions: Car,
  access: KeyRound,
};

export type PermState = AccessOverview["matrix"][string][string];

/**
 * سوییچ تخت — هدف لمسی ۴۴×۴۴ و نام دسترس‌پذیری شامل عنوان مجوز.
 * حالت‌ها: روشن (primary)، خاموش (muted)، حفاظت‌شده (primary کم‌رنگ).
 */
export function Switch({
  on,
  disabled,
  locked,
  onChange,
  label,
}: {
  on: boolean;
  disabled?: boolean;
  locked?: boolean;
  onChange: () => void;
  label?: string;
}) {
  const stateText = locked ? "حفاظت‌شده — قابل تغییر نیست" : on ? "فعال" : "غیرفعال";
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onChange}
      role="switch"
      aria-checked={on}
      aria-label={label ? `${label} — ${stateText}` : stateText}
      className={
        "relative flex h-11 w-11 shrink-0 items-center justify-center rounded-lg outline-none transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cprimary " +
        (disabled ? "cursor-not-allowed" : "cursor-pointer")
      }
    >
      <span
        className={
          "relative flex h-5 w-9 items-center rounded-full border transition-colors " +
          (on
            ? locked
              ? "border-cprimary/30 bg-cprimary/30"
              : "border-cprimary bg-cprimary"
            : "border-cborder bg-cmuted/20")
        }
      >
        <span
          className={
            "absolute top-1/2 h-3.5 w-3.5 -translate-y-1/2 rounded-full transition-all " +
            (on ? "right-4 bg-white" : "right-0.5 bg-cmuted")
          }
        />
      </span>
    </button>
  );
}

/** برچسب وضعیت مجوز — متن + آیکون همیشه همراه رنگ */
export function PermBadge({ state }: { state: PermState }) {
  if (state.kind === "locked_on") {
    return (
      <span className="inline-flex items-center gap-1 rounded-md bg-cprimary-soft px-1.5 py-0.5 text-[11px] font-black text-cprimary">
        <Lock size={10} aria-hidden />
        حفاظت‌شده
      </span>
    );
  }
  if (state.kind === "locked_off") {
    return (
      <span className="inline-flex items-center gap-1 rounded-md bg-cdanger/12 px-1.5 py-0.5 text-[11px] font-black text-cdanger">
        <Lock size={10} aria-hidden />
        غیرمجاز
      </span>
    );
  }
  if (state.effective) {
    return (
      <span className="inline-flex items-center gap-1 rounded-md bg-csuccess/12 px-1.5 py-0.5 text-[11px] font-black text-csuccess">
        <CheckCircle2 size={10} aria-hidden />
        فعال
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-md bg-cmuted/15 px-1.5 py-0.5 text-[11px] font-bold text-cmuted">
      <Minus size={10} aria-hidden />
      خاموش
    </span>
  );
}

/** کاشی متریک کوچک در شناسنامهٔ نقش */
export function Metric({
  label,
  value,
  tone,
}: {
  label: string;
  value: string;
  tone: "success" | "muted" | "primary";
}) {
  const tones = {
    success: "text-csuccess",
    muted: "text-cmuted",
    primary: "text-cprimary",
  } as const;
  return (
    <div className="rounded-xl border border-cborder bg-ccard px-2.5 py-2">
      <p className={"num text-[16px] font-black leading-tight " + tones[tone]}>{value}</p>
      <p className="mt-0.5 text-[10.5px] font-bold text-cmuted">{label}</p>
    </div>
  );
}

// ─────────────────────────── دسترسی مؤثر (مشترک) ───────────────────────────

