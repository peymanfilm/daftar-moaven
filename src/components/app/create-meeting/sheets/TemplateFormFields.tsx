"use client";

import type { Dispatch, SetStateAction } from "react";
import { Check, Clock, MapPin, Users, X } from "lucide-react";
import {
  MEETING_TYPE_LABEL,
  meetingBadgeLabel,
  type Meeting,
  type MeetingType,
  type ParticipantRole,
  type Person,
} from "@/lib/types";
import { MEAL_TYPE_LABEL } from "@/lib/sms-templates";
import { fmtTime, toFa } from "@/lib/format";

export type TemplateFormState = {
  name: string;
  title: string;
  type: MeetingType;
  start: number;
  end: number;
  location: string;
  agenda: string;
  mealEnabled: boolean;
  mealType: Meeting["mealType"];
  term: string;
  courseName: string;
  participants: { userId: string; role?: ParticipantRole }[];
};

export const EMPTY_FORM: TemplateFormState = {
  name: "",
  title: "",
  type: "internal_deputy",
  start: 9 * 60,
  end: 10 * 60 + 30,
  location: "",
  agenda: "",
  mealEnabled: false,
  mealType: null,
  term: "",
  courseName: "",
  participants: [],
};

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="mb-1 text-[11.5px] font-bold text-cmuted">{label}</p>
      {children}
      {hint && <p className="mt-1 text-[10.5px] text-cmuted/80">{hint}</p>}
    </div>
  );
}

function ErrorLine({ text }: { text: string }) {
  return <p className="mt-1 text-[11.5px] font-bold text-cdanger">{text}</p>;
}

