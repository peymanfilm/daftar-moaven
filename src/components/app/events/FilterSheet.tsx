"use client";

// پنل فیلتر پیشرفتهٔ رویدادها — Bottom Sheet حرفه‌ای مناسب موبایل
//
// اصول طراحی (UI/UX):
//  • حالت پیش‌نویس: تغییرها فقط با «اعمال فیلتر» ثبت می‌شوند — انصراف با بستن، چیزی را خراب نمی‌کند
//  • دکمه‌های «اعمال» و «پاک‌کردن» همیشه در نوار پایینِ چسبان در دسترس‌اند
//     (روی محتوا نمی‌افتند و با کیبورد/اسکرول جابه‌جا نمی‌شوند)
//  • فهرست فیلترهای فعال با حذف سریع تک‌تک، بالای پنل
//  • ارتفاع ≤ ۸۸dvh + اسکرول داخلی + ناحیهٔ امن — همهٔ گزینه‌ها در کوچک‌ترین نمایشگرها هم قابل لمس‌اند
//  • پس‌زمینه قفل می‌شود (اسکرول/کشیدن ناخواسته ممنوع)

import { useMemo, useState } from "react";
import { Filter, X } from "lucide-react";
import type { MeetingScope } from "@/lib/types";
import { CATEGORIES, type TopCategory } from "@/components/app/create-meeting/config";
import { Sheet } from "@/components/app/Pickers";

export interface EventFilterValue {
  type: "" | TopCategory;
  domain: "" | MeetingScope;
  status: "" | "scheduled" | "done";
}

export const EMPTY_EVENT_FILTER: EventFilterValue = { type: "", domain: "", status: "" };

export function countActiveFilters(f: EventFilterValue): number {
  return (f.type ? 1 : 0) + (f.domain ? 1 : 0) + (f.status ? 1 : 0);
}

/** برچسب فارسی فیلتر فعال — برای چیپ حذف سریع */
function filterLabel(key: keyof EventFilterValue, value: string): string {
  if (key === "type") return CATEGORIES.find((c) => c.key === value)?.label ?? "";
  if (key === "domain") return value === "internal" ? "درون‌سازمانی" : "برون‌سازمانی";
  if (key === "status") return value === "scheduled" ? "تنظیم‌شده" : "انجام شد";
  return "";
}

