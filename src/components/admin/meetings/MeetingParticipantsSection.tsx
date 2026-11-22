"use client";

// بخش شرکت‌کنندگان داخلی و مهمانان بیرونی دیالوگ جزئیات رویداد — جداشده از MeetingDetailDialog (حرکت صرف کد؛ بدون تغییر رفتار)

import { Users } from "lucide-react";
import { Avatar } from "@/components/app/Avatar";
import { Badge } from "../ui";
import { PARTICIPANT_ROLE_LABEL, toFa } from "@/lib/sms-templates";
import { STATUS_META } from "./MeetingDetailMeta";
import type { Meeting, MeetingGuest, ParticipantRole, ParticipantStatus } from "@/lib/types";
import type { ServerUser } from "@/lib/endpoints";

export function MeetingParticipantsSection({
  meeting,
  groups,
  byId,
  guests,
}: {
  meeting: Meeting;
  groups: Record<ParticipantStatus, { personId: string; status: ParticipantStatus; role?: ParticipantRole }[]>;
  byId: Record<string, ServerUser>;
  guests: MeetingGuest[];
}) {
  return (
    <>
      {/* شرکت‌کنندگان داخلی */}
      <section className="mt-3">
        <h3 className="mb-2 flex items-center gap-2 text-[14.5px] font-extrabold">
          <Users size={15} className="text-cmuted" />
          شرکت‌کنندگان
          <span className="num mr-auto text-[12.5px] font-bold text-cmuted">{toFa(meeting.participants.length)} نفر</span>
        </h3>
        {meeting.participants.length === 0 ? (
          <p className="rounded-xl border border-dashed border-cborder px-4 py-3 text-center text-[13px] font-bold text-cmuted">
            شرکت‌کننده‌ای ثبت نشده است
          </p>
        ) : (
          <div className="space-y-3">
            {(Object.keys(STATUS_META) as ParticipantStatus[]).map((k) => {
              const list = groups[k];
              if (list.length === 0) return null;
              const meta = STATUS_META[k];
              const Icon = meta.icon;
              return (
                <div key={k}>
                  <p className="mb-1.5 flex items-center gap-1.5 text-[13px] font-extrabold" style={{ color: meta.color }}>
                    <Icon size={13} />
                    {meta.label} ({toFa(list.length)})
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {list.map((p) => {
                      const u = byId[p.personId];
                      const isRequired = meeting.requiredParticipants?.includes(p.personId);
                      return (
                        <span
                          key={p.personId}
                          className="flex items-center gap-2 rounded-full border border-cborder bg-ccard px-2.5 py-1.5 text-[13px] font-bold"
                        >
                          <Avatar name={u?.name ?? p.personId} color={u?.color ?? "#5b7291"} src={u?.photo ?? undefined} size={20} />
                          {u?.name ?? p.personId}
                          {p.role && p.role !== "member" && (
                            <span className="rounded-full bg-cprimary-soft px-2 py-0.5 text-[10.5px] font-extrabold text-cprimary">
                              {PARTICIPANT_ROLE_LABEL[p.role]}
                            </span>
                          )}
                          {isRequired && <Badge tone="warn">اجباری</Badge>}
                        </span>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* مهمانان بیرونی */}
      {guests.length > 0 && (
        <section className="mt-3">
          <h3 className="mb-2 flex items-center gap-2 text-[14.5px] font-extrabold">
            <Users size={15} className="text-cmuted" />
            مهمانان بیرونی
            <span className="num mr-auto text-[12.5px] font-bold text-cmuted">{toFa(guests.length)} نفر</span>
          </h3>
          <div className="flex flex-wrap gap-2">
            {guests.map((g) => (
              <span key={g.id} className="flex flex-col items-start rounded-xl border border-cborder bg-ccard px-3 py-2 text-[12.5px] font-bold">
                <span className="flex items-center gap-1.5">
                  {g.name}
                  {g.role !== "member" && (
                    <span className="rounded-full bg-cprimary-soft px-2 py-0.5 text-[10.5px] font-extrabold text-cprimary">
                      {PARTICIPANT_ROLE_LABEL[g.role]}
                    </span>
                  )}
                </span>
                <span className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[11px] font-semibold text-cmuted">
                  {g.position && <span>{g.position}</span>}
                  {g.org && <span>{g.org}</span>}
                  {g.mobile && (
                    <span dir="ltr" className="num">
                      {g.mobile}
                    </span>
                  )}
                </span>
              </span>
            ))}
          </div>
        </section>
      )}
    </>
  );
}
