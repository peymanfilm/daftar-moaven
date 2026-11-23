"use client";

// برگه‌های انتخاب ویزارد — از CreateMeetingScreen جدا شده (بخش برگه‌های انتخاب)
import type { Dispatch, SetStateAction } from "react";
import { toast } from "sonner";
import { addDaysKey } from "@/lib/jalali";
import { JalaliDatePicker, TimePickerSheet } from "../Pickers";
import { LocationSheet } from "./sheets/LocationSheet";
import { MissionSheet } from "./sheets/MissionSheet";
import { PeopleSheet } from "./sheets/PeopleSheet";
import { GuestsSheet } from "./sheets/GuestsSheet";
import { ContactsPeopleSheet } from "./sheets/ContactsPeopleSheet";
import { TemplateSheet } from "./sheets/TemplateSheet";
import type { WizardCtl } from "./useCreateMeeting";

export function ScreenSheets({
  c,
  templateOpen,
  setTemplateOpen,
  setShowErrors,
  setStep,
}: {
  c: WizardCtl;
  templateOpen: boolean;
  setTemplateOpen: Dispatch<SetStateAction<boolean>>;
  setShowErrors: Dispatch<SetStateAction<boolean>>;
  setStep: Dispatch<SetStateAction<number>>;
}) {
  return (
    <>
      {/* ===== برگه‌های انتخاب ===== */}
      <JalaliDatePicker
        open={c.pickDate}
        onClose={() => c.setPickDate(false)}
        value={c.dateKey}
        onChange={c.setDateKey}
      />
      <TimePickerSheet
        open={c.pickStart}
        onClose={() => c.setPickStart(false)}
        value={c.start}
        onChange={c.setStart}
        showPresets={false}
      />
      <TimePickerSheet
        open={c.pickEnd}
        onClose={() => c.setPickEnd(false)}
        value={c.end}
        onChange={c.setEnd}
        showPresets={false}
      />
      <JalaliDatePicker
        open={c.pickRecurEnd}
        onClose={() => c.setPickRecurEnd(false)}
        value={c.recurEndDateKey || addDaysKey(c.dateKey, 30)}
        onChange={c.setRecurEndDateKey}
      />

      <LocationSheet open={c.pickLoc} onClose={() => c.setPickLoc(false)} value={c.location} onChange={c.setLocation} />

      <MissionSheet open={c.pickMission} onClose={() => c.setPickMission(false)} value={c.missionId} onChange={c.setMissionId} />

      <PeopleSheet
        open={c.pickPeople}
        onClose={() => c.setPickPeople(false)}
        participants={c.participants}
        setParticipants={c.setParticipants}
        requiredParticipants={c.requiredParticipants}
        setRequiredParticipants={c.setRequiredParticipants}
        dateKey={c.dateKey}
        start={c.start}
        end={c.end}
        editingId={c.editing?.id}
      />

      <GuestsSheet open={c.pickGuests} onClose={() => c.setPickGuests(false)} guests={c.guests} setGuests={c.setGuests} />

      {/* افزودن از دفترچهٔ مخاطبین — هم‌تراز با پیکر وب؛ تطبیق‌شده‌ها داخلی و بقیه مهمان */}
      <ContactsPeopleSheet
        open={c.pickContactsPeople}
        onClose={() => c.setPickContactsPeople(false)}
        participants={c.participants}
        guests={c.guests}
        onConfirm={({ users, guests: newGuests }) => {
          if (users.length > 0) {
            c.setParticipants((ps) => [...ps, ...users.filter((u) => !ps.includes(u.id)).map((u) => u.id)]);
          }
          if (newGuests.length > 0) {
            c.setGuests([...c.guests, ...newGuests.filter((g) => !c.guests.some((x) => x.name.trim() === g.name.trim()))]);
          }
          toast.success(
            users.length > 0 && newGuests.length > 0
              ? `${users.length + newGuests.length} مخاطب افزوده شد — تطبیق‌شده‌ها داخلی و بقیه مهمان`
              : users.length > 0
                ? `${users.length} حاضر داخلی از مخاطبین افزوده شد`
                : `${newGuests.length} مهمان بیرونی از مخاطبین افزوده شد`,
          );
        }}
      />

      {/* کتابخانهٔ الگوها — ثبت سریع رویدادهای پرتکرار */}
      <TemplateSheet
        open={templateOpen}
        onClose={() => setTemplateOpen(false)}
        onSelect={(t) => {
          c.applyTemplate(t);
          toast.success(`الگوی «${t.name}» اعمال شد`, {
            description: "تاریخ و ساعت اجرای جدید را در مرحلهٔ بعد تأیید کنید",
          });
          setShowErrors(false);
          setStep(1); // پرش به زمان برای تأیید تاریخ/ساعت جدید
        }}
      />
    </>
  );
}
