"use client";

// کاشی سنجهٔ هفتهٔ تقویم — از CalendarTab جدا شده (طرح تقسیم، ردیف ۱۳)
/** کاشی سنجهٔ هفته — هر سنجه رنگ تأکید خودش را دارد */
export function Metric({
  label,
  value,
  token,
  icon,
  hint,
}: {
  label: string;
  value: string;
  token: string;
  icon: React.ReactNode;
  hint?: string;
}) {
  return (
    <div
      className="rounded-2xl border px-4 py-4"
      style={{
        borderColor: "var(--card-border)",
        background: "var(--card)",
      }}
    >
      <div className="flex items-center gap-1.5">
        <span style={{ color: `var(${token})` }} aria-hidden>
          {icon}
        </span>
        <span className="min-w-0 truncate text-[11.5px] font-bold text-cmuted">{label}</span>
      </div>
      <p
        className="num mt-1 text-[19px] font-black leading-none"
        style={{ color: `var(${token})` }}
      >
        {value}
      </p>
      {hint && <p className="mt-0.5 truncate text-[10.5px] font-semibold text-cmuted">{hint}</p>}
    </div>
  );
}
