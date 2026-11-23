"use client";

// نمای دیالوگ ثبت/ویرایش رویداد — درخت نمایشی کامل: سربرگ، نشانگر مراحل، بخش‌های
// فرم، راهنمای مرحله، خلاصهٔ زنده، پانوشت و تاریخ‌گیرها — بدون هیچ منطق و وضعیتی.
// جابه‌جایی‌شده از MeetingFormDialog.tsx (فقط-جابه‌جایی، بدون تغییر رفتار)

import type { Dispatch, SetStateAction } from "react";
import type { Meeting, MeetingScope, MeetingType, MealType, Mission } from "@/lib/types";
import type { ServerUser } from "@/lib/endpoints";
import type { AdminLocation, MeetingTemplate, OrgUnit } from "@/lib/admin-api";
import { JalaliDatePicker } from "@/components/app/Pickers";
import type { CategoryDef, TopCategory } from "@/components/app/create-meeting/config";
import { STEP_HINTS } from "./meeting-form/constants";
import type { GuestRow } from "./GuestsEditor";
import { MeetingFormFooter, MeetingFormHeader, MeetingFormSteps } from "./meeting-form/FormChrome";
import { TypeScopeSection } from "./meeting-form/TypeScopeSection";
import { WhenSection } from "./meeting-form/WhenSection";
import { GuestsSection, PeopleSection, UnitsSection } from "./meeting-form/UnitsPeopleSections";
import { MealSection, TeachingSection } from "./meeting-form/MealTeachingSections";
import { AdvancedSection } from "./meeting-form/AdvancedSection";
import { SummaryAside } from "./meeting-form/SummaryAside";

