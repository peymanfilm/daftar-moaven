"use client";

import { useState } from "react";
import { Check, MapPin } from "lucide-react";
import { useApp } from "@/lib/store";
import { Sheet } from "../../Pickers";
import React from "react";

export interface LocationSheetProps {
  open: boolean;
  onClose: () => void;
  value: string;
  onChange: (location: string) => void;
}

export function LocationSheet({ open, onClose, value, onChange }: LocationSheetProps) {
  const locations = useApp((s) => s.locations);
  const [custom, setCustom] = useState("");

  return (
    <Sheet open={open} onClose={onClose} title="محل برگزاری">
      {/* مکان آزاد — جلسه می‌تواند در معاونت یا سازمان دیگری برگزار شود */}
      <div className="flex gap-2 px-1 pb-2">
        <input
          value={custom}
          onChange={(e) => setCustom(e.target.value)}
          placeholder="نام مکان دلخواه — مثال: سالن فرمانداری"
          className="min-w-0 flex-1 rounded-xl border border-cborder bg-ccard2 px-3 py-2.5 text-[14px] font-semibold outline-none focus:border-cprimary/60"
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              const name = custom.trim();
              if (!name) return;
              onChange(name);
              setCustom("");
              onClose();
            }
          }}
        />
        <button
          type="button"
          onClick={() => {
            const name = custom.trim();
            if (!name) return;
            onChange(name);
            setCustom("");
            onClose();
          }}
          aria-label="ثبت مکان دلخواه"
          className="flex h-[44px] shrink-0 items-center gap-1 rounded-xl bg-cprimary px-3.5 text-[13.5px] font-bold text-white transition-transform active:scale-95"
        >
          <MapPin size={14} aria-hidden />
          ثبت
        </button>
      </div>
      <div className="slim-scroll max-h-[52dvh] space-y-2 overflow-y-auto pb-2">
        {locations.map((loc) => {
          const sel = value === loc.name;
          return (
            <button
              key={loc.name}
              type="button"
              onClick={() => {
                onChange(loc.name);
                onClose();
              }}
              className={
                "flex min-h-[48px] w-full items-center justify-between rounded-xl border px-3.5 py-2.5 text-right transition-colors " +
                (sel
                  ? "border-cprimary bg-cprimary-soft text-cprimary"
                  : "border-cborder bg-ccard2 text-csoft hover:border-cprimary/40")
              }
            >
              <span className="text-[14.5px] font-bold">{loc.name}</span>
              {sel && <Check size={16} aria-hidden />}
            </button>
          );
        })}
      </div>
    </Sheet>
  );
}