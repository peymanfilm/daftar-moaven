"use client";

// بخش «مجری و رونوشت» فرم ثبت دستور — چیپ سه‌حالته: هر لمس نقش را عوض می‌کند
// (جدا شده از NewAssignmentOverlay.tsx — فقط انتقال کد؛ نام props با شناسه‌های محلی اصلی یکسان است)

import type { Dispatch, SetStateAction } from "react";
import { UserCheck } from "lucide-react";
import { toFa } from "@/lib/format";
import { Avatar } from "@/components/app/Avatar";
import type { Candidate, RoleState } from "./new-assignment-meta";

export function ExecutorsSection({
  candidates,
  mainDgIds,
  ccDgIds,
  setMainDgIds,
  setCcDgIds,
  clearError,
  errors,
}: {
  candidates: Candidate[];
  mainDgIds: string[];
  ccDgIds: string[];
  setMainDgIds: Dispatch<SetStateAction<string[]>>;
  setCcDgIds: Dispatch<SetStateAction<string[]>>;
  clearError: (key: string) => void;
  errors: Record<string, string>;
}) {
  /** چرخش نقش چیپ سه‌حالته: بدون نقش ← مجری ← رونوشت ← بدون نقش */
  const cycleRole = (id: string) => {
    const isExec = mainDgIds.includes(id);
    const isCc = ccDgIds.includes(id);
    if (!isExec && !isCc) {
      setMainDgIds((ids) => [...ids, id]);
      clearError("mainDgIds");
    } else if (isExec) {
      setMainDgIds((ids) => ids.filter((x) => x !== id));
      setCcDgIds((ids) => (ids.includes(id) ? ids : [...ids, id]));
    } else {
      setCcDgIds((ids) => ids.filter((x) => x !== id));
    }
  };
  const roleStateOf = (id: string): RoleState =>
    mainDgIds.includes(id) ? "exec" : ccDgIds.includes(id) ? "cc" : "none";

  return (
    <section className="glass-card px-4 py-3.5">
      <div className="mb-2.5 flex items-center justify-between">
        <label className="flex items-center gap-2 text-[14.5px] font-bold">
          <UserCheck size={15} className="text-cprimary" aria-hidden />
          مجری و رونوشت
          <span className="text-cdanger" aria-hidden>*</span>
          <span className="text-[11.5px] font-bold text-cdanger">ضروری</span>
        </label>
        <span className="num text-[11.5px] font-bold text-cmuted">
          مجری: {toFa(mainDgIds.length)} · رونوشت: {toFa(ccDgIds.length)}
        </span>
      </div>
      <p className="mb-2 text-[11.5px] leading-4 text-cmuted">
        هر اداره کل با یک لمس نقش می‌گیرد: مجری ← رونوشت ← بدون نقش. «دفتر» هم می‌تواند مجری باشد.
      </p>
      <div className="flex flex-wrap gap-2">
        {candidates.map((c) => {
          const state = roleStateOf(c.id);
          const cls =
            state === "exec"
              ? "border-cprimary bg-cprimary text-white"
              : state === "cc"
                ? "border-cprimary/40 bg-cprimary-soft text-cprimary"
                : "border-cborder bg-ccard2 text-csoft";
          const text = state === "exec" ? `مجری: ${c.label}` : state === "cc" ? `رونوشت: ${c.label}` : c.label;
          const stateLabel = state === "exec" ? "مجری" : state === "cc" ? "رونوشت" : "بدون نقش";
          return (
            <button
              key={c.id}
              onClick={() => cycleRole(c.id)}
              aria-label={`${c.label} — نقش فعلی: ${stateLabel}؛ با لمس، نقش بعدی اعمال می‌شود`}
              title={stateLabel}
              className={
                "flex min-h-[42px] max-w-full items-center gap-2 rounded-full border px-3 py-1.5 text-[12.5px] font-bold transition-all active:scale-95 " +
                cls
              }
            >
              <Avatar name={c.avatarName} color={c.color} src={c.photo} size={22} />
              <span className="truncate">{text}</span>
            </button>
          );
        })}
      </div>
      {errors.mainDgIds && (
        <p role="alert" className="mt-1.5 text-[11.5px] font-bold text-cdanger">
          {errors.mainDgIds}
        </p>
      )}
    </section>
  );
}
