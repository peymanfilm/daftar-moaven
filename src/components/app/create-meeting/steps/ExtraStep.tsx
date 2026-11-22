"use client";

// گام ۴ — تکمیل و تنظیمات + خلاصهٔ مرور — از CreateMeetingScreen جدا شده (طرح تقسیم، ردیف ۳)
// بخش‌های مستقل این گام به کامپوننت‌های هم‌مسیر ExtraStep* منتقل شده‌اند؛
// state و handlerها همان‌جا که بودند در همین فایل می‌مانند.
import { useState } from "react";
import { usePersonLookup } from "@/hooks/use-people";
import type { WizardCtl } from "../useCreateMeeting";
import { ExtraStepReview } from "./ExtraStepReview";
import { ExtraStepTeaching } from "./ExtraStepTeaching";
import { ExtraStepRepeat } from "./ExtraStepRepeat";
import { ExtraStepMeal } from "./ExtraStepMeal";
import { ExtraStepUnits } from "./ExtraStepUnits";
import { ExtraStepMission } from "./ExtraStepMission";

export function ExtraStep({
  c,
  onGoTo,
  onSaveTemplate,
}: {
  c: WizardCtl;
  onGoTo: (i: number) => void;
  onSaveTemplate: () => void;
}) {
  // بازشوندگی گروه‌های کم‌استفاده — پیش‌فرض جمع تا فرم سبک بماند
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>(() => ({
    teaching: c.isTeaching,
    repeat: c.isRecurring,
    meal: c.mealEnabled,
    units: Boolean(c.organizerUnitId || c.hostUnitId || c.relatedUnitIds.length),
    mission: Boolean(c.missionId),
  }));
  const toggleGroup = (k: string) => setOpenGroups((o) => ({ ...o, [k]: !o[k] }));

  const personById = usePersonLookup();

  return (
    <>
      <ExtraStepReview c={c} onGoTo={onGoTo} onSaveTemplate={onSaveTemplate} personById={personById} />
      <ExtraStepTeaching c={c} />
      <ExtraStepRepeat c={c} openGroups={openGroups} toggleGroup={toggleGroup} />
      <ExtraStepMeal c={c} openGroups={openGroups} toggleGroup={toggleGroup} />
      <ExtraStepUnits c={c} openGroups={openGroups} toggleGroup={toggleGroup} />
      <ExtraStepMission c={c} openGroups={openGroups} toggleGroup={toggleGroup} />
    </>
  );
}

/** ردیف مرور نهایی — با دکمهٔ پرش به مرحلهٔ ویرایش */