export function FilterSheet({
  onClose,
  value,
  onApply,
}: {
  /** فقط وقتی نمایش داده می‌شود mount می‌شود — پیش‌نویس همیشه از مقدار فعلی شروع می‌شود */
  onClose: () => void;
  value: EventFilterValue;
  onApply: (v: EventFilterValue) => void;
}) {
  // پیش‌نویس محلی — چون کامپوننت فقط هنگام باز بودن mount می‌شود،
  // مقدار اولیه همیشه کلون تازهٔ مقدار واقعی فعلی است
  const [draft, setDraft] = useState<EventFilterValue>(value);

  const activeCount = countActiveFilters(draft);

  const groups = useMemo(
    () => [
      {
        key: "type" as const,
        title: "نوع رویداد",
        options: CATEGORIES.map((c) => ({ value: c.key as string, label: c.label, icon: c.icon })),
      },
      {
        key: "domain" as const,
        title: "دامنه",
        options: [
          { value: "internal", label: "درون‌سازمانی" },
          { value: "external", label: "برون‌سازمانی" },
        ],
      },
      {
        key: "status" as const,
        title: "وضعیت برگزاری",
        options: [
          { value: "scheduled", label: "تنظیم‌شده" },
          { value: "done", label: "انجام شد" },
        ],
      },
    ],
    [],
  );

  const clearAll = () => {
    setDraft(EMPTY_EVENT_FILTER);
    onApply(EMPTY_EVENT_FILTER);
    onClose();
  };

  const apply = () => {
    onApply(draft);
    onClose();
  };

  return (
    <Sheet
      open
      onClose={onClose}
      title="فیلتر رویدادها"
      footer={
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={clearAll}
            disabled={activeCount === 0}
            className={
              "flex min-h-[48px] shrink-0 items-center justify-center gap-1.5 rounded-xl px-4 text-[14px] font-extrabold transition-all active:scale-[0.98] " +
              (activeCount > 0
                ? "border border-cborder bg-ccard2 text-csoft hover:border-cdanger/40 hover:text-cdanger cursor-pointer"
                : "cursor-not-allowed border border-cborder bg-ccard2 text-cmuted/60 opacity-60")
            }
            aria-label="پاک‌کردن همهٔ فیلترها"
          >
            <X size={15} aria-hidden />
            پاک‌کردن
          </button>
          <button
            type="button"
            onClick={apply}
            className="flex min-h-[48px] flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl bg-cprimary text-[15px] font-extrabold text-white transition-all active:scale-[0.98]"
            aria-label={`اعمال فیلتر${activeCount > 0 ? ` — ${activeCount} فیلتر فعال` : ""}`}
          >
            <Filter size={16} aria-hidden />
            اعمال فیلتر
            {activeCount > 0 && (
              <span className="num rounded-full bg-white/20 px-2 py-0.5 text-[12px] font-black">
                {activeCount}
              </span>
            )}
          </button>
        </div>
      }
    >
      {/* فیلترهای فعال — حذف سریع تک‌تک، پیش از رسیدن به گروه‌ها */}
      {activeCount > 0 && (
        <div className="mb-3 rounded-xl border border-cborder bg-ccard2 p-2.5">
          <p className="mb-2 text-[11.5px] font-bold text-cmuted">
            فیلترهای فعال در پیش‌نویس — با زدن ✕ حذف می‌شوند
          </p>
          <div className="flex flex-wrap gap-1.5">
            {(["type", "domain", "status"] as const)
              .filter((k) => draft[k])
              .map((k) => (
                <span
                  key={k}
                  className="flex items-center gap-1 rounded-full border border-cprimary/40 bg-cprimary-soft py-1 pl-1 pr-2.5 text-[12px] font-bold text-cprimary"
                >
                  {filterLabel(k, draft[k])}
                  <button
                    type="button"
                    onClick={() => setDraft((d) => ({ ...d, [k]: "" }))}
                    className="flex h-6 w-6 items-center justify-center rounded-full transition-colors hover:bg-cdanger/15 hover:text-cdanger"
                    aria-label={`حذف فیلتر ${filterLabel(k, draft[k])}`}
                  >
                    <X size={11} aria-hidden />
                  </button>
                </span>
              ))}
          </div>
        </div>
      )}

      <div className="space-y-4 pb-4 pt-1">
        {groups.map((g) => (
          <div key={g.key} role="radiogroup" aria-label={g.title}>
            <span className="mb-2 block text-[12.5px] font-bold text-cmuted">{g.title}</span>
            <div className="flex flex-wrap gap-2">
              <Chip
                selected={!draft[g.key]}
                onClick={() => setDraft((d) => ({ ...d, [g.key]: "" }))}
                label="همه"
              />
              {g.options.map((o) => (
                <Chip
                  key={o.value}
                  selected={draft[g.key] === o.value}
                  onClick={() => setDraft((d) => ({ ...d, [g.key]: o.value as never }))}
                  label={o.label}
                  icon={o.icon}
                />
              ))}
            </div>
          </div>
        ))}
      </div>
    </Sheet>
  );
}

/** چیپ انتخاب — هدف لمسی ≥۴۴px، تخت و هماهنگ با زبان بصری اپ */
function Chip({
  selected,
  onClick,
  label,
  icon: Icon,
}: {
  selected: boolean;
  onClick: () => void;
  label: string;
  icon?: React.ElementType;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      role="radio"
      aria-checked={selected}
      className={
        "flex shrink-0 items-center gap-1.5 rounded-full border px-4 py-2.5 text-[14px] font-bold transition-all active:scale-95 cursor-pointer min-h-[44px] " +
        (selected
          ? "border-cprimary bg-cprimary text-white"
          : "border-cborder bg-ccard2 text-csoft hover:border-cprimary/40")
      }
    >
      {Icon && <Icon size={14} aria-hidden />}
      {label}
    </button>
  );
}