export function TemplateFormFields({
  form,
  set,
  isNew,
  canManage,
  isTeaching,
  timeError,
  nameOk,
  setTimePick,
  personById,
  togglePerson,
  setPeopleOpen,
}: {
  form: TemplateFormState;
  set: <K extends keyof TemplateFormState>(k: K, v: TemplateFormState[K]) => void;
  isNew: boolean;
  canManage: boolean;
  isTeaching: boolean;
  timeError: boolean;
  nameOk: boolean;
  setTimePick: Dispatch<SetStateAction<"start" | "end" | null>>;
  personById: (id: string) => Person | undefined;
  togglePerson: (id: string) => void;
  setPeopleOpen: Dispatch<SetStateAction<boolean>>;
}) {
  return (
    <>
          {!isNew && !canManage && (
            <p className="rounded-xl border border-cwarn/40 bg-cwarn/10 px-3 py-2 text-[12px] font-bold text-cwarn">
              فقط سازندهٔ الگو یا دفتر می‌تواند ویرایش کند.
            </p>
          )}

          <Field label="نام الگو" hint="نمایش در فهرست انتخاب — مثال: شورای مدیران">
            <input
              value={form.name}
              onChange={(e) => set("name", e.target.value)}
              disabled={!isNew && !canManage}
              placeholder="نام الگو"
              className="w-full rounded-xl border border-cborder bg-ccard2 px-3.5 py-2.5 text-[14px] font-bold outline-none placeholder:text-cmuted/70 focus:border-cprimary/60"
            />
            {!nameOk && form.name.length > 0 && <ErrorLine text="نام الگو دست‌کم ۲ حرف باشد" />}
          </Field>

          <Field label="عنوان رویداد">
            <input
              value={form.title}
              onChange={(e) => set("title", e.target.value)}
              disabled={!isNew && !canManage}
              placeholder="مثال: شورای مدیران"
              className="w-full rounded-xl border border-cborder bg-ccard2 px-3.5 py-2.5 text-[14px] font-bold outline-none placeholder:text-cmuted/70 focus:border-cprimary/60"
            />
          </Field>

          <Field label="نوع رویداد">
            <div className="grid grid-cols-2 gap-1.5">
              {(Object.keys(MEETING_TYPE_LABEL) as MeetingType[]).map((t) => (
                <button
                  key={t}
                  type="button"
                  disabled={!isNew && !canManage}
                  onClick={() => set("type", t)}
                  className={
                    "flex min-h-[40px] cursor-pointer items-center justify-center rounded-xl border px-2 text-[12px] font-extrabold transition-all " +
                    (form.type === t
                      ? "border-cprimary/60 bg-cprimary-soft text-cprimary"
                      : "border-cborder bg-ccard2 text-csoft")
                  }
                  aria-pressed={form.type === t}
                >
                  {meetingBadgeLabel(t)}
                </button>
              ))}
            </div>
          </Field>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={!isNew && !canManage}
              onClick={() => setTimePick("start")}
              className="flex min-h-[52px] cursor-pointer flex-col items-start justify-center rounded-xl border border-cborder bg-ccard2 px-3 text-right disabled:opacity-60"
            >
              <span className="flex items-center gap-1 text-[10.5px] font-bold text-cmuted">
                <Clock size={11} aria-hidden /> ساعت شروع پیشنهادی
              </span>
              <span className="num text-[14px] font-extrabold">{fmtTime(form.start)}</span>
            </button>
            <button
              type="button"
              disabled={!isNew && !canManage}
              onClick={() => setTimePick("end")}
              className="flex min-h-[52px] cursor-pointer flex-col items-start justify-center rounded-xl border border-cborder bg-ccard2 px-3 text-right disabled:opacity-60"
            >
              <span className="flex items-center gap-1 text-[10.5px] font-bold text-cmuted">
                <Clock size={11} aria-hidden /> ساعت پایان پیشنهادی
              </span>
              <span className={"num text-[14px] font-extrabold " + (timeError ? "text-cdanger" : "")}>{fmtTime(form.end)}</span>
            </button>
          </div>
          {timeError && <ErrorLine text="ساعت پایان باید بعد از شروع باشد" />}

          <Field label="مکان پیشنهادی">
            <div className="relative">
              <MapPin size={14} className="absolute right-3 top-1/2 -translate-y-1/2 text-cmuted" aria-hidden />
              <input
                value={form.location}
                onChange={(e) => set("location", e.target.value)}
                disabled={!isNew && !canManage}
                placeholder="مثال: اتاق جلسات معاونت"
                className="w-full rounded-xl border border-cborder bg-ccard2 py-2.5 pl-3 pr-9 text-[14px] font-bold outline-none placeholder:text-cmuted/70 focus:border-cprimary/60"
              />
            </div>
          </Field>

          <Field label="دستور جلسه (اختیاری)">
            <textarea
              value={form.agenda}
              onChange={(e) => set("agenda", e.target.value)}
              disabled={!isNew && !canManage}
              rows={2}
              className="w-full resize-none rounded-xl border border-cborder bg-ccard2 px-3.5 py-2.5 text-[14px] font-semibold outline-none placeholder:text-cmuted/70 focus:border-cprimary/60"
            />
          </Field>

          {isTeaching && (
            <div className="grid grid-cols-2 gap-2">
              <Field label="ترم">
                <input
                  value={form.term}
                  onChange={(e) => set("term", e.target.value)}
                  disabled={!isNew && !canManage}
                  placeholder="۱۴۰۴-۲"
                  className="w-full rounded-xl border border-cborder bg-ccard2 px-3 py-2.5 text-[13.5px] font-bold outline-none focus:border-cprimary/60"
                />
              </Field>
              <Field label="نام درس">
                <input
                  value={form.courseName}
                  onChange={(e) => set("courseName", e.target.value)}
                  disabled={!isNew && !canManage}
                  className="w-full rounded-xl border border-cborder bg-ccard2 px-3 py-2.5 text-[13.5px] font-bold outline-none focus:border-cprimary/60"
                />
              </Field>
            </div>
          )}

          <button
            type="button"
            disabled={!isNew && !canManage}
            onClick={() => set("mealEnabled", !form.mealEnabled)}
            className={
              "flex min-h-[46px] w-full cursor-pointer items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-[13.5px] font-bold transition-colors " +
              (form.mealEnabled ? "border-cprimary/50 bg-cprimary-soft text-cprimary" : "border-cborder bg-ccard2 text-csoft")
            }
            aria-pressed={form.mealEnabled}
          >
            همراه با وعدهٔ پذیرایی
            {form.mealEnabled && <Check size={15} aria-hidden />}
          </button>
          {form.mealEnabled && (
            <div className="flex flex-wrap gap-1.5">
              {(["breakfast", "lunch", "dinner", "other"] as const).map((mt) => (
                <button
                  key={mt}
                  type="button"
                  disabled={!isNew && !canManage}
                  onClick={() => set("mealType", mt)}
                  className={
                    "rounded-full border px-3 py-1.5 text-[12px] font-extrabold transition-colors " +
                    (form.mealType === mt ? "border-cprimary/60 bg-cprimary-soft text-cprimary" : "border-cborder bg-ccard2 text-csoft")
                  }
                  aria-pressed={form.mealType === mt}
                >
                  {MEAL_TYPE_LABEL[mt]}
                </button>
              ))}
            </div>
          )}

          {/* اعضای الگو — از کاربران فعال؛ وضعیت پاسخ در رویداد جدید همیشه «در انتظار» است */}
          <Field label={`اعضای الگو (${toFa(form.participants.length)} نفر)`}>
            <button
              type="button"
              disabled={!isNew && !canManage}
              onClick={() => setPeopleOpen(true)}
              className="flex min-h-[46px] w-full cursor-pointer items-center justify-between gap-2 rounded-xl border border-cborder bg-ccard2 px-3.5 text-[13.5px] font-bold text-csoft disabled:opacity-60"
            >
              <span className="flex items-center gap-1.5">
                <Users size={14} aria-hidden />
                انتخاب اعضا از فهرست همکاران
              </span>
              <span className="num rounded-full bg-ccard px-2 py-0.5 text-[11.5px] font-extrabold text-cmuted">
                {toFa(form.participants.length)} نفر
              </span>
            </button>
            {form.participants.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {form.participants.map((p) => {
                  const person = personById(p.userId);
                  return (
                    <button
                      key={p.userId}
                      type="button"
                      disabled={!isNew && !canManage}
                      onClick={() => togglePerson(p.userId)}
                      className="flex cursor-pointer items-center gap-1 rounded-full border border-cborder bg-ccard px-2.5 py-1 text-[12px] font-bold text-csoft"
                      aria-label={`حذف ${person?.name ?? "عضو"} از الگو`}
                    >
                      {person?.name ?? p.userId}
                      <X size={11} aria-hidden />
                    </button>
                  );
                })}
              </div>
            )}
            {!isNew && (
              <p className="mt-1.5 text-[11px] leading-4 text-cmuted">
                مهمانان الگو فقط از طریق «ذخیره به‌عنوان الگو» روی یک رویداد واقعی به‌روزرسانی می‌شوند.
              </p>
            )}
          </Field>
    </>
  );
}
