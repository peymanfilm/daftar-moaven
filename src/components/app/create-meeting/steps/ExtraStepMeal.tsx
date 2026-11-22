"use client";

// بخش «پذیرایی و وعدهٔ غذایی» ExtraStep — از ExtraStep.tsx جدا شده (کد verbatim منتقل شده است)
import { Coffee } from "lucide-react";
import { MEAL_TYPE_LABEL } from "@/lib/sms-templates";
import type { MealType } from "@/lib/types";
import { Switch } from "@/components/shared/Switch";
import { Choice } from "../ui/Choice";
import type { WizardCtl } from "../useCreateMeeting";
import { Collapsible } from "./primitives";

export function ExtraStepMeal({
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
      {/* پذیرایی — گروه بازشونده */}
      <Collapsible
        icon={Coffee}
        title="پذیرایی و وعدهٔ غذایی"
        summary={c.mealEnabled ? MEAL_TYPE_LABEL[c.mealType] : undefined}
        open={openGroups.meal}
        onToggle={() => toggleGroup("meal")}
      >
        <div className="flex items-center justify-between rounded-xl border border-cborder bg-ccard2 px-3 py-2.5">
          <span className="text-[13px] font-bold text-csoft">همراه با پذیرایی/وعدهٔ غذایی</span>
          <Switch checked={c.mealEnabled} onChange={c.setMealEnabled} />
        </div>
        {c.mealEnabled && (
          <div className="mt-2.5 space-y-2.5">
            <div className="flex flex-wrap gap-2">
              {(Object.keys(MEAL_TYPE_LABEL) as MealType[]).map((mt) => (
                <Choice key={mt} selected={c.mealType === mt} onClick={() => c.setMealType(mt)}>
                  {MEAL_TYPE_LABEL[mt]}
                </Choice>
              ))}
            </div>
            <input
              value={c.mealNotes}
              onChange={(e) => c.setMealNotes(e.target.value)}
              placeholder="توضیحات پذیرایی (اختیاری)"
              className="w-full rounded-xl border border-cborder bg-ccard2 px-3 py-2.5 text-[13.5px] font-semibold outline-none placeholder:font-medium placeholder:text-cmuted focus:border-cprimary/60"
            />
          </div>
        )}
      </Collapsible>
    </>
  );
}
