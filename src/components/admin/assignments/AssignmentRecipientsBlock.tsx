"use client";

// بخش مجری و رونوشت — چیپ‌های سه‌حالته در ستون راست؛ جدا شده از
// CreateAssignmentDialog به‌صورت مکانیکی (فقط جابجایی کد). state و هندلرهای
// cycleRole/roleStateOf در CreateAssignmentDialog می‌مانند و با همان نام پاس می‌شوند.

import { toFa } from "@/lib/format";
import { RoleChip } from "./create/shared";
import type { Candidate, RoleState } from "./create/doc-types";
import { errCls } from "./create/form-classes";

export function AssignmentRecipientsBlock({
  candidates,
  mainDgIds,
  ccDgIds,
  roleStateOf,
  cycleRole,
  errors,
}: {
  candidates: Candidate[];
  mainDgIds: string[];
  ccDgIds: string[];
  roleStateOf: (id: string) => RoleState;
  cycleRole: (id: string) => void;
  errors: Record<string, string>;
}) {
  return (
    <div id="f-mainDgIds" className="rounded-2xl border border-cborder bg-ccard px-3.5 py-3">
      <div className="mb-1 flex items-center justify-between">
        <span className="text-[13px] font-bold text-csoft">
          مجری و رونوشت <span className="text-cdanger" aria-hidden>*</span>
        </span>
        <span className="num text-[12px] font-bold text-cmuted">
          مجری {toFa(mainDgIds.length)} · رونوشت {toFa(ccDgIds.length)}
        </span>
      </div>
      <p className="mb-2 text-[12px] leading-5 text-cmuted">
        هر اداره کل با یک لمس نقش می‌گیرد: مجری ← رونوشت ← بدون نقش. «دفتر» هم می‌تواند مجری باشد.
      </p>
      {candidates.length === 0 ? (
        <p className="rounded-xl border border-dashed border-cborder px-3 py-2.5 text-center text-[12.5px] font-bold text-cmuted">
          مدیرکل فعالی ثبت نشده است — از بخش کاربران اضافه کنید
        </p>
      ) : (
        <div className="flex flex-wrap gap-1.5">
          {candidates.map((c) => (
            <RoleChip key={c.id} candidate={c} state={roleStateOf(c.id)} onCycle={() => cycleRole(c.id)} />
          ))}
        </div>
      )}
      {errors.mainDgIds && (
        <p role="alert" className={errCls}>
          {errors.mainDgIds}
        </p>
      )}
    </div>
  );
}
