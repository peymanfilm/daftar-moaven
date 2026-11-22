"use client";

// شیت اعضای رویداد (لمس آواتارها) — استخراج‌شده از MeetingCard (بدون تغییر رفتار)

import { useEffect } from "react";
import { X } from "lucide-react";
import type { Meeting } from "@/lib/types";
import { usePersonLookup } from "@/hooks/use-people";
import { Avatar } from "@/components/app/Avatar";
import { fmtTime, toFa } from "@/lib/format";
import { CARD_PARTICIPANT_STATUS as P_STATUS } from "@/lib/constants";
import { pushBackHandler } from "@/lib/back-handler";

// ---------------- شیت اعضای رویداد (لمس آواتارها) ----------------

export function MemberSheet({ meeting, onClose }: { meeting: Meeting | null; onClose: () => void }) {
  const personById = usePersonLookup();
  // دکمه بازگشت اندروید: شیت باز اول بسته می‌شود (الگوی مشترک Sheet)
  useEffect(() => {
    if (!meeting) return;
    return pushBackHandler(() => {
      onClose();
      return true;
    });
  }, [meeting, onClose]);

  if (!meeting) return null;
  return (
    <div className="fixed inset-0 z-50" role="dialog" aria-modal="true">
      <div className="absolute inset-0 bg-black/55" onClick={onClose} />
      <div className="slide-in absolute inset-x-0 bottom-0 mx-auto flex max-h-[72%] w-full max-w-[430px] flex-col overflow-hidden rounded-t-3xl border border-b-0 border-cborder bg-[var(--bg)]">
        {/* هدر */}
        <div className="flex items-start justify-between gap-2 border-b border-cborder px-4 pb-3 pt-3.5">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h3 className="text-[15.5px] font-extrabold text-ctext">اعضای رویداد</h3>
              <span className="num rounded-md bg-cprimary-soft px-1.5 py-0.5 text-[12px] font-extrabold text-cprimary">
                {toFa(meeting.participants.length)} نفر
              </span>
            </div>
            <p className="mt-0.5 truncate text-[12.5px] font-bold text-cmuted">
              {meeting.title} · {fmtTime(meeting.start)} تا {fmtTime(meeting.end)}
            </p>
          </div>
          <button
            onClick={onClose}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-cborder bg-ccard2 text-csoft transition-colors hover:text-cprimary"
            aria-label="بستن"
          >
            <X size={15} />
          </button>
        </div>
        {/* فهرست اعضا با عکس */}
        <div className="slim-scroll min-h-0 flex-1 overflow-y-auto px-4 pb-5 pt-1">
          {meeting.participants.map((p) => {
            const person = personById(p.personId);
            const st = P_STATUS[p.status];
            return (
              <div key={p.personId} className="flex items-center gap-2.5 border-b border-cborder py-2.5 last:border-b-0">
                <Avatar name={person.name} color={person.color} src={person.photo} size={40} />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[14.5px] font-extrabold leading-5 text-ctext">{person.name}</div>
                  <div className="truncate text-[12.5px] font-bold text-cmuted">{person.role}</div>
                </div>
                <span className="flex shrink-0 items-center gap-1 text-[11.5px] font-extrabold" style={{ color: st.color }}>
                  <span className="h-1.5 w-1.5 rounded-full" style={{ background: st.color }} />
                  {st.label}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
