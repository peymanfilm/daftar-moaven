"use client";

import { AlertTriangle } from "lucide-react";
import React from "react";

export function ErrorLine({ id, children }: { id: string; children: React.ReactNode }) {
  return (
    <p id={id} role="alert" className="mt-1.5 flex items-center gap-1 text-[10px] font-bold text-cdanger">
      <AlertTriangle size={11} aria-hidden />
      {children}
    </p>
  );
}