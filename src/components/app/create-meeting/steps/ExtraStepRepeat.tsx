"use client";

// بخش «رویداد تکرارشونده» ExtraStep — از ExtraStep.tsx جدا شده (کد verbatim منتقل شده است)
import { CalendarDays, Repeat } from "lucide-react";
import { J_WEEKDAYS, J_WEEKDAYS_SHORT, fmtJDateLong } from "@/lib/jalali";
import { Switch } from "@/components/shared/Switch";
import { Choice } from "../ui/Choice";
import { PickerRow } from "../ui/PickerRow";
import type { WizardCtl } from "../useCreateMeeting";
import { Collapsible } from "./primitives";

export function ExtraStepRepeat({
  c,
  openGroups,
  toggleGroup,
}: {
  c: WizardCtl;
  openGroups: Record<string, boolean>;
  toggleGroup: (k: string) => void;
}) {
  return (
    <>
      {/* تکرار — گروه بازشونده */}
      <Collapsible
        icon={Repeat}
        title="رویدادٔ تکرارشونده"
        summary={c.isRecurring ? c.recurSummary : undefined}
        open={openGroups.repeat}
        onToggle={() => toggleGroup("repeat")}
      >
        <div className="flex items-center justify-between rounded-xl border border-cborder bg-ccard2 px-3 py-2.5">
          <span className="text-[13px] font-bold text-csoft">فعال‌سازی تکرار هفتگی/ماهانه</span>
          <Switch checked={c.isRecurring} onChange={c.toggleRecurring} />
        </div>
        {c.isRecurring && (
          <div className="mt-2.5 space-y-3">
            <div className="grid grid-cols-2 gap-2">
              <Choice selected={c.recurPattern === "weekly"} onClick={() => c.setRecurPattern("weekly")}>
                هفتگی
              </Choice>
              <Choice selected={c.recurPattern === "monthly"} onClick={() => c.setRecurPattern("monthly")}>
                ماهانه
              </Choice>
            </div>
            {c.recurPattern === "weekly" ? (
              <div>
                <span className="mb-1.5 block text-[12px] text-cmuted">روزهای تکرار</span>
                <div className="flex justify-between gap-1">
                  {J_WEEKDAYS_SHORT.map((lbl, i) => {
                    const sel = c.recurDays.includes(i);
                    return (
                      <button
                        key={i}
                        type="button"
                        onClick={() =>
                          c.setRecurDays((prev) =>
                            prev.includes(i) ? prev.filter((x) => x !== i) : [...prev, i],
                          )
                        }
                        aria-pressed={sel}
                        aria-label={J_WEEKDAYS[i]}
                        className={
                          "flex h-11 w-11 items-center justify-center rounded-full border text-[13px] font-bold transition-colors active:scale-95 focus:outline-none focus:ring-2 focus:ring-cprimary/30 " +
                          (sel
                            ? "border-cprimary bg-cprimary text-white"
                            : "border-cborder bg-ccard2 text-csoft hover:border-cprimary/40")
                        }
                      >
                        {lbl}
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  min={1}
                  max={31}
                  value={c.recurDayOfMonth ?? ""}
                  onChange={(e) => c.setRecurDayOfMonth(e.target.value ? Number(e.target.value) : undefined)}
                  aria-label="روز ماه"
                  placeholder="۱ تا ۳۱"
                  className="num w-24 rounded-xl border border-cborder bg-ccard2 px-3 py-2.5 text-center text-[15px] font-bold outline-none placeholder:text-[12px] placeholder:font-medium placeholder:text-cmuted focus:border-cprimary/60"
                />
                <span className="text-[13px] text-csoft">روز هر ماه</span>
              </div>
            )}
            <PickerRow
              icon={CalendarDays}
              label="تاریخ پایان تکرار"
              value={c.recurEndDateKey ? fmtJDateLong(c.recurEndDateKey) : undefined}
              placeholder="بدون تاریخ پایان"
              onClick={() => c.setPickRecurEnd(true)}
              muted={!c.recurEndDateKey}
            />
            <p className="rounded-lg bg-ccard2 px-3 py-2 text-[12px] text-csoft">{c.recurSummary}</p>
          </div>
        )}
      </Collapsible>
    </>
  );
}
