"use client";

// بخش «تکالیف ماموریت» — از MissionDetailDialog جدا شده (بخش تکالیف)
import type { Dispatch, SetStateAction } from "react";
import { ClipboardList, Link2, Unlink } from "lucide-react";
import { ASSIGNMENT_STATUS_LABEL, type Assignment } from "@/lib/types";
import { fmtJDate } from "@/lib/jalali";
import { toFa } from "@/lib/format";
import { AdminButton, Badge } from "../../../ui";

export function MissionAssignmentsSection({
  missionAssignments,
  unlink,
  setLinkOpen,
}: {
  missionAssignments: Assignment[];
  unlink: (a: Assignment) => Promise<void>;
  setLinkOpen: Dispatch<SetStateAction<boolean>>;
}) {
  return (
    <>
      {/* تکالیف ماموریت */}
      <section className="mt-4">
        <div className="mb-2 flex items-center justify-between">
          <h3 className="flex items-center gap-2 text-[15px] font-extrabold">
            <ClipboardList size={15} style={{ color: "var(--indigo)" }} />
            تکالیف و کارهای سفر
            <span className="num text-[12.5px] font-bold text-cmuted">{toFa(missionAssignments.length)} مورد</span>
          </h3>
          <AdminButton onClick={() => setLinkOpen(true)}>
            <Link2 size={13} />
            پیوند تکلیف
          </AdminButton>
        </div>
        {missionAssignments.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-cborder bg-ccard2/50 px-4 py-4 text-center text-[13.5px] font-bold text-cmuted">
            تکلیفی به این ماموریت پیوند نخورده است
          </p>
        ) : (
          <div className="space-y-2">
            {missionAssignments.map((a) => (
              <div key={a.id} className="flex items-center gap-3 rounded-2xl border border-cborder bg-ccard2 px-3.5 py-2.5">
                <div className="min-w-0 flex-1">
                  <span className="block truncate text-[14.5px] font-extrabold">{a.title}</span>
                  <span className="mt-0.5 flex items-center gap-2 text-[12px] font-bold text-cmuted">
                    <Badge tone={a.status === "archived" ? "neutral" : a.status === "active" ? "primary" : "warn"}>
                      {ASSIGNMENT_STATUS_LABEL[a.status]}
                    </Badge>
                    <span className="num">مهلت: {fmtJDate(a.deadlineDateKey, { withYear: false })}</span>
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => void unlink(a)}
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-cborder bg-ccard text-cmuted transition-colors hover:text-cdanger"
                  aria-label="بازکردن پیوند"
                >
                  <Unlink size={13} />
                </button>
              </div>
            ))}
          </div>
        )}
      </section>
    </>
  );
}
