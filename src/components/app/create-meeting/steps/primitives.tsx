"use client";

// ردیف مرور و بخش جمع‌شونده — از CreateMeetingScreen جدا شده (طرح تقسیم، ردیف ۳)
export function ReviewRow({
  label,
  value,
  onEdit,
  numeric,
  last,
}: {
  label: string;
  value: string;
  onEdit: () => void;
  numeric?: boolean;
  last?: boolean;
}) {
  return (
    <div
      className={
        "flex items-center gap-2 px-3 py-2 " + (last ? "" : "border-b border-cborder")
      }
      style={{ background: "var(--card-2)" }}
    >
      <span className="w-14 shrink-0 text-[11.5px] font-bold text-cmuted">{label}</span>
      <span
        className={
          "min-w-0 flex-1 truncate text-[13px] font-bold text-ctext " + (numeric ? "num" : "")
        }
      >
        {value}
      </span>
      <button
        type="button"
        onClick={onEdit}
        className="shrink-0 cursor-pointer rounded-full border border-cborder bg-ccard px-2.5 py-1 text-[11px] font-extrabold text-csoft transition-colors hover:border-cprimary/50 hover:text-cprimary"
        aria-label={`ویرایش ${label}`}
      >
        ویرایش
      </button>
    </div>
  );
}

/** گروه بازشوندهٔ تنظیمات کم‌استفاده — جمع پیش‌فرض، باز با یک لمس */
export function Collapsible({
  icon,
  title,
  summary,
  open,
  onToggle,
  children,
}: {
  icon: React.ElementType;
  title: string;
  summary?: string;
  open: boolean;
  onToggle: () => void;
  children: React.ReactNode;
}) {
  const Icon = icon;
  return (
    <section className="glass-card overflow-hidden">
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        className="flex w-full items-center gap-2.5 px-4 py-3 text-right"
      >
        <Icon size={15} className="text-cprimary" aria-hidden />
        <span className="min-w-0 flex-1">
          <span className="block text-[14.5px] font-bold text-ctext">{title}</span>
          {summary && !open && (
            <span className="mt-0.5 block truncate text-[11.5px] font-bold text-csuccess">{summary} — فعال</span>
          )}
        </span>
        <span
          className={
            "shrink-0 rounded-full px-2 py-0.5 text-[10.5px] font-extrabold " +
            (summary ? "bg-csuccess/15 text-csuccess" : "bg-ccard2 text-cmuted")
          }
        >
          {summary ? "فعال" : "اختیاری"}
        </span>
        <span
          className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-cmuted transition-transform"
          style={{ transform: open ? "rotate(180deg)" : "none" }}
          aria-hidden
        >
          <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.8">
            <path d="M2 4.5 L6 8.5 L10 4.5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </span>
      </button>
      {open && <div className="space-y-2 border-t border-cborder px-4 py-3">{children}</div>}
    </section>
  );
}
