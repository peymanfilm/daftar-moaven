"use client";

// جستجوی سراسری رویدادها — اورلی تمام‌صفحه از کارساز
// جستجو در: عنوان، مکان، نوع رویداد و نام اعضا + بازه‌های سریع (آینده/این هفته/این ماه/گذشته/همه)
// طراحی تخت هماهنگ با کارساز: بدون گرادیان، بدون سایه

import { useMemo, useState } from "react";
import { ArrowRight, CalendarX2, CheckCircle2, MapPin, Search, XCircle } from "lucide-react";
import type { Meeting } from "@/lib/types";
import { MEETING_TYPE_LABEL, MEETING_STATUS_META, isPrayerMeeting, type MeetingStatus } from "@/lib/types";
import { usePersonLookup } from "@/hooks/use-people";
import {
  addDaysKey,
  diffDaysKeys,
  fmtJDate,
  jalaliDow,
  J_WEEKDAYS,
  keyToDate,
  parseJKey,
} from "@/lib/jalali";
import { fmtTime, toFa } from "@/lib/format";
import { TYPE_STYLE } from "@/lib/constants";
import { PrayerMark } from "@/components/dashboard/PrayerMark";
import { norm } from "@/lib/persian";

type Scope = "future" | "week" | "month" | "past" | "all";

const SCOPES: { key: Scope; label: string }[] = [
  { key: "future", label: "آینده" },
  { key: "week", label: "این هفته" },
  { key: "month", label: "این ماه" },
  { key: "past", label: "گذشته" },
  { key: "all", label: "همه" },
];

