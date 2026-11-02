"use client";

import { Check } from "lucide-react";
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

  return (
    <Sheet open={open} onClose={onClose} title="محل برگزاری">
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