"use client";

// بخش «مأموریت مرتبط» ExtraStep — از ExtraStep.tsx جدا شده (کد verbatim منتقل شده است)
import { MapPin, X } from "lucide-react";
import { toast } from "sonner";
import { fmtJDate } from "@/lib/jalali";
import { PickerRow } from "../ui/PickerRow";
import type { WizardCtl } from "../useCreateMeeting";
import { Collapsible } from "./primitives";

export function ExtraStepMission({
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
      {/* ماموریت مرتبط — گروه بازشونده */}
      <Collapsible
        icon={MapPin}
        title="مأموریت مرتبط"
        summary={c.selectedMission ? c.selectedMission.title : undefined}
        open={openGroups.mission}
        onToggle={() => toggleGroup("mission")}
      >
        {c.selectedMission ? (
          <div className="flex items-center gap-2 rounded-xl border border-cwarn/30 bg-cwarn/10 px-3 py-2.5">
            <div className="min-w-0 flex-1">
              <p className="truncate text-[14px] font-bold text-cwarn">{c.selectedMission.title}</p>
              <p className="num truncate text-[11.5px] text-csoft">
                {c.selectedMission.destination} — {fmtJDate(c.selectedMission.startDateKey, { withYear: false })} تا{" "}
                {fmtJDate(c.selectedMission.endDateKey, { withYear: false })}
              </p>
            </div>
            <button
              type="button"
              onClick={() => c.setMissionId("")}
              aria-label="حذف مأموریت"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-csoft transition-colors hover:bg-cdanger/10 hover:text-cdanger"
            >
              <X size={14} aria-hidden />
            </button>
          </div>
        ) : (
          <PickerRow
            icon={MapPin}
            label="پیوند به مأموریت"
            placeholder={c.missions?.length ? "انتخاب مأموریت" : "هنوز مأموریتی ثبت نشده"}
            onClick={() => (c.missions?.length ? c.setPickMission(true) : toast.info("مأموریتی ثبت نشده است"))}
            muted
          />
        )}
      </Collapsible>
    </>
  );
}
