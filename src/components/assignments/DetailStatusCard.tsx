"use client";

import { Archive, StickyNote, Timer } from "lucide-react";
import { ASSIGNMENT_STATUS_LABEL, DOC_TYPE_LABEL, type Assignment } from "@/lib/types";
import { DOC_FIELD, IMPORTANCE_STYLE } from "@/lib/constants";
import { fmtTime } from "@/lib/format";
import { fmtJDate } from "@/lib/jalali";

export function DetailStatusCard({
  a,
  isDecisionMaker,
  isActor,
  late,
  soon,
  bannerText,
}: {
  a: Assignment;
  isDecisionMaker: boolean;
  isActor: boolean;
  late: boolean;
  soon: boolean;
  bannerText: string;
}) {
  const imp = IMPORTANCE_STYLE[a.importance];
  return (
    <>
        {/* نمایش نقش واقعی کاربر — تعیین‌کنندهٔ بخش‌های قابل اقدام */}
        <div className="flex items-center gap-2">
          <span className="text-[12px] text-cmuted">نقش شما:</span>
          <span className="rounded-full border border-cprimary bg-cprimary-soft px-2.5 py-1 text-[12px] font-bold text-cprimary">
            {isDecisionMaker ? "مدیریت دفتر" : isActor ? "مدیر اجرایی" : "ناظر"}
          </span>
        </div>

        {/* عنوان و وضعیت */}
        <section className="glass-card px-4 py-3.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <span
              className="rounded-full px-2 py-0.5 text-[11.5px] font-bold"
              style={{ background: imp.soft, color: imp.color }}
            >
              {imp.label}
            </span>
            <span className="rounded-full border border-cborder bg-ccard2 px-2 py-0.5 text-[11.5px] font-bold text-csoft">
              {DOC_TYPE_LABEL[a.docType]}
            </span>
            <span
              className={
                "rounded-full px-2 py-0.5 text-[11.5px] font-bold " +
                (a.status === "active"
                  ? "bg-csuccess/10 text-csuccess"
                  : a.status === "archived"
                    ? "bg-cmuted/15 text-cmuted"
                    : "bg-cwarn/10 text-cwarn")
              }
            >
              {ASSIGNMENT_STATUS_LABEL[a.status]}
            </span>
          </div>
          <h2 className="mt-2 text-[18px] font-extrabold leading-7">{a.title}</h2>
          <div className="num mt-1 flex items-center gap-1.5 text-[12.5px] text-cmuted">
            <StickyNote size={12} />
            {a.docType === "verbal"
              ? `دستور شفاهی${a.orderMin != null ? ` — ساعت ${fmtTime(a.orderMin)}` : ""}`
              : `${DOC_FIELD[a.docType].numLabel}: ${a.letterNo}`}
          </div>
          {a.docContext && (
            <div className="flex items-center gap-1.5 text-[12.5px] text-cmuted">
              {DOC_FIELD[a.docType].ctxLabel}: {a.docContext}
            </div>
          )}
        </section>

        {/* شمارشگر معکوس مهلت / اطلاعات خاتمه */}
        {a.status !== "archived" ? (
          <div
            className={
              "flex items-center gap-2.5 rounded-2xl border p-3 " +
              (late
                ? "border-cdanger text-cdanger"
                : soon
                  ? "border-cwarn/40 text-cwarn"
                  : "border-csuccess/40 text-csuccess")
            }
            role="status"
          >
            <Timer size={18} className="shrink-0" aria-hidden />
            <span className="num text-[14.5px] font-extrabold">{bannerText}</span>
          </div>
        ) : (
          <div className="flex items-center gap-2.5 rounded-2xl border border-cborder bg-ccard2 p-3" role="status">
            <Archive size={16} className="shrink-0 text-cmuted" aria-hidden />
            <span className="num text-[13.5px] font-bold text-cmuted">
              خاتمه‌یافته و بایگانی‌شده{a.closedDateKey ? ` — ${fmtJDate(a.closedDateKey)}` : ""}
            </span>
          </div>
        )}
    </>
  );
}
