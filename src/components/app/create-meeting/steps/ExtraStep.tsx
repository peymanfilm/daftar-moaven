"use client";

// گام ۴ — تکمیل و تنظیمات + خلاصهٔ مرور — از CreateMeetingScreen جدا شده (طرح تقسیم، ردیف ۳)
import { useState } from "react";
import {
  Bookmark,
  CalendarDays,
  CheckCircle2,
  Coffee,
  GraduationCap,
  MapPin,
  Network,
  Plus,
  Repeat,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { usePersonLookup } from "@/hooks/use-people";
import { meetingBadgeLabel, type MealType } from "@/lib/types";
import { MEAL_TYPE_LABEL } from "@/lib/sms-templates";
import { J_WEEKDAYS, J_WEEKDAYS_SHORT, fmtJDate, fmtJDateLong } from "@/lib/jalali";
import { fmtTime, toFa } from "@/lib/format";
import { Switch } from "@/components/shared/Switch";
import { createOrgUnit } from "@/lib/endpoints";
import { Choice } from "../ui/Choice";
import { PickerRow } from "../ui/PickerRow";
import { Section } from "../ui/Section";
import type { WizardCtl } from "../useCreateMeeting";
import { Collapsible, ReviewRow } from "./primitives";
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
      {/* ===== خلاصهٔ مرور — قابل ویرایش با پرش به مرحلهٔ مربوط ===== */}
      <Section icon={CheckCircle2} title="مرور نهایی" aside={<span className="text-[11px] text-cmuted">برای اصلاح، «ویرایش» را بزنید</span>}>
        <div className="overflow-hidden rounded-xl border border-cborder">
          <ReviewRow label="نوع" value={meetingBadgeLabel(c.meetingType)} onEdit={() => onGoTo(0)} />
          <ReviewRow label="عنوان" value={c.title.trim() || "—"} onEdit={() => onGoTo(1)} />
          <ReviewRow
            label="زمان"
            value={`${fmtJDateLong(c.dateKey)} · ${fmtTime(c.start)} تا ${fmtTime(c.end)}`}
            numeric
            onEdit={() => onGoTo(1)}
          />
          <ReviewRow label="مکان" value={c.location.trim() || "—"} onEdit={() => onGoTo(1)} />
          <ReviewRow
            label="حاضرین"
            value={
              c.participants.length
                ? c.participants.map((id) => personById(id).name).join("، ")
                : "بدون حاضرین داخلی"
            }
            onEdit={() => onGoTo(2)}
          />
          <ReviewRow
            label="مهمانان"
            value={c.guests.length ? `${toFa(c.guests.length)} مهمان بیرونی` : "بدون مهمان"}
            onEdit={() => onGoTo(2)}
            last
          />
        </div>

        {!c.editing && (
          <button
            type="button"
            onClick={onSaveTemplate}
            className="mt-2.5 flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-cborder bg-ccard2 text-[13.5px] font-extrabold text-csoft transition-all hover:border-cprimary/40 hover:text-cprimary active:scale-[0.99]"
            aria-label="ذخیرهٔ این تنظیمات به‌عنوان الگو"
          >
            <Bookmark size={15} aria-hidden />
            ذخیره به‌عنوان الگو برای ثبت سریع بعدی
          </button>
        )}
      </Section>

      {/* مشخصات آموزشی — فقط انواع تدریس */}
      {c.isTeaching && (
        <Section icon={GraduationCap} title="مشخصات آموزشی">
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label htmlFor="meeting-term" className="mb-1 block text-[11.5px] text-cmuted">
                ترم
              </label>
              <input
                id="meeting-term"
                value={c.term}
                onChange={(e) => c.setTerm(e.target.value)}
                placeholder="مثال: ۱۴۰۴-۲"
                className="num w-full rounded-xl border border-cborder bg-ccard2 px-3 py-2.5 text-[14.5px] font-bold outline-none placeholder:font-medium placeholder:text-cmuted focus:border-cprimary/60"
              />
            </div>
            <div>
              <label htmlFor="meeting-course" className="mb-1 block text-[11.5px] text-cmuted">
                نام درس
              </label>
              <input
                id="meeting-course"
                value={c.courseName}
                onChange={(e) => c.setCourseName(e.target.value)}
                placeholder="مثال: ریاضی ۲"
                className="w-full rounded-xl border border-cborder bg-ccard2 px-3 py-2.5 text-[14.5px] font-bold outline-none placeholder:font-medium placeholder:text-cmuted focus:border-cprimary/60"
              />
            </div>
          </div>
        </Section>
      )}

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

      {/* واحدهای سازمانی — گروه بازشونده */}
      <Collapsible
        icon={Network}
        title="واحدهای سازمانی (جلسهٔ مشترک)"
        summary={
          c.organizerUnitId || c.hostUnitId
            ? `${c.units.find((u) => u.id === c.organizerUnitId)?.name ?? ""}${c.hostUnitId ? " / " + c.units.find((u) => u.id === c.hostUnitId)?.name : ""}`
            : undefined
        }
        open={openGroups.units}
        onToggle={() => toggleGroup("units")}
      >
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label htmlFor="unit-organizer" className="mb-1 block text-[11.5px] text-cmuted">برگزارکننده</label>
            <select
              id="unit-organizer"
              value={c.organizerUnitId}
              onChange={(e) => c.setOrganizerUnitId(e.target.value)}
              className="h-[44px] w-full rounded-xl border border-cborder bg-ccard2 px-2 text-[13px] font-bold text-csoft outline-none focus:border-cprimary/60"
            >
              <option value="">—</option>
              {c.units.map((u) => (
                <option key={u.id} value={u.id}>{u.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="unit-host" className="mb-1 block text-[11.5px] text-cmuted">میزبان</label>
            <select
              id="unit-host"
              value={c.hostUnitId}
              onChange={(e) => c.setHostUnitId(e.target.value)}
              className="h-[44px] w-full rounded-xl border border-cborder bg-ccard2 px-2 text-[13px] font-bold text-csoft outline-none focus:border-cprimary/60"
            >
              <option value="">—</option>
              {c.units.map((u) => (
                <option key={u.id} value={u.id}>{u.name}</option>
              ))}
            </select>
          </div>
        </div>
        {c.units.length > 0 && (
          <div className="mt-2.5">
            <span className="mb-1.5 block text-[11.5px] text-cmuted">سایر واحدهای مرتبط</span>
            <div className="flex flex-wrap gap-1.5">
              {c.units
                .filter((u) => u.id !== c.organizerUnitId && u.id !== c.hostUnitId)
                .map((u) => {
                  const on = c.relatedUnitIds.includes(u.id);
                  return (
                    <button
                      key={u.id}
                      type="button"
                      onClick={() =>
                        c.setRelatedUnitIds((prev) =>
                          prev.includes(u.id) ? prev.filter((x) => x !== u.id) : [...prev, u.id],
                        )
                      }
                      aria-pressed={on}
                      className={
                        "rounded-full border px-3 py-1.5 text-[12.5px] font-bold transition-colors " +
                        (on ? "border-cprimary bg-cprimary-soft text-cprimary" : "border-cborder bg-ccard2 text-csoft")
                      }
                    >
                      {u.name}
                    </button>
                  );
                })}
            </div>
          </div>
        )}
        <div className="mt-2.5 flex gap-2">
          <input
            id="new-unit-name"
            placeholder="ثبت واحد جدید — مثال: معاونت برنامه‌ریزی"
            className="min-w-0 flex-1 rounded-xl border border-cborder bg-ccard2 px-3 py-2.5 text-[13.5px] font-semibold outline-none placeholder:font-medium placeholder:text-cmuted focus:border-cprimary/60"
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                const input = e.currentTarget;
                const name = input.value.trim();
                if (name.length < 2) {
                  toast.error("نام واحد را وارد کنید");
                  return;
                }
                void createOrgUnit(name)
                  .then(() => {
                    toast.success(`واحد «${name}» ثبت شد`);
                    input.value = "";
                    c.refreshOrgUnits?.();
                  })
                  .catch((err) => toast.error(err.message ?? "ثبت واحد ناموفق بود"));
              }
            }}
          />
          <button
            type="button"
            onClick={() => {
              const input = document.getElementById("new-unit-name") as HTMLInputElement | null;
              const name = input?.value.trim() ?? "";
              if (name.length < 2) {
                toast.error("نام واحد را وارد کنید");
                return;
              }
              void createOrgUnit(name)
                .then(() => {
                  toast.success(`واحد «${name}» ثبت شد`);
                  if (input) input.value = "";
                  c.refreshOrgUnits?.();
                })
                .catch((err) => toast.error(err.message ?? "ثبت واحد ناموفق بود"));
            }}
            className="flex h-[44px] shrink-0 cursor-pointer items-center gap-1 rounded-xl bg-cprimary px-3.5 text-[13.5px] font-bold text-white transition-transform active:scale-95"
          >
            <Plus size={14} aria-hidden />
            ثبت
          </button>
        </div>
      </Collapsible>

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

/** ردیف مرور نهایی — با دکمهٔ پرش به مرحلهٔ ویرایش */
