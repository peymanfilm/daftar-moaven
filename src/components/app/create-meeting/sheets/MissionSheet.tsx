"use client";

import { Check } from "lucide-react";
import { useApp } from "@/lib/store";
import { fmtJDate } from "@/lib/jalali";
import { Sheet } from "../../Pickers";
import React from "react";

export interface MissionSheetProps {
  open: boolean;
  onClose: () => void;
  value: string;
  onChange: (missionId: string) => void;
}

export function MissionSheet({ open, onClose, value, onChange }: MissionSheetProps) {
  const missions = useApp((s) => s.missions);

  return (
    <Sheet open={open} onClose={onClose} title="مأموریت مرتبط">
      <div className="slim-scroll max-h-[52dvh] space-y-2 overflow-y-auto pb-2">
        {missions.length === 0 ? (
          <p className="rounded-xl border border-dashed border-cborder px-3 py-5 text-center text-[13px] text-cmuted">
            هنوز مأموریتی ثبت نشده
          </p>
        ) : (
          missions.map((m) => {
            const sel = m.id === value;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => {
                  onChange(m.id);
                  onClose();
                }}
                className={
                  "flex min-h-[56px] w-full items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-right transition-colors " +
                  (sel
                    ? "border-cprimary bg-cprimary-soft"
                    : "border-cborder bg-ccard2 hover:border-cprimary/40")
                }
              >
                <span className="min-w-0">
                  <span className="block truncate text-[14.5px] font-bold">{m.title}</span>
                  <span className="num mt-0.5 block truncate text-[11.5px] text-cmuted">
                    {m.destination} — {fmtJDate(m.startDateKey, { withYear: false })} تا{" "}
                    {fmtJDate(m.endDateKey, { withYear: false })}
                  </span>
                </span>
                {sel && <Check size={16} className="shrink-0 text-cprimary" aria-hidden />}
              </button>
            );
          })
        )}
      </div>
    </Sheet>
  );
}