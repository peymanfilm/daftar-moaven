"use client";

// مرحله‌های «واحدهای سازمانی»، «شرکت‌کنندگان داخلی» و «مهمانان بیرونی»
// از MeetingFormDialog جدا شده (طرح تقسیم، ردیف ۲)

import type { Dispatch, SetStateAction } from "react";
import { Check, Network, Plus, Search, UserPlus, Users } from "lucide-react";
import { norm } from "@/lib/persian";
import { toFa } from "@/lib/format";
import type { OrgUnit } from "@/lib/admin-api";
import type { ServerUser } from "@/lib/endpoints";
import { AdminButton, AdminInput, AdminSelect, Field } from "../../ui";
import { Section } from "./form-fields";
import { GuestsEditor, type GuestRow } from "../GuestsEditor";

/** واحدهای سازمانی — برگزارکننده/میزبان/مرتبط + ثبت واحد جدید */
export function UnitsSection({
  step,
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
}: {
  step: number;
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
}) {
  return (
    <Section
      id="units"
      open={step === 3}
      tone="neutral"
      icon={<Network size={15} />}
      title="واحدهای سازمانی"
      hint="برگزارکننده، میزبان و واحدهای مرتبط"
      status={relatedUnitIds.length ? `${toFa(relatedUnitIds.length)} واحد مرتبط` : undefined}
    >
      <div className="grid gap-2.5 sm:grid-cols-2">
        <Field label="واحد برگزارکننده (اختیاری)">
          <AdminSelect value={organizerUnitId} onChange={(e) => setOrganizerUnitId(e.target.value)}>
            <option value="">—</option>
            {units.map((u) => (
              <option key={u.id} value={u.id}>
                {u.name}
              </option>
            ))}
          </AdminSelect>
        </Field>
        <Field label="واحد میزبان (اختیاری)">
          <AdminSelect value={hostUnitId} onChange={(e) => setHostUnitId(e.target.value)}>
            <option value="">—</option>
            {units.map((u) => (
              <option key={u.id} value={u.id}>
                {u.name}
              </option>
            ))}
          </AdminSelect>
        </Field>
      </div>

      <Field label="سایر واحدهای مرتبط (جلسهٔ مشترک)">
        <div className="flex flex-wrap gap-2">
          {units
            .filter((u) => u.id !== organizerUnitId && u.id !== hostUnitId)
            .map((u) => {
              const on = relatedUnitIds.includes(u.id);
              return (
                <button
                  key={u.id}
                  type="button"
                  onClick={() => setRelatedUnitIds((prev) => toggle(prev, u.id))}
                  aria-pressed={on}
                  className={`inline-flex min-h-[34px] items-center gap-1 rounded-full border px-3 text-[12.5px] font-bold transition-colors ${
                    on
                      ? "border-cprimary bg-cprimary-soft text-cprimary"
                      : "border-cborder bg-ccard text-csoft hover:border-cprimary/40"
                  }`}
                >
                  {on && <Check size={11} aria-hidden />}
                  {u.name}
                </button>
              );
            })}
        </div>
      </Field>

      <div className="flex gap-2">
        <AdminInput
          value={newUnitName}
          onChange={(e) => setNewUnitName(e.target.value)}
          placeholder="نام واحد جدید — مثال: معاونت برنامه‌ریزی و توسعه"
          aria-label="نام واحد جدید"
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              void addUnit();
            }
          }}
        />
        <AdminButton tone="primary" busy={creatingUnit} onClick={() => void addUnit()} className="shrink-0">
          <Plus size={13} />
          ثبت
        </AdminButton>
      </div>
    </Section>
  );
}

/** شرکت‌کنندگان داخلی — جست‌وجو و انتخاب اعضا */
export function PeopleSection({
  step,
  activeUsers,
  participants,
  setParticipants,
  userQuery,
  setUserQuery,
  toggle,
}: {
  step: number;
  activeUsers: ServerUser[];
  participants: string[];
  setParticipants: Dispatch<SetStateAction<string[]>>;
  userQuery: string;
  setUserQuery: Dispatch<SetStateAction<string>>;
  toggle: (list: string[], id: string) => string[];
}) {
  return (
    <Section
      id="people"
      open={step === 2}
      tone="success"
      icon={<Users size={15} />}
      title="شرکت‌کنندگان داخلی"
      status={participants.length ? `${toFa(participants.length)} نفر` : undefined}
    >
      <div className="flex items-center gap-2">
        <div className="relative min-w-0 flex-1">
          <Search
            size={14}
            className="pointer-events-none absolute top-1/2 start-3 -translate-y-1/2 text-cmuted"
            aria-hidden
          />
          <AdminInput
            value={userQuery}
            onChange={(e) => setUserQuery(e.target.value)}
            placeholder="جست‌وجوی نام…"
            className="ps-9"
            aria-label="جست‌وجوی شرکت‌کننده"
          />
        </div>
        <button
          type="button"
          onClick={() => {
            const allOn = activeUsers.length > 0 && participants.length === activeUsers.length;
            setParticipants(allOn ? [] : activeUsers.map((u) => u.id));
          }}
          aria-pressed={activeUsers.length > 0 && participants.length === activeUsers.length}
          className={
            "flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-xl border px-3 text-[12.5px] font-bold transition-colors " +
            (activeUsers.length > 0 && participants.length === activeUsers.length
              ? "border-cprimary bg-cprimary text-white"
              : "border-cborder bg-ccard text-csoft hover:border-cprimary/50 hover:text-cprimary")
          }
        >
          <Check size={13} aria-hidden />
          {activeUsers.length > 0 && participants.length === activeUsers.length ? "لغو همه" : "همه"}
        </button>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {activeUsers
          .filter((u) => !userQuery.trim() || norm(u.name).includes(norm(userQuery.trim())))
          .map((u) => {
            const on = participants.includes(u.id);
            return (
              <button
                key={u.id}
                type="button"
                onClick={() => setParticipants((prev) => toggle(prev, u.id))}
                aria-pressed={on}
                className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-full border px-3 text-[12.5px] font-bold transition-colors ${
                  on
                    ? "border-csuccess bg-csuccess/10 text-csuccess"
                    : "border-cborder bg-ccard text-csoft hover:border-csuccess/40"
                }`}
              >
                {on ? <Check size={11} aria-hidden /> : null}
                {u.name}
              </button>
            );
          })}
        {activeUsers.filter((u) => !userQuery.trim() || norm(u.name).includes(norm(userQuery.trim()))).length === 0 && (
          <p className="text-[12px] font-semibold text-cmuted">نفری با این نام پیدا نشد.</p>
        )}
      </div>
    </Section>
  );
}

/** مهمانان بیرونی — بدون حساب کاربری، با ویرایشگر مهمان‌ها */
export function GuestsSection({
  step,
  guests,
  setGuests,
}: {
  step: number;
  guests: GuestRow[];
  setGuests: Dispatch<SetStateAction<GuestRow[]>>;
}) {
  return (
    <Section
      id="guests"
      open={step === 2}
      tone="warn"
      icon={<UserPlus size={15} />}
      title="مهمانان بیرونی"
      hint="بدون حساب کاربری — نام الزامی؛ شماره فقط برای پیامک"
      status={guests.length ? `${toFa(guests.length)} مهمان` : undefined}
    >
      <GuestsEditor guests={guests} onChange={setGuests} />
    </Section>
  );
}
