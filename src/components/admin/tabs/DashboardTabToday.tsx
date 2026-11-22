"use client";

// وضعیت امروز — برنامهٔ رویدادهای امروز و بار کاری مدیران
// (از DashboardTab جدا شده — انتقال صرف JSX، بدون تغییر منطق)

import type { Dispatch, SetStateAction } from "react";
import { AlertTriangle, CheckCircle2, ChevronLeft, MapPin, UserCheck } from "lucide-react";
import { AdminButton, AdminCard, SectionTitle } from "../ui";
import { fmtTime, toFa } from "@/lib/format";
import { meetingTone } from "@/lib/constants";
import { meetingBadgeLabel, type Meeting } from "@/lib/types";
import type { AdminTabKey } from "../AdminShell";
import type { DashTab } from "./DashboardTabMeta";
import type { AdminStats } from "@/lib/admin-api";

export function DashboardTabToday({
  todayMeetings,
  ongoingCount,
  nowMin,
  topWorkload,
  maxWorkload,
  setTab,
  onNavigate,
}: {
  todayMeetings: Meeting[];
  ongoingCount: number;
  nowMin: number;
  topWorkload: AdminStats["workload"];
  maxWorkload: number;
  setTab: Dispatch<SetStateAction<DashTab>>;
  onNavigate: (t: AdminTabKey) => void;
}) {
  return (
    <>
      {/* وضعیت امروز — برنامهٔ رویدادهای امروز + بار کاری مدیران */}
      <div className="grid gap-4 lg:grid-cols-2">
        <AdminCard>
          <div className="p-4">
            <SectionTitle
              title="وضعیت امروز"
              subtitle={
                todayMeetings.length > 0
                  ? `${toFa(todayMeetings.length)} رویداد امروز${ongoingCount > 0 ? ` — ${toFa(ongoingCount)} در جریان` : ""}`
                  : "امروز رویدادی ثبت نشده است"
              }
              action={
                <AdminButton tone="ghost" onClick={() => onNavigate("meetings")}>
                  همه
                  <ChevronLeft size={13} />
                </AdminButton>
              }
            />
            {todayMeetings.length === 0 ? (
              <p className="rounded-xl border border-dashed border-cborder px-4 py-6 text-center text-[13px] font-bold text-cmuted">
                تقویم امروز خالی است — روزی بدون رویداد
              </p>
            ) : (
              <ul className="slim-scroll max-h-64 space-y-2 overflow-y-auto" aria-label="برنامهٔ امروز">
                {todayMeetings.slice(0, 8).map((m) => {
                  // رنگ نوع از منبع یگانهٔ tone — چیپ ملایم (بدون زمینهٔ توپر متن‌سفید)
                  const t = meetingTone(m.type);
                  const ongoing = m.status === "scheduled" && m.start <= nowMin && nowMin < m.end;
                  const done = m.status === "done";
                  const progress =
                    ongoing && m.end > m.start ? Math.min(100, Math.max(0, ((nowMin - m.start) / (m.end - m.start)) * 100)) : 0;
                  return (
                    <li key={m.id}>
                      <button
                        type="button"
                        onClick={() => onNavigate("meetings")}
                        className={
                          "relative flex w-full cursor-pointer items-center gap-3 overflow-hidden rounded-xl border border-cborder bg-ccard2 px-3 py-2.5 text-right transition-colors hover:border-cprimary/40 " +
                          (done ? "opacity-70" : "")
                        }
                      >
                        <span className="num ltr w-11 shrink-0 text-[13.5px] font-extrabold text-ctext">
                          {fmtTime(m.start)}
                        </span>
                        <span className="h-9 w-1.5 shrink-0 rounded-full" style={{ background: t.color }} aria-hidden />
                        <span className="min-w-0 flex-1">
                          <span className="flex items-center gap-1.5">
                            <span className="truncate text-[14px] font-bold text-ctext">{m.title}</span>
                            {ongoing && (
                              <span
                                className="flex shrink-0 items-center gap-1 rounded-full px-1.5 py-0.5 text-[10.5px] font-black"
                                style={{
                                  background: "color-mix(in srgb, var(--success) 14%, transparent)",
                                  color: "var(--success)",
                                }}
                              >
                                <span
                                  className="pulse-dot h-1.5 w-1.5 shrink-0 rounded-full"
                                  style={{ background: "var(--success)" }}
                                  aria-hidden
                                />
                                در جریان
                              </span>
                            )}
                            {done && <CheckCircle2 size={13} className="shrink-0 text-csuccess" aria-hidden />}
                          </span>
                          {m.location && (
                            <span className="mt-0.5 flex items-center gap-1 text-[12px] text-cmuted">
                              <MapPin size={10} />
                              {m.location}
                            </span>
                          )}
                        </span>
                        <span
                          className="shrink-0 rounded-full px-2 py-0.5 text-[11px] font-bold"
                          style={{ background: t.soft, color: t.color }}
                        >
                          {meetingBadgeLabel(m.type)}
                        </span>

                        {/* نوار پیشرفت زندهٔ رویداد در جریان — هم‌راستا با موبایل */}
                        {ongoing && (
                          <div
                            className="absolute inset-x-0 bottom-0 h-[2px]"
                            style={{ background: t.soft }}
                            role="progressbar"
                            aria-valuenow={Math.round(progress)}
                            aria-valuemin={0}
                            aria-valuemax={100}
                            aria-label="پیشرفت رویداد"
                          >
                            <div
                              className="h-full transition-[width] duration-1000"
                              style={{ width: `${progress}%`, background: t.color }}
                            />
                          </div>
                        )}
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </AdminCard>

        <AdminCard>
          <div className="p-4">
            <SectionTitle
              title="بار کاری مدیران"
              subtitle="تکالیف فعال به تفکیک مسئول — پنج نفر نخست"
              action={
                <AdminButton tone="ghost" onClick={() => setTab("performance")}>
                  جدول کامل
                  <ChevronLeft size={13} />
                </AdminButton>
              }
            />
            {topWorkload.length === 0 ? (
              <p className="rounded-xl border border-dashed border-cborder px-4 py-6 text-center text-[13px] font-bold text-cmuted">
                تکلیف فعالی ثبت نشده است
              </p>
            ) : (
              <ul className="space-y-2.5" aria-label="بار کاری مدیران">
                {topWorkload.map((w) => {
                  const pct = Math.round((w.active / maxWorkload) * 100);
                  return (
                    <li key={w.userId} className="flex items-center gap-3">
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-cprimary-soft text-cprimary" aria-hidden>
                        <UserCheck size={14} />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="truncate text-[13.5px] font-bold text-ctext">{w.name}</span>
                          <span className="num shrink-0 text-[13px] font-extrabold text-cprimary">
                            {toFa(w.active)}
                          </span>
                        </div>
                        <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-ccard2">
                          <div
                            className="h-full rounded-full bg-cprimary transition-[width] duration-500"
                            style={{ width: `${pct}%` }}
                            role="progressbar"
                            aria-valuenow={w.active}
                            aria-valuemin={0}
                            aria-valuemax={maxWorkload}
                          />
                        </div>
                        {w.overdue > 0 && (
                          <span className="mt-0.5 flex items-center gap-1 text-[11.5px] font-bold text-cdanger">
                            <AlertTriangle size={10} />
                            {toFa(w.overdue)} تأخیردار
                          </span>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </AdminCard>
      </div>
    </>
  );
}
