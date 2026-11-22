"use client";

// نمای «طرح‌ها» پنجرهٔ «مصوبات» — گروه‌بندی فازبندی به تفکیک طرح (زیرمؤلفهٔ خودکفا)
// (جابه‌جایی‌شده از CouncilsPane.tsx — فقط-جابه‌جایی، بدون تغییر رفتار)

import { Layers } from "lucide-react";
import { toFa } from "@/lib/format";
import type { Assignment, Person } from "@/lib/types";
import { ListEmptyState } from "./shared";
import { councilStateOf } from "./CouncilsMeta";

export function CouncilsPlansView({
  plans,
  now,
  personById,
  onOpenDetail,
}: {
  plans: { title: string; items: Assignment[]; phasesTotal: number; phasesDone: number; progressSum: number }[];
  now: Date;
  personById: (id: string) => Person;
  onOpenDetail: (id: string) => void;
}) {
  if (plans.length === 0) {
    return (
      <ListEmptyState
        icon={<Layers size={26} />}
        title="طرحی ثبت نشده است"
        hint="در فرم مصوبه، فیلد «طرح مرتبط» را پر کنید؛ طرح‌هایی که در هیچ پروژه‌ای ثبت نشده‌اند هم با تایپ آزاد همین‌جا دیده می‌شوند."
      />
    );
  }
  return (
    <div className="space-y-3">
      {plans.map((p) => {
        const avg = p.items.length ? Math.round(p.progressSum / p.items.length) : 0;
        return (
          <section key={p.title} className="rounded-2xl border border-cborder bg-ccard2 p-3.5">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-cprimary-soft text-cprimary"
                aria-hidden
              >
                <Layers size={17} />
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[14.5px] font-extrabold text-ctext">{p.title}</p>
                <p className="num text-[11.5px] font-bold text-cmuted">
                  {toFa(p.items.length)} مصوبه — فازها: {toFa(p.phasesDone)}/{toFa(p.phasesTotal)}
                </p>
              </div>
              <div className="flex w-36 items-center gap-2">
                <span className="h-2 flex-1 overflow-hidden rounded-full bg-cmuted/15">
                  <span className="block h-full rounded-full bg-cprimary" style={{ width: `${avg}%` }} />
                </span>
                <span className="num text-[11.5px] font-bold text-cmuted">٪{toFa(avg)}</span>
              </div>
            </div>
            <ul className="mt-2.5 space-y-1.5">
              {[...p.items]
                .sort((a, b) =>
                  (a.deadlineDateKey + String(a.deadlineMin).padStart(4, "0")).localeCompare(
                    b.deadlineDateKey + String(b.deadlineMin).padStart(4, "0"),
                  ),
                )
                .map((a) => {
                  const steps = a.council?.steps ?? [];
                  const done = steps.filter((x) => x.done).length;
                  const st = councilStateOf(a, now);
                  return (
                    <li key={a.id}>
                      <button
                        type="button"
                        onClick={() => onOpenDetail(a.id)}
                        className="flex w-full flex-wrap items-center gap-x-2 gap-y-1 rounded-xl border border-cborder bg-ccard px-3 py-2 text-right transition-colors hover:border-cprimary/40"
                      >
                        <span className="min-w-0 flex-1 truncate text-[13px] font-bold text-ctext">
                          {a.council?.subject ?? a.title}
                        </span>
                        <span className="truncate text-[11.5px] font-semibold text-cmuted">
                          {personById(a.mainDgId).name}
                        </span>
                        <span className="num rounded-full bg-cmuted/12 px-2 py-0.5 text-[11px] font-bold text-cmuted">
                          فاز {toFa(done)}/{toFa(steps.length)}
                        </span>
                        <span
                          className={
                            "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold " +
                            (st === "done"
                              ? "bg-csuccess/12 text-csuccess"
                              : st === "late"
                                ? "bg-cdanger/12 text-cdanger"
                                : "bg-cprimary-soft text-cprimary")
                          }
                        >
                          {st === "done" ? "تکمیل" : st === "late" ? "تأخیر" : "باز"}
                        </span>
                      </button>
                    </li>
                  );
                })}
            </ul>
          </section>
        );
      })}
      <p className="text-[11.5px] leading-5 text-cmuted">
        طرح‌های این نما از فیلد «طرح مرتبط» فرم مصوبه می‌آیند؛ مصوبات بدون طرح در نمای کارت و جدول هستند. کم‌پیشرفت‌ترین طرح بالای فهرست است.
      </p>
    </div>
  );
}
