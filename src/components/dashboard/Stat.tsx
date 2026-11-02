"use client";

// سلول آمار (تک‌ردیفی، بدون آیکون) — میزکار

export function Stat({
  label,
  value,
  tone,
  pulse,
  className,
}: {
  label: string;
  value: string;
  tone?: string;
  pulse?: boolean;
  className?: string;
}) {
  return (
    <div className={"flex flex-col items-center gap-0.5 px-2 py-2.5 text-center " + (className ?? "")}>
      <span className="num flex items-center gap-1.5 text-[17px] font-extrabold leading-5" style={tone ? { color: tone } : undefined}>
        {pulse && <span className="pulse-dot h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: tone }} />}
        <span className="truncate">{value}</span>
      </span>
      <span className="truncate text-[12px] font-bold text-cmuted">{label}</span>
    </div>
  );
}
