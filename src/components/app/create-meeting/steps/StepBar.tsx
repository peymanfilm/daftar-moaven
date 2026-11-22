"use client";

// نوار مراحل ویزارد و تعریف مراحل — از CreateMeetingScreen جدا شده (طرح تقسیم، ردیف ۳)
import { CalendarDays, Check, Settings2, Tag, Users } from "lucide-react";
import { toFa } from "@/lib/format";
/** مراحل ویزارد — چیدمان هم‌راستا با فرم وب */
export const STEPS = [
  { key: "type", short: "نوع", title: "نوع رویداد", icon: Tag },
  { key: "when", short: "زمان و مکان", title: "زمان و مکان", icon: CalendarDays },
  { key: "people", short: "افراد", title: "حاضرین و مهمانان", icon: Users },
  { key: "extra", short: "تکمیل", title: "تنظیمات و ثبت", icon: Settings2 },
] as const;

export function StepBar({
  step,
  stepOk,
  onGo,
  optionalIdx,
}: {
  step: number;
  stepOk: boolean[];
  onGo: (i: number) => void;
  /** مرحلهٔ اختیاری — حتی وقتی کامل نشده «مسدود» حساب نمی‌شود */
  optionalIdx?: number;
}) {
  return (
    <nav
      aria-label="مراحل ثبت رویداد"
      className="shrink-0 border-b border-cborder bg-cbg px-4 py-2.5"
    >
      <ol className="flex items-stretch">
        {STEPS.map((s, i) => {
          const active = i === step;
          // مرحلهٔ اختیاری بدون تکمیل هم «آماده» حساب می‌شود
          const done = i < step && (stepOk[i] || i === optionalIdx);
          const blocked = i > step && !stepOk.slice(0, i).every((ok, k) => ok || k === optionalIdx);
          const Icon = s.icon;
          return (
            <li key={s.key} className="flex min-w-0 flex-1 items-center">
              <button
                type="button"
                onClick={() => onGo(i)}
                aria-current={active ? "step" : undefined}
                aria-label={`${s.title}${done ? " — کامل‌شده" : ""}`}
                className={
                  "flex min-w-0 flex-1 cursor-pointer flex-col items-center gap-1 rounded-xl px-1 py-1.5 transition-colors " +
                  (active ? "bg-cprimary-soft" : "hover:bg-ccard2")
                }
              >
                <span
                  className={
                    "flex h-7 w-7 items-center justify-center rounded-full border text-[12px] font-black transition-colors " +
                    (done
                      ? "border-csuccess bg-csuccess/15 text-csuccess"
                      : active
                        ? "border-cprimary bg-cprimary text-white"
                        : "border-cborder bg-ccard2 text-cmuted")
                  }
                  aria-hidden
                >
                  {done ? <Check size={13} /> : toFa(i + 1)}
                </span>
                <span
                  className={
                    "w-full truncate text-center text-[10.5px] font-extrabold leading-4 " +
                    (active ? "text-cprimary" : done ? "text-csuccess" : "text-cmuted")
                  }
                >
                  {s.short}
                </span>
              </button>
              {/* اتصال‌دهندهٔ مراحل — نشانگر پیشرفت خطی */}
              {i < STEPS.length - 1 && (
                <span
                  className="mx-0.5 h-0.5 w-3 shrink-0 rounded-full sm:w-4"
                  style={{
                    background:
                      i < step && (stepOk[i] || i === optionalIdx)
                        ? "var(--success)"
                        : "var(--card-border)",
                  }}
                  aria-hidden
                />
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

/** بستهٔ props ویزارد برای پاس‌دادن تمیز به هر مرحله */
