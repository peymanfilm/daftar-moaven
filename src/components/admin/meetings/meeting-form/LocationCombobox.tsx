"use client";

// کمبوباکس مکان رویداد و کمک‌تابع‌های جابه‌جایی تاریخ — از MeetingFormDialog جدا شده (طرح تقسیم، ردیف ۱)
import { useEffect, useMemo, useRef, useState } from "react";
import { Check, ChevronDown, MapPin } from "lucide-react";
import type { AdminLocation } from "@/lib/admin-api";
import { dateToKey, keyToDate } from "@/lib/jalali";
import { norm } from "@/lib/persian";
import { inputClass } from "../../ui";
function shiftDays(base: Date, days: number) {
  const d = new Date(base);
  d.setDate(d.getDate() + days);
  return d;
}

/** جابه‌جایی dateKey شمسی به‌صورت امن (بدون درگیری با timezone) */
export function shiftDayKeys(baseKey: string, days: number): string {
  const d = keyToDate(baseKey);
  return dateToKey(shiftDays(d, days));
}

/**
 * کمبوباکس مکان رویداد — جایگزین input+datalist.
 * چرا: datalist مرورگرها با مقدارِ موجود (حالت ویرایش) رفتار ناسازگار دارد —
 * فهرست پیشنهاد یا باز نمی‌شود یا فقط موارد مطابق همان مقدار را نشان می‌دهد.
 * اینجا: باز کردن فهرست همیشه «همهٔ» مکان‌ها را نشان می‌دهد؛ با تایپ کردن،
 * پیشنهادها با نرمال‌سازی حروف فارسی فیلتر می‌شوند؛ تایپ آزاد هم مجاز است.
 */
export function LocationCombobox({
  value,
  onChange,
  options,
  invalid,
}: {
  value: string;
  onChange: (v: string) => void;
  options: AdminLocation[];
  invalid?: boolean;
}) {
  const [open, setOpen] = useState(false);
  // null = کاربر در این باز شدن هنوز چیزی تایپ نکرده — همهٔ گزینه‌ها نشان داده می‌شود
  const [query, setQuery] = useState<string | null>(null);
  const [active, setActive] = useState(0);
  const wrapRef = useRef<HTMLDivElement>(null);

  // بستن با کلیک بیرون — مقدار تایپ‌شده از قبل اعمال شده است، فقط فهرست بسته می‌شود
  useEffect(() => {
    if (!open) return;
    const onDocDown = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
        setQuery(null);
      }
    };
    document.addEventListener("mousedown", onDocDown);
    return () => document.removeEventListener("mousedown", onDocDown);
  }, [open]);

  const filtered = useMemo(() => {
    const q = query === null ? "" : norm(query.trim());
    if (!q) return options;
    return options.filter((o) => norm(o.name).includes(q));
  }, [options, query]);

  const openList = () => {
    setActive(0);
    setOpen(true);
  };
  const closeList = () => {
    setOpen(false);
    setQuery(null);
  };
  const select = (name: string) => {
    onChange(name);
    closeList();
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      if (!open) openList();
      else setActive((i) => Math.min(filtered.length - 1, i + 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((i) => Math.max(0, i - 1));
    } else if (e.key === "Enter" && open && filtered[active]) {
      e.preventDefault();
      select(filtered[active].name);
    } else if (e.key === "Escape" && open) {
      // فقط فهرست بسته شود — بازشدگی Esc به دیالوگ اصلی نشت نمی‌کند
      e.preventDefault();
      e.stopPropagation();
      closeList();
    }
  };

  return (
    <div ref={wrapRef} className="relative">
      <div className="relative">
        <input
          value={query ?? value}
          onChange={(e) => {
            setQuery(e.target.value);
            onChange(e.target.value);
            setActive(0);
            if (!open) setOpen(true);
          }}
          onFocus={openList}
          onKeyDown={onKeyDown}
          role="combobox"
          aria-expanded={open}
          aria-controls="meeting-location-options"
          aria-autocomplete="list"
          aria-label="نام مکان رویداد"
          aria-invalid={invalid || undefined}
          placeholder="نام مکان — آزاد (مثلاً سالن فرمانداری)"
          className={inputClass + " pe-9 " + (invalid ? "border-cdanger/60" : "")}
        />
        <button
          type="button"
          onClick={() => (open ? closeList() : openList())}
          aria-label={open ? "بستن فهرست مکان‌ها" : "نمایش فهرست مکان‌ها"}
          className="absolute top-1/2 end-2.5 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-lg text-cmuted transition-colors hover:text-ctext"
        >
          <ChevronDown size={15} className={"transition-transform " + (open ? "rotate-180" : "")} aria-hidden />
        </button>
      </div>

      {open && (
        <div
          id="meeting-location-options"
          role="listbox"
          aria-label="مکان‌های پیشنهادی"
          className="slim-scroll mt-1.5 max-h-56 space-y-0.5 overflow-y-auto rounded-xl border border-cborder bg-ccard-solid p-1.5"
        >
          {filtered.map((o, i) => {
            const selected = o.name === value.trim();
            return (
              <button
                key={o.id}
                type="button"
                role="option"
                aria-selected={selected}
                // mousedown تا پیش از blur شدن input، انتخاب ثبت شود
                onMouseDown={(e) => {
                  e.preventDefault();
                  select(o.name);
                }}
                onMouseEnter={() => setActive(i)}
                className={
                  "flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-right text-[13px] font-bold transition-colors " +
                  (i === active ? "bg-cprimary-soft text-cprimary" : "text-csoft hover:bg-ccard2")
                }
              >
                <MapPin size={13} className="shrink-0 opacity-70" aria-hidden />
                <span className="min-w-0 flex-1 truncate">{o.name}</span>
                {selected && <Check size={13} className="shrink-0" aria-hidden />}
              </button>
            );
          })}
          {filtered.length === 0 && (
            <p className="px-2.5 py-2 text-[12px] font-semibold text-cmuted">
              موردی مطابق این نام نیست — همان نام جدید ثبت می‌شود.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
