"use client";

// برگه پیوند تکالیف موجود به ماموریت — استخراج‌شده به‌صورت مکانیکی از MissionsScreen.
import { useMemo } from "react";
import { Check } from "lucide-react";
import { toast } from "sonner";
import { useApp } from "@/lib/store";
import { ASSIGNMENT_STATUS_LABEL, type Assignment, type Mission } from "@/lib/types";
import { toFa } from "@/lib/format";
import { Sheet } from "./Pickers";

/** برگه پیوند تکالیف موجود به ماموریت */
export function LinkAssignmentSheet({
  mission,
  onClose,
  onLink,
}: {
  mission: Mission | null;
  onClose: () => void;
  onLink: (assignmentId: string, missionId: string | undefined) => void;
}) {
  const assignments = useApp((s) => s.assignments);
  const live = useMemo(
    () => assignments.filter((a: Assignment) => a.status !== "archived"),
    [assignments],
  );

  return (
    <Sheet open={!!mission} onClose={onClose} title="پیوند تکلیف به ماموریت">
      <p className="mb-2.5 text-[12.5px] font-bold leading-5 text-cmuted">
        تکلیف را بزنید تا به «{mission?.title}» پیوند بخورد؛ تکالیف متصل با علامت تایید مشخص‌اند.
      </p>
      <div className="slim-scroll max-h-[52dvh] space-y-2 overflow-y-auto pb-2">
        {live.length === 0 && (
          <p className="rounded-xl border border-dashed border-cborder px-4 py-5 text-center text-[13.5px] font-bold text-cmuted">
            تکلیف فعالی برای پیوند وجود ندارد
          </p>
        )}
        {live.map((a) => {
          const linked = mission ? a.missionId === mission.id : false;
          return (
            <button
              key={a.id}
              onClick={() => {
                if (!mission) return;
                onLink(a.id, linked ? undefined : mission.id);
                toast.success(linked ? "پیوند تکلیف باز شد" : "تکلیف به ماموریت پیوند خورد");
              }}
              className={
                "flex w-full items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-right transition-colors " +
                (linked ? "border-cprimary bg-cprimary-soft" : "border-cborder bg-ccard2 hover:border-cprimary/40")
              }
            >
              <span className="min-w-0">
                <span className="block truncate text-[14px] font-bold text-ctext">{a.title}</span>
                <span className="num mt-0.5 block text-[11.5px] font-bold text-cmuted">
                  {toFa(a.progress)}٪ · {ASSIGNMENT_STATUS_LABEL[a.status]}
                </span>
              </span>
              <span
                className={
                  "flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 transition-colors " +
                  (linked ? "border-cprimary bg-cprimary text-white" : "border-cmuted/50 text-transparent")
                }
              >
                <Check size={13} />
              </span>
            </button>
          );
        })}
      </div>
    </Sheet>
  );
}
