"use client";

// آواتار: اگر «عکس» موجود باشد عکس دایره‌ای، وگرنه حروف اول نام با رنگ تخت
export function Avatar({
  name,
  color,
  size = 40,
  ring,
  src,
}: {
  name: string;
  color: string;
  size?: number;
  ring?: string;
  src?: string;
}) {
  const displaySize = size <= 30 ? Math.round(size * 1.2) : size;
  if (src) {
    return (
      <div
        className="relative shrink-0 overflow-hidden rounded-full bg-ccard2 select-none"
        style={{ width: displaySize, height: displaySize, border: ring ? `2px solid ${ring}` : "none" }}
        aria-hidden
      >
        { }
        <img src={src} alt="" className="h-full w-full object-cover" draggable={false} />
      </div>
    );
  }
  const initials = name
    .replace(/^دکتر|^مهندس/, "")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0])
    .join("");
  return (
    <div
      className="relative flex shrink-0 items-center justify-center rounded-full font-bold text-white select-none"
      style={{
        width: displaySize,
        height: displaySize,
        fontSize: displaySize * 0.34,
        background: color, // رنگ تخت — بدون گرادیان و بدون سایه
        border: ring ? `2px solid ${ring}` : "none",
      }}
      aria-hidden
    >
      {initials}
    </div>
  );
}

/** تصویرسازی ساده اتاق رویدادها (جایگزین عکس، سبک و آفلاین) */
export function RoomArt({ busy, size = 64 }: { busy: boolean; size?: number }) {
  return (
    <div
      className="flex shrink-0 items-center justify-center rounded-2xl border"
      style={{
        width: size,
        height: size,
        background: busy
          ? "color-mix(in srgb, var(--danger) 12%, transparent)" /* تخت — بدون گرادیان */
          : "color-mix(in srgb, var(--success) 12%, transparent)",
        borderColor: "var(--card-border)",
      }}
      aria-hidden
    >
      <svg width={size * 0.62} height={size * 0.62} viewBox="0 0 48 48" fill="none">
        <rect x="4" y="8" width="40" height="10" rx="2" fill={busy ? "#f0474755" : "#22c55e55"} />
        <rect x="12" y="24" width="24" height="4" rx="2" fill="#8fa3bf" />
        <rect x="16" y="28" width="3" height="8" fill="#8fa3bf" />
        <rect x="29" y="28" width="3" height="8" fill="#8fa3bf" />
        <rect x="8" y="24" width="4" height="12" rx="1.5" fill="#5b7291" />
        <rect x="36" y="24" width="4" height="12" rx="1.5" fill="#5b7291" />
      </svg>
    </div>
  );
}
