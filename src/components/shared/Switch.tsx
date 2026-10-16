"use client";

// Swich چراغ‌مرقه (toggle) — RTL-محور: حالت خاموش = گوی سمت راست، روشن = حرکت به چپ
export function Switch({ checked, onChange }: { checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <button
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className={
        "relative shrink-0 rounded-full transition-colors " +
        (checked ? "bg-cprimary" : "bg-cmuted/40")
      }
      style={{ height: 26, width: 44 }}
    >
      <span
        className="absolute top-1/2 h-5 w-5 -translate-y-1/2 rounded-full bg-white transition-all"
        style={{ right: checked ? 21 : 3 }}
      />
    </button>
  );
}