/** درخت نمایشی دیالوگ — تمام داده‌ها و کنش‌ها از MeetingFormDialog می‌آیند */
export function MeetingFormDialogView({
  isEdit,
  type,
  topCategory,
  scope,
  date,
  activeCategory,
  ActiveCategoryIcon,
  activeTone,
  onClose,
  step,
  stepOk,
  goToStep,
  templates,
  templatesLoading,
  setTemplates,
  setTemplatesLoading,
  applyTemplateToForm,
  applyCategory,
  applyScope,
  setType,
  title,
  setTitle,
  agenda,
  setAgenda,
  setDate,
  start,
  setStart,
  end,
  setEnd,
  showErrors,
  filledRequired,
  requiredChecks,
  conflicts,
  suggestion,
  location,
  setLocation,
  locations,
  locationAddress,
  setLocationAddress,
  setPickDate,
  units,
  organizerUnitId,
  setOrganizerUnitId,
  hostUnitId,
  setHostUnitId,
  relatedUnitIds,
  setRelatedUnitIds,
  newUnitName,
  setNewUnitName,
  creatingUnit,
  addUnit,
  toggle,
  activeUsers,
  participants,
  setParticipants,
  userQuery,
  setUserQuery,
  guests,
  setGuests,
  mealEnabled,
  setMealEnabled,
  mealType,
  setMealType,
  mealNotes,
  setMealNotes,
  isTeaching,
  term,
  setTerm,
  courseName,
  setCourseName,
  className,
  setClassName,
  sessionNumber,
  setSessionNumber,
  missionOptions,
  missionId,
  setMissionId,
  recurring,
  setRecurring,
  recurPattern,
  setRecurPattern,
  recurDays,
  setRecurDays,
  recurDayOfMonth,
  setRecurDayOfMonth,
  recurEnd,
  setRecurEnd,
  setPickRecurEnd,
  note,
  setNote,
  tplName,
  setTplName,
  tplSaving,
  saveTemplateFromForm,
  activeStepTone,
  StepIcon,
  busy,
  submit,
  goNext,
  setStep,
  pickDate,
  pickRecurEnd,
}: {
  isEdit: boolean;
  type: MeetingType;
  topCategory: TopCategory;
  scope: MeetingScope;
  date: string;
  activeCategory: CategoryDef;
  ActiveCategoryIcon: React.ElementType;
  activeTone: { color: string; soft: string };
  onClose: () => void;
  step: number;
  stepOk: readonly boolean[];
  goToStep: (target: number) => void;
  templates: MeetingTemplate[] | null;
  templatesLoading: boolean;
  setTemplates: Dispatch<SetStateAction<MeetingTemplate[] | null>>;
  setTemplatesLoading: Dispatch<SetStateAction<boolean>>;
  applyTemplateToForm: (t: MeetingTemplate) => void;
  applyCategory: (cat: TopCategory) => void;
  applyScope: (s: MeetingScope) => void;
  setType: Dispatch<SetStateAction<MeetingType>>;
  title: string;
  setTitle: Dispatch<SetStateAction<string>>;
  agenda: string;
  setAgenda: Dispatch<SetStateAction<string>>;
  setDate: Dispatch<SetStateAction<string>>;
  start: string;
  setStart: Dispatch<SetStateAction<string>>;
  end: string;
  setEnd: Dispatch<SetStateAction<string>>;
  showErrors: boolean;
  filledRequired: number;
  requiredChecks: { key: string; label: string; ok: boolean }[];
  conflicts: Meeting[];
  suggestion: { start: number; end: number } | null;
  location: string;
  setLocation: Dispatch<SetStateAction<string>>;
  locations: AdminLocation[];
  locationAddress: string;
  setLocationAddress: Dispatch<SetStateAction<string>>;
  setPickDate: Dispatch<SetStateAction<boolean>>;
  units: OrgUnit[];
  organizerUnitId: string;
  setOrganizerUnitId: Dispatch<SetStateAction<string>>;
  hostUnitId: string;
  setHostUnitId: Dispatch<SetStateAction<string>>;
  relatedUnitIds: string[];
  setRelatedUnitIds: Dispatch<SetStateAction<string[]>>;
  newUnitName: string;
  setNewUnitName: Dispatch<SetStateAction<string>>;
  creatingUnit: boolean;
  addUnit: () => Promise<void>;
  toggle: (list: string[], id: string) => string[];
  activeUsers: ServerUser[];
  participants: string[];
  setParticipants: Dispatch<SetStateAction<string[]>>;
  userQuery: string;
  setUserQuery: Dispatch<SetStateAction<string>>;
  guests: GuestRow[];
  setGuests: Dispatch<SetStateAction<GuestRow[]>>;
  mealEnabled: boolean;
  setMealEnabled: Dispatch<SetStateAction<boolean>>;
  mealType: MealType;
  setMealType: Dispatch<SetStateAction<MealType>>;
  mealNotes: string;
  setMealNotes: Dispatch<SetStateAction<string>>;
  isTeaching: boolean;
  term: string;
  setTerm: Dispatch<SetStateAction<string>>;
  courseName: string;
  setCourseName: Dispatch<SetStateAction<string>>;
  className: string;
  setClassName: Dispatch<SetStateAction<string>>;
  sessionNumber: string;
  setSessionNumber: Dispatch<SetStateAction<string>>;
  missionOptions: Mission[];
  missionId: string;
  setMissionId: Dispatch<SetStateAction<string>>;
  recurring: boolean;
  setRecurring: Dispatch<SetStateAction<boolean>>;
  recurPattern: "weekly" | "monthly";
  setRecurPattern: Dispatch<SetStateAction<"weekly" | "monthly">>;
  recurDays: number[];
  setRecurDays: Dispatch<SetStateAction<number[]>>;
  recurDayOfMonth: number;
  setRecurDayOfMonth: Dispatch<SetStateAction<number>>;
  recurEnd: string;
  setRecurEnd: Dispatch<SetStateAction<string>>;
  setPickRecurEnd: Dispatch<SetStateAction<boolean>>;
  note: string;
  setNote: Dispatch<SetStateAction<string>>;
  tplName: string;
  setTplName: Dispatch<SetStateAction<string>>;
  tplSaving: boolean;
  saveTemplateFromForm: () => Promise<void>;
  activeStepTone: { color: string; soft: string };
  StepIcon: React.ElementType;
  busy: boolean;
  submit: () => Promise<void>;
  goNext: () => void;
  setStep: Dispatch<SetStateAction<number>>;
  pickDate: boolean;
  pickRecurEnd: boolean;
}) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-stretch justify-center sm:items-center sm:p-4"
      role="dialog"
      aria-modal
      aria-labelledby="meeting-form-title"
    >
      <div className="fixed inset-0 bg-black/75" onClick={onClose} />

      <div className="relative flex h-[100dvh] w-full flex-col overflow-hidden border border-cborder bg-ccard-solid sm:h-auto sm:max-h-[92dvh] sm:max-w-5xl sm:rounded-2xl">
        <MeetingFormHeader
          isEdit={isEdit}
          type={type}
          scope={scope}
          date={date}
          activeCategory={activeCategory}
          ActiveCategoryIcon={ActiveCategoryIcon}
          activeTone={activeTone}
          onClose={onClose}
        />

        <MeetingFormSteps step={step} stepOk={stepOk} goToStep={goToStep} />

        {/* ——— بدنه: فرم + خلاصهٔ زنده ——— */}
        <div className="flex min-h-0 flex-1">
          <div className="slim-scroll min-w-0 flex-1 space-y-2.5 overflow-y-auto px-3 py-3 sm:px-4">
            {/* ۱ · نوع و دامنه */}
            <TypeScopeSection
              step={step}
              type={type}
              topCategory={topCategory}
              scope={scope}
              templates={templates}
              templatesLoading={templatesLoading}
              setTemplates={setTemplates}
              setTemplatesLoading={setTemplatesLoading}
              applyTemplateToForm={applyTemplateToForm}
              applyCategory={applyCategory}
              applyScope={applyScope}
              setType={setType}
            />

            {/* ۲ · زمان، مکان و شرح */}
            <WhenSection
              step={step}
              title={title}
              setTitle={setTitle}
              agenda={agenda}
              setAgenda={setAgenda}
              date={date}
              setDate={setDate}
              start={start}
              setStart={setStart}
              end={end}
              setEnd={setEnd}
              showErrors={showErrors}
              filledRequired={filledRequired}
              requiredChecks={requiredChecks}
              conflicts={conflicts}
              suggestion={suggestion}
              location={location}
              setLocation={setLocation}
              locations={locations}
              locationAddress={locationAddress}
              setLocationAddress={setLocationAddress}
              setPickDate={setPickDate}
            />

            {/* ۳ · واحدهای سازمانی */}
            <UnitsSection
              step={step}
              units={units}
              organizerUnitId={organizerUnitId}
              setOrganizerUnitId={setOrganizerUnitId}
              hostUnitId={hostUnitId}
              setHostUnitId={setHostUnitId}
              relatedUnitIds={relatedUnitIds}
              setRelatedUnitIds={setRelatedUnitIds}
              newUnitName={newUnitName}
              setNewUnitName={setNewUnitName}
              creatingUnit={creatingUnit}
              addUnit={addUnit}
              toggle={toggle}
            />

            {/* ۴ · شرکت‌کنندگان داخلی */}
            <PeopleSection
              step={step}
              activeUsers={activeUsers}
              participants={participants}
              setParticipants={setParticipants}
              userQuery={userQuery}
              setUserQuery={setUserQuery}
              toggle={toggle}
            />

            {/* ۵ · مهمانان بیرونی */}
            <GuestsSection step={step} guests={guests} setGuests={setGuests} />

            {/* ۶ · پذیرایی */}
            <MealSection
              step={step}
              mealEnabled={mealEnabled}
              setMealEnabled={setMealEnabled}
              mealType={mealType}
              setMealType={setMealType}
              mealNotes={mealNotes}
              setMealNotes={setMealNotes}
            />

            {/* ۷ · مشخصات آموزشی */}
            {isTeaching && (
              <TeachingSection
                step={step}
                term={term}
                setTerm={setTerm}
                courseName={courseName}
                setCourseName={setCourseName}
                className={className}
                setClassName={setClassName}
                sessionNumber={sessionNumber}
                setSessionNumber={setSessionNumber}
              />
            )}

            {/* ۸ · تنظیمات پیشرفته */}
            <AdvancedSection
              step={step}
              missionOptions={missionOptions}
              missionId={missionId}
              setMissionId={setMissionId}
              recurring={recurring}
              setRecurring={setRecurring}
              recurPattern={recurPattern}
              setRecurPattern={setRecurPattern}
              recurDays={recurDays}
              setRecurDays={setRecurDays}
              recurDayOfMonth={recurDayOfMonth}
              setRecurDayOfMonth={setRecurDayOfMonth}
              recurEnd={recurEnd}
              setRecurEnd={setRecurEnd}
              setPickRecurEnd={setPickRecurEnd}
              date={date}
              note={note}
              setNote={setNote}
              showErrors={showErrors}
              isEdit={isEdit}
              tplName={tplName}
              setTplName={setTplName}
              tplSaving={tplSaving}
              saveTemplateFromForm={saveTemplateFromForm}
            />

            {/* راهنمای مرحله — فقط برای مرحله‌هایی که راهنما دارند */}
            {STEP_HINTS[step] && (
              <div
                className="flex items-start gap-2 rounded-xl border px-3 py-2.5"
                style={{
                  borderColor: `color-mix(in srgb, ${activeStepTone.color} 30%, transparent)`,
                  background: `color-mix(in srgb, ${activeStepTone.color} 7%, transparent)`,
                }}
              >
                <span
                  className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full"
                  style={{ background: activeStepTone.soft, color: activeStepTone.color }}
                  aria-hidden
                >
                  <StepIcon size={11} />
                </span>
                <p className="text-[11.5px] font-semibold leading-5 text-csoft">{STEP_HINTS[step]}</p>
              </div>
            )}
          </div>

          <SummaryAside
            activeTone={activeTone}
            title={title}
            date={date}
            start={start}
            end={end}
            location={location}
            organizerUnitId={organizerUnitId}
            units={units}
            type={type}
            participants={participants}
            guests={guests}
            mealEnabled={mealEnabled}
            mealType={mealType}
            recurring={recurring}
            recurPattern={recurPattern}
            isTeaching={isTeaching}
            filledRequired={filledRequired}
            requiredChecks={requiredChecks}
            conflicts={conflicts}
          />
        </div>

        <MeetingFormFooter
          step={step}
          setStep={setStep}
          goNext={goNext}
          busy={busy}
          submit={submit}
          isEdit={isEdit}
          onClose={onClose}
        />
      </div>

      <JalaliDatePicker open={pickDate} onClose={() => setPickDate(false)} value={date} onChange={setDate} />
      <JalaliDatePicker
        open={pickRecurEnd}
        onClose={() => setPickRecurEnd(false)}
        value={recurEnd || date}
        onChange={setRecurEnd}
      />
    </div>
  );
}
