"use client";

// کارت مرکزی صفحهٔ اصلی پنل — وضعیت زندهٔ مدیران کل و فهرست جلسات امروز
// از HomeTab جدا شده (فقط جابه‌جایی کد بدون تغییر رفتار).
// داده‌ها (directors و todayMeetings) نزد HomeTab محاسبه می‌شوند و با props می‌آیند.

import { ArrowLeft, Clock3, Users } from "lucide-react";
import type { Meeting } from "@/lib/types";
import type { ServerUser } from "@/lib/endpoints";
import { fmtTime } from "@/lib/format";
import type { AdminTabKey } from "../AdminShell";
import { Avatar } from "@/components/app/Avatar";

type ManagerState = { state: "meeting" | "free" | "out"; text: string; meetingTitle: string };

export function DirectorsCard({
  directors,
  todayMeetings,
  onNavigate,
}: {
  directors: { person: ServerUser; state: ManagerState }[];
  todayMeetings: Meeting[];
  onNavigate: (t: AdminTabKey) => void;
}) {
  return (
    <article className="flex h-full flex-col rounded-[26px] border border-cborder bg-ccard p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-cprimary-soft text-cprimary" aria-hidden>
            <Users size={20} />
          </span>
          <div className="min-w-0">
            <p className="text-[11.5px] font-bold tracking-wide text-cmuted">وضعیت زنده</p>
            <h2 className="text-[20px] font-black leading-tight text-ctext">مدیران کل</h2>
          </div>
        </div>
        <span className="flex shrink-0 items-center gap-1.5 rounded-full border border-csuccess/40 bg-csuccess/10 px-2.5 py-1 text-[11px] font-bold text-csuccess">
          <span className="h-1.5 w-1.5 rounded-full bg-csuccess pulse-dot" aria-hidden />
          زنده
        </span>
      </div>

      {directors.length === 0 ? (
        <p className="mt-4 rounded-2xl border border-dashed border-cborder px-4 py-8 text-center text-[13px] font-bold text-cmuted">
          مدیری برای نمایش نیست
        </p>
      ) : (
        <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
          {directors.map(({ person: p, state: st }) => {
            const isMeeting = st.state === "meeting";
            const isOut = st.state === "out";
            const pill = isMeeting
              ? { bg: "bg-cdanger/10", color: "text-cdanger", dot: "bg-cdanger", label: "در جلسه" }
              : isOut
                ? { bg: "bg-cmuted/10", color: "text-cmuted", dot: "bg-cmuted", label: "خارج" }
                : { bg: "bg-csuccess/10", color: "text-csuccess", dot: "bg-csuccess", label: "آزاد" };
            return (
              <div
                key={p.id}
                className={`rounded-2xl border p-3 ${
                  isMeeting
                    ? "border-cdanger/25 bg-cdanger/5"
                    : isOut
                      ? "border-cborder bg-ccard2"
                      : "border-csuccess/20 bg-csuccess/5"
                }`}
              >
                <div className="flex items-center gap-3">
                  <div className="relative shrink-0">
                    <Avatar name={p.name} color={p.color} src={p.photo ?? undefined} size={64} />
                    <span className={`absolute -bottom-0.5 left-0 h-3.5 w-3.5 rounded-full border-2 border-ccard ${pill.dot}`} aria-hidden />
                  </div>
                  <div className="min-w-0 flex-1">
                    <h3 className="truncate text-[15px] font-extrabold text-ctext">{p.name}</h3>
                    <p className="truncate text-[11.5px] text-cmuted">{p.roleTitle}</p>
                  </div>
                  <span className={`flex shrink-0 items-center gap-1 rounded-full px-2 py-1 text-[10.5px] font-extrabold ${pill.bg} ${pill.color}`}>
                    <span className={`h-1 w-1 rounded-full ${pill.dot}`} aria-hidden />
                    {pill.label}
                  </span>
                </div>
                <div className="mt-2.5 flex items-center gap-1.5 text-[11.5px] font-bold text-csoft">
                  <Clock3 size={12} aria-hidden />
                  <span className="num truncate">{st.text}</span>
                </div>
                {st.meetingTitle && (
                  <p className="mt-1 truncate text-[12.5px] font-bold text-ctext" title={st.meetingTitle}>
                    {st.meetingTitle}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      )}

      <div className="mt-5 border-t border-cborder pt-4">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-[14.5px] font-extrabold text-ctext">جلسات امروز</h3>
          <button
            type="button"
            onClick={() => onNavigate("meetings")}
            className="flex cursor-pointer items-center gap-1 rounded-lg px-1.5 py-1 text-[12.5px] font-bold text-cprimary transition-opacity hover:opacity-80"
          >
            همهٔ جلسات
            <ArrowLeft size={13} aria-hidden />
          </button>
        </div>
        {todayMeetings.length === 0 ? (
          <p className="mt-2 rounded-xl bg-ccard2 px-3 py-3 text-center text-[12.5px] font-bold text-cmuted">
            جلسه‌ای برای امروز ثبت نشده است
          </p>
        ) : (
          <ul className="mt-2 space-y-1.5">
            {todayMeetings.slice(0, 3).map((m) => (
              <li key={m.id}>
                <button
                  type="button"
                  onClick={() => onNavigate("meetings")}
                  className="flex w-full cursor-pointer items-center gap-2.5 rounded-xl border border-cborder bg-ccard2 px-3 py-2 text-right transition-colors hover:border-cprimary/40"
                >
                  <span className="num shrink-0 rounded-lg bg-cprimary-soft px-2 py-1 text-[11.5px] font-extrabold text-cprimary">
                    {fmtTime(m.start)}
                  </span>
                  <span className="min-w-0 flex-1 truncate text-[13px] font-bold text-ctext">{m.title}</span>
                  <span className="num shrink-0 text-[11px] text-cmuted">{fmtTime(m.end)}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </article>
  );
}
