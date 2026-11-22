"use client";

import { useCallback, useState } from "react";
import { Check } from "lucide-react";
import { toast } from "sonner";
import { createMeetingTemplate, updateMeetingTemplate, type MeetingTemplate } from "@/lib/endpoints";
import { useMe, usePeople } from "@/hooks/use-people";
import { isAdminRole } from "@/lib/store";
import { Sheet, TimePickerSheet } from "@/components/app/Pickers";
import { EMPTY_FORM, TemplateFormFields, type TemplateFormState } from "./TemplateFormFields";
import { TemplatePeoplePicker } from "./TemplatePeoplePicker";

/** ویرایش‌گر الگو — فیلدهای قابل استفادهٔ مجدد؛ اعضا از فهرست کاربران فعال چیده می‌شوند */
export function TemplateEditorSheet({
  template,
  onClose,
  onSaved,
}: {
  template: MeetingTemplate | null;
  onClose: () => void;
  onSaved: (t: MeetingTemplate, isNew: boolean) => void;
}) {
  const people = usePeople();
  const me = useMe();
  const canManage = isAdminRole(me) || template?.createdById === me?.id;
  const isNew = !template;
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState<TemplateFormState>(() =>
    template
      ? {
          name: template.name,
          title: template.title,
          type: template.type,
          start: template.start,
          end: template.end,
          location: template.location,
          agenda: template.agenda ?? "",
          mealEnabled: Boolean(template.mealEnabled),
          mealType: template.mealType ?? null,
          term: template.term ?? "",
          courseName: template.courseName ?? "",
          participants: (template.participants ?? []).map((p) => ({
            userId: p.userId,
            ...(p.role ? { role: p.role } : {}),
          })),
        }
      : EMPTY_FORM,
  );
  const [timePick, setTimePick] = useState<"start" | "end" | null>(null);
  const [peopleOpen, setPeopleOpen] = useState(false);
  const set = <K extends keyof TemplateFormState>(k: K, v: TemplateFormState[K]) => setForm((f) => ({ ...f, [k]: v }));

  const isTeaching = form.type.endsWith("teaching");
  const timeError = form.end <= form.start;
  const nameOk = form.name.trim().length >= 2;
  const titleOk = form.title.trim().length >= 2;
  const locationOk = form.location.trim().length >= 1;
  const canSave = nameOk && titleOk && locationOk && !timeError && !busy;

  const save = async () => {
    if (!canSave) return;
    setBusy(true);
    try {
      const payload = {
        name: form.name.trim(),
        title: form.title.trim(),
        type: form.type,
        start: form.start,
        end: form.end,
        location: form.location.trim(),
        agenda: form.agenda.trim() || null,
        mealEnabled: form.mealEnabled,
        mealType: form.mealEnabled ? (form.mealType ?? "other") : null,
        mealNotes: null,
        term: isTeaching && form.term.trim() ? form.term.trim() : null,
        courseName: isTeaching && form.courseName.trim() ? form.courseName.trim() : null,
        participants: form.participants,
        guests: template?.guests ?? [],
        organizerUnitId: template?.organizerUnitId ?? null,
        hostUnitId: template?.hostUnitId ?? null,
        relatedUnitIds: template?.relatedUnitIds ?? [],
      };
      const saved = isNew ? await createMeetingTemplate(payload) : await updateMeetingTemplate(template!.id, payload);
      toast.success(isNew ? `الگوی «${saved.name}» ساخته شد` : `الگوی «${saved.name}» به‌روزرسانی شد`);
      onSaved(saved, isNew);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "ذخیرهٔ الگو ناموفق بود");
    } finally {
      setBusy(false);
    }
  };

  const personById = useCallback((id: string) => people.find((p) => p.id === id), [people]);
  const togglePerson = (id: string) =>
    setForm((f) => ({
      ...f,
      participants: f.participants.some((p) => p.userId === id)
        ? f.participants.filter((p) => p.userId !== id)
        : [...f.participants, { userId: id }],
    }));

  return (
    <>
      <Sheet open onClose={onClose} title={isNew ? "الگوی جدید" : "ویرایش الگو"}>
        <div className="space-y-3 pb-4">
          <TemplateFormFields
            form={form}
            set={set}
            isNew={isNew}
            canManage={canManage}
            isTeaching={isTeaching}
            timeError={timeError}
            nameOk={nameOk}
            setTimePick={setTimePick}
            personById={personById}
            togglePerson={togglePerson}
            setPeopleOpen={setPeopleOpen}
          />

          <div className="flex gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[48px] flex-1 rounded-xl border border-cborder bg-ccard2 text-[14.5px] font-extrabold text-csoft"
            >
              انصراف
            </button>
            <button
              type="button"
              disabled={!canSave}
              onClick={() => void save()}
              className="flex min-h-[48px] flex-[1.4] items-center justify-center gap-1.5 rounded-xl bg-cprimary text-[14.5px] font-extrabold text-white disabled:opacity-60"
              aria-busy={busy}
            >
              <Check size={15} aria-hidden />
              {busy ? "در حال ذخیره…" : isNew ? "ساخت الگو" : "ذخیرهٔ تغییرات"}
            </button>
          </div>
        </div>
      </Sheet>

      {/* انتخاب اعضا */}
      {peopleOpen && (
        <TemplatePeoplePicker people={people} form={form} togglePerson={togglePerson} setPeopleOpen={setPeopleOpen} />
      )}

      <TimePickerSheet
        open={timePick === "start"}
        onClose={() => setTimePick(null)}
        value={form.start}
        onChange={(min) => set("start", min)}
      />
      <TimePickerSheet
        open={timePick === "end"}
        onClose={() => setTimePick(null)}
        value={form.end}
        onChange={(min) => set("end", min)}
      />
    </>
  );
}
