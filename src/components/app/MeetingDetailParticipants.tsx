"use client";

// شرکت‌کنندگان (گروه‌بندی‌شده با نمایش تدریجی) و مهمانان بیرونی (سقف نمایش + گسترش).
// استخراج‌شده به‌صورت مکانیکی از MeetingDetailScreen.

import type { Dispatch, SetStateAction } from "react";
import { Users } from "lucide-react";
import { PARTICIPANT_ROLE_LABEL } from "@/lib/sms-templates";
import { toFa } from "@/lib/format";
import type { Meeting, ParticipantStatus, ParticipantRole, Person } from "@/lib/types";
import { Avatar } from "./Avatar";
import { STATUS_META } from "./meeting-detail/parts";

/** حداکثر ردیف‌های نمایان هر گروه اعضا پیش از «نمایش همه» */
const PREVIEW_ROWS = 4;

export function MeetingDetailParticipants({
  meeting,
  groups,
  showAllByGroup,
  setShowAllByGroup,
  guestsOpen,
  setGuestsOpen,
  personById,
}: {
  meeting: Meeting;
  groups: Record<ParticipantStatus, { personId: string; status: ParticipantStatus; role?: ParticipantRole }[]>;
  showAllByGroup: Record<string, boolean>;
  setShowAllByGroup: Dispatch<SetStateAction<Record<string, boolean>>>;
  guestsOpen: boolean;
  setGuestsOpen: Dispatch<SetStateAction<boolean>>;
  personById: (id: string) => Person;
}) {
  return (
    <>
      {/* شرکت‌کنندگان — گروه‌بندی‌شده با نمایش تدریجی برای فهرست‌های طولانی */}
      <section className="glass-card px-4 py-4">
        <h3 className="mb-3 flex items-center gap-2 text-[15px] font-extrabold">
          <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-cprimary-soft text-cprimary">
            <Users size={13} aria-hidden />
          </span>
          شرکت‌کنندگان
          <span className="num mr-auto rounded-full bg-ccard2 px-2 py-0.5 text-[12px] font-bold text-cmuted">
            {toFa(meeting.participants.length)} نفر
          </span>
        </h3>
        <div className="space-y-2.5">
          {(["accepted", "pending", "declined"] as ParticipantStatus[]).map((st) => {
            if (groups[st].length === 0) return null;
            const meta = STATUS_META[st];
            const Icon = meta.icon;
            const all = groups[st];
            const showAll = showAllByGroup[st] === true;
            const visible = showAll ? all : all.slice(0, PREVIEW_ROWS);
            const hidden = all.length - visible.length;
            return (
              <div key={st} className="rounded-2xl border px-3 py-2.5" style={{ borderColor: "var(--card-border)", background: meta.bg }}>
                <div className="mb-2 flex items-center justify-between">
                  <span className="flex items-center gap-1.5 text-[14px] font-extrabold" style={{ color: meta.color }}>
                    <Icon size={14} aria-hidden />
                    {meta.label}
                  </span>
                  <span className="num rounded-full px-2 py-0.5 text-[12px] font-bold" style={{ color: meta.color, background: "color-mix(in srgb, currentColor 12%, transparent)" }}>
                    {toFa(all.length)} نفر
                  </span>
                </div>
                <div className="space-y-2">
                  {visible.map((p) => {
                    const person = personById(p.personId);
                    return (
                      <div key={p.personId} className="flex items-center gap-2.5">
                        <Avatar name={person.name} color={person.color} src={person.photo} size={34} />
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-1.5 text-[14px] font-bold">
                            <span className="truncate">{person.name}</span>
                            {p.role && p.role !== "member" && (
                              <span className="shrink-0 rounded-full bg-cprimary-soft px-2 py-0.5 text-[10.5px] font-extrabold text-cprimary">
                                {PARTICIPANT_ROLE_LABEL[p.role]}
                              </span>
                            )}
                          </div>
                          <div className="truncate text-[12px] text-cmuted">{person.role}</div>
                        </div>
                      </div>
                    );
                  })}
                </div>
                {hidden > 0 && (
                  <button
                    onClick={() => setShowAllByGroup((prev) => ({ ...prev, [st]: true }))}
                    className="mt-2 flex min-h-[36px] w-full cursor-pointer items-center justify-center gap-1 rounded-xl border border-cborder bg-ccard text-[12.5px] font-extrabold text-csoft transition-colors active:scale-[0.98]"
                    aria-label={`نمایش همهٔ ${toFa(all.length)} نفر گروه ${meta.label}`}
                  >
                    نمایش {toFa(hidden)} نفر دیگر…
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* مهمانان بیرونی — سقف نمایش + گسترش برای فهرست‌های طولانی */}
      {(meeting.guests?.length ?? 0) > 0 && (
        <section className="glass-card px-4 py-4">
          <h3 className="mb-3 flex items-center gap-2 text-[15px] font-extrabold">
            <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-cprimary-soft text-cprimary">
              <Users size={13} aria-hidden />
            </span>
            مهمانان بیرونی
            <span className="num mr-auto rounded-full bg-ccard2 px-2 py-0.5 text-[12px] font-bold text-cmuted">
              {toFa(meeting.guests?.length ?? 0)} نفر
            </span>
          </h3>
          <div className="space-y-2">
            {(guestsOpen ? meeting.guests ?? [] : (meeting.guests ?? []).slice(0, PREVIEW_ROWS)).map((g) => (
              <div key={g.id} className="rounded-xl border border-cborder bg-ccard2 px-3 py-2.5">
                <div className="flex flex-wrap items-center gap-1.5 text-[14px] font-bold">
                  {g.name}
                  {g.role !== "member" && (
                    <span className="rounded-full bg-cprimary-soft px-2 py-0.5 text-[10.5px] font-extrabold text-cprimary">
                      {PARTICIPANT_ROLE_LABEL[g.role]}
                    </span>
                  )}
                </div>
                <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[11.5px] font-semibold text-cmuted">
                  {g.position && <span>{g.position}</span>}
                  {g.org && <span>{g.org}</span>}
                  {g.mobile && <span dir="ltr" className="num">{g.mobile}</span>}
                </p>
              </div>
            ))}
            {(meeting.guests?.length ?? 0) > PREVIEW_ROWS && !guestsOpen && (
              <button
                onClick={() => setGuestsOpen(true)}
                className="flex min-h-[36px] w-full cursor-pointer items-center justify-center gap-1 rounded-xl border border-cborder bg-ccard text-[12.5px] font-extrabold text-csoft transition-colors active:scale-[0.98]"
                aria-label="نمایش همهٔ مهمانان"
              >
                نمایش {toFa((meeting.guests?.length ?? 0) - PREVIEW_ROWS)} مهمان دیگر…
              </button>
            )}
          </div>
        </section>
      )}
    </>
  );
}