export function SearchScreen({
  open,
  meetings,
  todayKey,
  onClose,
  onOpenMeeting,
}: {
  open: boolean;
  meetings: Meeting[];
  todayKey: string;
  onClose: () => void;
  onOpenMeeting: (id: string) => void;
}) {
  const personById = usePersonLookup();
  const [q, setQ] = useState("");
  const [scope, setScope] = useState<Scope>("future");

  // با هر بار باز شدن، از حالت پاک شروع می‌شود (تنظیم وضعیت هنگام تغییر پراپ — الگوی رسمی ری‌اکت، بدون افکت)
  const [prevOpen, setPrevOpen] = useState(open);
  if (open !== prevOpen) {
    setPrevOpen(open);
    if (open) {
      setQ("");
      setScope("future");
    }
  }

  // فیلتر + جستجو + گروه‌بندی بر اساس روز
  const groups = useMemo(() => {
    let list = meetings.slice();

    if (scope === "future") list = list.filter((m) => m.dateKey >= todayKey);
    else if (scope === "past") list = list.filter((m) => m.dateKey < todayKey);
    else if (scope === "week") {
      const ws = addDaysKey(todayKey, -jalaliDow(keyToDate(todayKey)));
      const we = addDaysKey(ws, 6);
      list = list.filter((m) => m.dateKey >= ws && m.dateKey <= we);
    } else if (scope === "month") {
      const j = parseJKey(todayKey);
      const pre = `${j.jy}-${String(j.jm).padStart(2, "0")}-`;
      list = list.filter((m) => m.dateKey.startsWith(pre));
    }

    const nq = norm(q);
    if (nq) {
      list = list.filter((m) => {
        // دستور جلسه و مهمانان بیرونی هم جست‌وجو می‌شوند
        const hay = norm(
          [
            m.title,
            m.agenda ?? "",
            m.location,
            MEETING_TYPE_LABEL[m.type],
            ...m.participants.map((p) => personById(p.personId)?.name ?? ""),
            ...(m.guests ?? []).map((g) => g.name),
          ].join(" · "),
        );
        return hay.includes(nq);
      });
    }

    list.sort((a, b) => (a.dateKey === b.dateKey ? a.start - b.start : a.dateKey < b.dateKey ? -1 : 1));

    const out: { key: string; items: Meeting[] }[] = [];
    for (const m of list) {
      const g = out[out.length - 1];
      if (g && g.key === m.dateKey) g.items.push(m);
      else out.push({ key: m.dateKey, items: [m] });
    }
    return out;
  }, [meetings, q, scope, todayKey, personById]);

  if (!open) return null;

  const total = groups.reduce((n, g) => n + g.items.length, 0);

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-[var(--bg)]" role="dialog" aria-modal="true" aria-label="جستجوی رویدادها">
      {/* هدر: بازگشت + ورودی جستجو + بازه‌های سریع */}
      <div className="border-b border-cborder px-4 pb-3 pt-4">
        <div className="flex items-center gap-2">
          <button
            onClick={onClose}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-cborder bg-ccard2 text-csoft transition-colors hover:text-cprimary"
            aria-label="بازگشت"
          >
            <ArrowRight size={19} />
          </button>
          <div className="relative min-w-0 flex-1">
            <Search size={16} className="pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 text-cmuted" />
            <input
              autoFocus
              value={q}
              onChange={(e) => setQ(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Escape") onClose();
              }}
              placeholder="عنوان، دستور جلسه، مکان یا نام اعضا…"
              className="h-10 w-full rounded-xl border border-cborder bg-ccard2 pe-3 ps-9 text-[15px] font-bold text-ctext outline-none transition-colors placeholder:font-semibold placeholder:text-cmuted focus:border-cprimary"
            />
          </div>
        </div>
        <div className="no-scrollbar mt-2.5 flex gap-2 overflow-x-auto">
          {SCOPES.map((s) => {
            const sel = scope === s.key;
            return (
              <button
                key={s.key}
                onClick={() => setScope(s.key)}
                className={
                  "shrink-0 rounded-full border px-3.5 py-1.5 text-[14px] font-bold transition-all active:scale-95 " +
                  (sel ? "border-cprimary bg-cprimary text-white" : "border-cborder bg-ccard2 text-csoft")
                }
              >
                {s.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* نتایج گروه‌بندی‌شده بر اساس روز */}
      <div className="slim-scroll min-h-0 flex-1 overflow-y-auto px-4 pb-8 pt-3">
        {groups.length === 0 ? (
          <div className="mt-14 flex flex-col items-center gap-2 px-6 text-center">
            <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-cprimary-soft text-cprimary">
              <CalendarX2 size={26} />
            </span>
            <div className="mt-1 text-[16px] font-extrabold text-ctext">چیزی پیدا نشد</div>
            <p className="max-w-[260px] text-[13px] leading-5 text-cmuted">
              {q.trim()
                ? `برای «${q.trim()}» در بازهٔ «${SCOPES.find((s) => s.key === scope)?.label}» رویدادی نیست. جست‌وجو در همهٔ بازه‌ها را هم امتحان کنید.`
                : "در این بازه رویدادی ثبت نشده است. بازهٔ دیگری را انتخاب کنید."}
            </p>
            {q.trim() && scope !== "all" && (
              <button
                onClick={() => setScope("all")}
                className="mt-1 flex min-h-[42px] cursor-pointer items-center gap-1.5 rounded-xl border border-cborder bg-ccard2 px-4 text-[13px] font-extrabold text-csoft transition-all active:scale-95"
              >
                جست‌وجو در همهٔ رویدادها
              </button>
            )}
          </div>
        ) : (
          <>
            <div className="mb-1 flex items-baseline justify-between">
              <span className="text-[14px] font-extrabold text-ctext">
                {q.trim() ? `نتایج «${q.trim()}»` : "رویدادها پیش‌رو"}
              </span>
              <span className="num text-[13px] font-bold text-cmuted">{toFa(total)} رویداد</span>
            </div>
            {groups.map((g) => {
              const rel = diffDaysKeys(g.key, todayKey);
              const relLabel = rel === 0 ? "امروز" : rel === 1 ? "فردا" : rel === -1 ? "دیروز" : J_WEEKDAYS[jalaliDow(keyToDate(g.key))];
              return (
                <section key={g.key}>
                  <div className="flex items-center gap-2 pb-0.5 pt-3">
                    <span className={"text-[13.5px] font-extrabold " + (rel === 0 ? "text-cprimary" : "text-ctext")}>{relLabel}</span>
                    <span className="num text-[12.5px] font-bold text-cmuted">{fmtJDate(g.key, { withYear: false })}</span>
                    <span className="h-px flex-1 bg-[var(--card-border)]" />
                  </div>
                  {g.items.map((m) => {
                    const color = (TYPE_STYLE[m.type] ?? TYPE_STYLE.internal_deputy).bg;
                    // بج وضعیت — هماهنگ با وب و کارت رویداد (انجام شد / انجام نشد)
                    const life: MeetingStatus = m.status ?? "scheduled";
                    const isDone = life === "done";
                    const isCancelled = life === "cancelled";
                    return (
                      <button
                        key={m.id}
                        onClick={() => {
                          onOpenMeeting(m.id);
                          onClose();
                        }}
                        className={
                          "flex w-full items-center gap-2.5 border-b border-cborder py-2.5 text-right transition-opacity active:opacity-60 " +
                          (isDone ? "opacity-70 " : "") +
                          (isCancelled ? "opacity-55 " : "")
                        }
                      >
                        <span className="num w-[92px] shrink-0 text-[13px] font-extrabold leading-[17px] text-ctext">
                          {fmtTime(m.start)}–{fmtTime(m.end)}
                        </span>
                        <span className="h-7 w-1 shrink-0 rounded-full" style={{ background: isDone ? "var(--success)" : isCancelled ? "var(--danger)" : color }} />
                        <span className="min-w-0 flex-1">
                          <span className="flex items-center gap-1.5">
                            {isPrayerMeeting(m) && <PrayerMark size={11} />}
                            <span
                              className={
                                "min-w-0 truncate text-[14.5px] font-bold leading-5 text-ctext " +
                                (isCancelled ? "line-through decoration-cdanger/60" : "")
                              }
                            >
                              {m.title}
                            </span>
                            {isDone && (
                              <span className="flex shrink-0 items-center gap-0.5 rounded-md bg-csuccess/12 px-1.5 py-[3px] text-[11px] font-extrabold leading-none text-csuccess">
                                <CheckCircle2 size={10.5} aria-hidden />
                                {MEETING_STATUS_META.done.label}
                              </span>
                            )}
                            {isCancelled && (
                              <span className="flex shrink-0 items-center gap-0.5 rounded-md bg-cdanger/12 px-1.5 py-[3px] text-[11px] font-extrabold leading-none text-cdanger">
                                <XCircle size={10.5} aria-hidden />
                                {MEETING_STATUS_META.cancelled.label}
                              </span>
                            )}
                          </span>
                          {m.location && (
                            <span className="mt-0.5 flex items-center gap-1 text-[12px] font-semibold text-cmuted">
                              <MapPin size={10} className="shrink-0" />
                              <span className="truncate">{m.location}</span>
                            </span>
                          )}
                        </span>
                      </button>
                    );
                  })}
                </section>
              );
            })}
          </>
        )}
      </div>
    </div>
  );
}
