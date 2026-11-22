"use client";

// اجزای نمایشی مشترک فرم تکلیف — از NewAssignmentOverlay جدا شده (طرح تقسیم، ردیف ۴)
import { IMPORTANCE_STYLE } from "@/lib/constants";
import { IMPORTANCE_LABEL, type Importance } from "@/lib/types";
export function ImportanceBadge({ importance }: { importance: Importance }) {
  const st = IMPORTANCE_STYLE[importance];
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[12px] font-bold border-cborder/40`} style={{ color: st.color, background: st.soft }}>
      {IMPORTANCE_LABEL[importance]}
    </span>
  );
}
