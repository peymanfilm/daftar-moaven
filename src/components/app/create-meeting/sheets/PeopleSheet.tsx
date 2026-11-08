"use client";

import { Avatar } from "@/components/app/Avatar";
import { Check, Plus, Users, X } from "lucide-react";
import { conflictsFor } from "@/lib/scheduling";
import { useMe, usePeople, usePersonLookup } from "@/hooks/use-people";
import { useApp, isAdminRole } from "@/lib/store";
import { Sheet } from "../../Pickers";
import { fmtTime } from "@/lib/format";
import React, { useCallback, useMemo, useState } from "react";

export interface PeopleSheetProps {
  open: boolean;
  onClose: () => void;
  participants: string[];
  setParticipants: (ids: string[]) => void;
  requiredParticipants: string[];
  setRequiredParticipants: (ids: string[]) => void;
  dateKey: string;
  start: number;
  end: number;
  editingId?: string;
}

export function PeopleSheet({
  open,
  onClose,
  participants,
  setParticipants,
  requiredParticipants,
  setRequiredParticipants,
  dateKey,
  start,
  end,
  editingId,
}: PeopleSheetProps) {
  const meetings = useApp((s) => s.meetings);
  const people = usePeople();
  const personById = usePersonLookup();
  // نقش کاربر جاری — مبنای محدودیت دعوت (دفتر همه را دعوت می‌کند)
  const me = useMe();
  const isOffice = isAdminRole(me);

  const [localParticipants, setLocalParticipants] = useState(participants);
  const [localRequired, setLocalRequired] = useState(requiredParticipants);

  // مدیرکل رئیس و سایر مدیران را نمی‌تواند دعوت کند (خودش مجاز است)؛
  // افراد انتخاب‌شده در حالت ویرایش همیشه نمایان می‌مانند.
  const selectable = useMemo(
    () =>
      people.filter(
        (p) =>
          (isOffice || p.kind !== "boss" || localParticipants.includes(p.id)) &&
          (isOffice || p.kind !== "director" || p.id === me?.id || localParticipants.includes(p.id)),
      ),
    [people, localParticipants, isOffice, me?.id],
  );

  const handleTogglePerson = useCallback(
    (pid: string) => {
      setLocalParticipants((ps) =>
        ps.includes(pid) ? ps.filter((x) => x !== pid) : [...ps, pid],
      );
    },
    [],
  );

  const handleToggleRequired = useCallback(
    (pid: string) => {
      setLocalRequired((rs) => (rs.includes(pid) ? rs.filter((x) => x !== pid) : [...rs, pid]));
    },
    [],
  );

  return (
    <Sheet open={open} onClose={onClose} title="انتخاب حاضرین">
      {/* انتخاب همه / لغو انتخاب همه — با یک کلیک (دستورالعمل فرم رویداد) */}
      {selectable.length > 0 && (
        <div className="flex items-center justify-between gap-2 px-1 pb-2">
          <span className="num text-[12.5px] font-bold text-cmuted">
            {localParticipants.length} از {selectable.length} نفر
          </span>
          <button
            type="button"
            onClick={() => {
              const allOn = localParticipants.length === selectable.length;
              setLocalParticipants(allOn ? [] : selectable.map((p) => p.id));
              if (!allOn) setLocalRequired(selectable.map((p) => p.id));
              else setLocalRequired([]);
            }}
            aria-pressed={localParticipants.length === selectable.length}
            className={
              "flex min-h-[40px] items-center gap-1.5 rounded-full border px-4 text-[13px] font-bold transition-colors active:scale-95 cursor-pointer " +
              (localParticipants.length === selectable.length
                ? "border-cprimary bg-cprimary text-white"
                : "border-cborder bg-ccard2 text-csoft")
            }
          >
            <Users size={14} aria-hidden />
            {localParticipants.length === selectable.length ? "لغو انتخاب همه" : "انتخاب همه"}
          </button>
        </div>
      )}
      <div className="slim-scroll max-h-[52dvh] space-y-2 overflow-y-auto pb-2">
        {selectable.length === 0 ? (
          <p className="rounded-xl border border-dashed border-cborder px-3 py-5 text-center text-[13px] text-cmuted">
            کاربری برای افزودن موجود نیست
          </p>
        ) : (
          selectable.map((p) => {
            const sel = localParticipants.includes(p.id);
            const required = localRequired.includes(p.id);
            const conflictsOfPerson = conflictsFor(meetings, p.id, dateKey, start, end);
            const hasConflict =
              conflictsOfPerson.length > 0 &&
              !(editingId && conflictsOfPerson.every((m) => m.id === editingId));
            return (
              <div
                key={p.id}
                className={
                  "flex items-center gap-1.5 rounded-xl border px-2 py-1.5 transition-colors " +
                  (sel ? "border-cprimary/50 bg-cprimary-soft" : "border-cborder bg-ccard2")
                }
              >
                <button
                  type="button"
                  onClick={() => handleTogglePerson(p.id)}
                  aria-pressed={sel}
                  className="flex min-h-[44px] min-w-0 flex-1 items-center gap-2.5 py-1 text-right"
                >
                  <Avatar name={p.name} color={p.color} src={p.photo} size={34} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[14px] font-bold">{p.name}</span>
                    <span className="block truncate text-[11.5px] text-cmuted">{p.role}</span>
                  </span>
                  {hasConflict && (
                    <span className="shrink-0 rounded-full bg-cdanger/12 px-1.5 py-0.5 text-[10.5px] font-bold text-cdanger">
                      مشغول
                    </span>
                  )}
                  <span
                    className={
                      "flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 transition-colors " +
                      (sel
                        ? "border-cprimary bg-cprimary text-white"
                        : "border-cmuted/40 text-transparent")
                    }
                    aria-hidden
                  >
                    <Check size={13} strokeWidth={3} />
                  </span>
                </button>
                {sel && (
                  <button
                    type="button"
                    onClick={() => handleToggleRequired(p.id)}
                    aria-pressed={required}
                    aria-label={`حضور اجباری ${p.name}`}
                    className={
                      "shrink-0 rounded-full border px-3 py-1.5 text-[11px] font-bold transition-colors min-h-[44px] focus:outline-none focus:ring-2 focus:ring-cwarn/30 " +
                      (required
                        ? "border-cwarn/50 bg-cwarn/15 text-cwarn"
                        : "border-cborder bg-ccard text-cmuted hover:text-csoft")
                    }
                  >
                    اجباری
                  </button>
                )}
              </div>
            );
          })
        )}
      </div>
      <button
        type="button"
        onClick={() => {
          setParticipants(localParticipants);
          setRequiredParticipants(localRequired);
          onClose();
        }}
        className="mt-3 flex min-h-[46px] w-full items-center justify-center rounded-xl bg-cprimary text-[15px] font-bold text-white transition-transform active:scale-[0.98]"
      >
        <span className="num ml-1">{localParticipants.length}</span> نفر انتخاب شد — تأیید
      </button>
    </Sheet>
  );
}