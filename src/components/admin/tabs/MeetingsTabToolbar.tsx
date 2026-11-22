"use client";

// نوار ابزار تب رویدادها — جست‌وجو، نوار مدیران، بازهٔ زمانی، آمار تعاملی،
// فیلترهای فعال و فیلتر پیشرفته (تاریخ/نوع/دامنه). استخراج‌شده به‌صورت مکانیکی از MeetingsTab.

import type { Dispatch, SetStateAction } from "react";
import {
	CalendarDays,
	ChevronLeft,
	ChevronRight,
	Search,
	SlidersHorizontal,
	X,
} from "lucide-react";
import { MEETING_STATUS_META, type MeetingScope, type MeetingStatus } from "@/lib/types";
import {
	J_MONTHS,
	addDaysKey,
	addMonthsKey,
	fmtJDateLong,
	jalaliDow,
	keyToDate,
	parseJKey,
} from "@/lib/jalali";
import { toFa } from "@/lib/format";
import { CATEGORIES, type TopCategory } from "@/components/app/create-meeting/config";
import { Avatar } from "@/components/app/Avatar";
import { AdminButton, Field, AdminSelect, inputClass } from "../ui";
import { CountTile, FilterChip } from "../meetings/MeetingsUi";
import type { ServerUser } from "@/lib/endpoints";

export type StatusFilter = "" | MeetingStatus;

export type Scope = "day" | "future" | "week" | "month" | "past" | "all";

export const SCOPES: { key: Scope; label: string }[] = [
	{ key: "day", label: "روز" },
	{ key: "future", label: "آینده" },
	{ key: "week", label: "هفته" },
	{ key: "month", label: "ماه" },
	{ key: "past", label: "گذشته" },
	{ key: "all", label: "همه" },
];

export function MeetingsTabToolbar({
	query,
	setQuery,
	status,
	setStatus,
	scope,
	setScope,
	selectedDate,
	setSelectedDate,
	todayKey,
	director,
	setDirector,
	users,
	advOpen,
	setAdvOpen,
	advType,
	setAdvType,
	advDomain,
	setAdvDomain,
	advFrom,
	setAdvFrom,
	advTo,
	setAdvTo,
	setPickFrom,
	setPickTo,
	setPickDay,
	stats,
	clearAdvanced,
}: {
	query: string;
	setQuery: Dispatch<SetStateAction<string>>;
	status: StatusFilter;
	setStatus: Dispatch<SetStateAction<StatusFilter>>;
	scope: Scope;
	setScope: Dispatch<SetStateAction<Scope>>;
	selectedDate: string;
	setSelectedDate: Dispatch<SetStateAction<string>>;
	todayKey: string;
	director: string;
	setDirector: Dispatch<SetStateAction<string>>;
	users: ServerUser[];
	advOpen: boolean;
	setAdvOpen: Dispatch<SetStateAction<boolean>>;
	advType: "" | TopCategory;
	setAdvType: Dispatch<SetStateAction<"" | TopCategory>>;
	advDomain: "" | MeetingScope;
	setAdvDomain: Dispatch<SetStateAction<"" | MeetingScope>>;
	advFrom: string;
	setAdvFrom: Dispatch<SetStateAction<string>>;
	advTo: string;
	setAdvTo: Dispatch<SetStateAction<string>>;
	setPickFrom: Dispatch<SetStateAction<boolean>>;
	setPickTo: Dispatch<SetStateAction<boolean>>;
	setPickDay: Dispatch<SetStateAction<boolean>>;
	stats: { total: number; scheduled: number; done: number; cancelled: number };
	clearAdvanced: () => void;
}) {
  const advActiveCount =
    (advType ? 1 : 0) + (advDomain ? 1 : 0) + (advFrom ? 1 : 0) + (advTo ? 1 : 0);

  return (
    <div className="space-y-3 border-b border-cborder px-4 py-3.5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-cborder bg-ccard2/40 p-3">
        <div><p className="text-sm font-bold text-ctext">برنامهٔ رویدادها</p><p className="mt-1 text-xs text-cmuted">تاریخ یا مدیر را انتخاب کنید تا رویدادهای مربوط نمایش داده شوند.</p></div>
        <div className="flex flex-wrap items-center gap-2"><button type="button" onClick={() => setPickDay(true)} className="flex min-h-11 items-center gap-2 rounded-xl border border-cborder bg-ccard px-3 text-sm font-bold text-cprimary"><CalendarDays size={16} />{fmtJDateLong(selectedDate)}</button>{selectedDate !== todayKey && <button type="button" onClick={() => { setSelectedDate(todayKey); setScope("day"); setAdvFrom(""); setAdvTo(""); }} className="min-h-11 px-2 text-xs font-bold text-csoft">امروز</button>}</div>
      </div>
      <div className="flex flex-wrap items-center gap-2" role="group" aria-label="فیلتر مدیران">
        <button type="button" aria-pressed={!director} onClick={() => setDirector("")} className={"min-h-11 rounded-xl border px-3 text-xs font-bold " + (!director ? "border-cprimary bg-cprimary-soft text-cprimary" : "border-cborder bg-ccard text-csoft")}>همهٔ مدیران</button>
        {users.filter((user) => !user.deleted && (user.userRole === "director" || user.userRole === "boss")).map((user) => <button key={user.id} type="button" aria-pressed={director === user.id} onClick={() => { setDirector(director === user.id ? "" : user.id); setScope("all"); setAdvFrom(""); setAdvTo(""); setStatus("scheduled"); }} className={"flex min-h-11 items-center gap-2 rounded-xl border px-2.5 text-xs font-bold " + (director === user.id ? "border-cprimary bg-cprimary-soft text-cprimary" : "border-cborder bg-ccard text-csoft")}><Avatar name={user.name} color={user.color ?? "var(--primary)"} src={user.photo ?? undefined} size={28} />{user.name}</button>)}
      </div>

      {(scope === "day" || scope === "week" || scope === "month") && <div className="flex flex-wrap items-center gap-2"><button type="button" aria-label={scope === "day" ? "روز قبل" : scope === "week" ? "هفتهٔ قبل" : "ماه قبل"} onClick={() => setSelectedDate((date) => scope === "month" ? addMonthsKey(date, -1) : addDaysKey(date, scope === "week" ? -7 : -1))} className="flex h-11 w-11 items-center justify-center rounded-xl border border-cborder bg-ccard text-csoft"><ChevronRight size={18} /></button><span className="num min-w-0 flex-1 text-center text-sm font-bold text-ctext">{scope === "day" ? fmtJDateLong(selectedDate) : scope === "week" ? `${fmtJDateLong(addDaysKey(selectedDate, -jalaliDow(keyToDate(selectedDate))))} تا ${fmtJDateLong(addDaysKey(selectedDate, 6 - jalaliDow(keyToDate(selectedDate))))}` : `${J_MONTHS[parseJKey(selectedDate).jm - 1]} ${toFa(parseJKey(selectedDate).jy)}`}</span><button type="button" aria-label={scope === "day" ? "روز بعد" : scope === "week" ? "هفتهٔ بعد" : "ماه بعد"} onClick={() => setSelectedDate((date) => scope === "month" ? addMonthsKey(date, 1) : addDaysKey(date, scope === "week" ? 7 : 1))} className="flex h-11 w-11 items-center justify-center rounded-xl border border-cborder bg-ccard text-csoft"><ChevronLeft size={18} /></button></div>}
      <div className="flex flex-wrap items-center gap-2.5">
        <div className="flex min-w-[220px] flex-1 items-center gap-2 rounded-xl border border-cborder bg-ccard2 px-3 py-2.5 transition-colors focus-within:border-cprimary/60">
          <Search size={16} className="shrink-0 text-cmuted" aria-hidden />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="جست‌وجو در عنوان، دستور جلسه، مکان، نوع و نام اعضا…"
            aria-label="جست‌وجوی رویدادها"
            className="w-full bg-transparent text-[14px] font-semibold text-ctext outline-none placeholder:text-cmuted/70"
          />
          {query.trim() && (
            <button
              type="button"
              onClick={() => setQuery("")}
              className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-cmuted transition-colors hover:bg-ccard hover:text-ctext"
              aria-label="پاک‌کردن جست‌وجو"
            >
              <X size={13} aria-hidden />
            </button>
          )}
        </div>
        <button
          type="button"
          onClick={() => setAdvOpen((v) => !v)}
          aria-expanded={advOpen}
          className={
            "flex min-h-[44px] items-center gap-2 rounded-xl border px-3.5 text-[14px] font-bold transition-colors " +
            (advOpen || advActiveCount > 0
              ? "border-cprimary/60 bg-cprimary-soft text-cprimary"
              : "border-cborder bg-ccard2 text-csoft hover:border-cprimary/40 hover:text-ctext")
          }
        >
          <SlidersHorizontal size={15} aria-hidden />
          فیلتر پیشرفته
          {advActiveCount > 0 && (
            <span className="num flex h-5 min-w-5 items-center justify-center rounded-full bg-cprimary px-1.5 text-[11px] font-black text-white">
              {toFa(advActiveCount)}
            </span>
          )}
        </button>
      </div>

      {/* بازهٔ زمانی — کنترل یکپارچه به‌جای ردیف قرص‌های پراکنده */}
      <div
        role="group"
        aria-label="بازهٔ زمانی رویدادها"
        className="inline-flex flex-wrap items-center gap-1 rounded-xl border border-cborder bg-ccard2 p-1"
      >
        {SCOPES.map((s) => {
          const sel = scope === s.key;
          return (
            <button
              key={s.key}
              type="button"
              onClick={() => { setScope(s.key); setAdvFrom(""); setAdvTo(""); }}
              aria-pressed={sel}
              className={
                "min-h-[38px] rounded-lg px-3.5 text-[13.5px] font-bold transition-colors " +
                (sel ? "bg-cprimary text-white" : "text-csoft hover:bg-ccard hover:text-ctext")
              }
            >
              {s.label}
            </button>
          );
        })}
      </div>

      {/* آمار تعاملی — عدد بزرگ، برچسب آرام؛ کلیک = همان فیلتر */}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4" role="group" aria-label="فیلتر وضعیت رویدادها">
        <CountTile selected={status === ""} count={stats.total} label="همه" tone="neutral" onClick={() => setStatus("")} />
        <CountTile
          selected={status === "scheduled"}
          count={stats.scheduled}
          label={MEETING_STATUS_META.scheduled.label}
          tone="warn"
          onClick={() => setStatus("scheduled")}
        />
        <CountTile
          selected={status === "done"}
          count={stats.done}
          label={MEETING_STATUS_META.done.label}
          tone="success"
          onClick={() => setStatus("done")}
        />
        <CountTile
          selected={status === "cancelled"}
          count={stats.cancelled}
          label={MEETING_STATUS_META.cancelled.label}
          tone="danger"
          onClick={() => setStatus("cancelled")}
        />
      </div>

      {/* فیلترهای فعال — کاربر همیشه می‌بیند چرا فهرست کوتاه شده است */}
      {(status !== "" || advActiveCount > 0 || query.trim() !== "") && (
        <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
          <span className="text-[12px] font-bold text-cmuted">فیلترهای فعال:</span>
          {query.trim() && (
            <FilterChip label={`جست‌وجو: ${query.trim()}`} onClear={() => setQuery("")} />
          )}
          {status !== "" && (
            <FilterChip label={MEETING_STATUS_META[status].label} onClear={() => setStatus("")} />
          )}
          {advType && (
            <FilterChip
              label={CATEGORIES.find((c) => c.key === advType)?.label ?? "نوع رویداد"}
              onClear={() => setAdvType("")}
            />
          )}
          {advDomain && (
            <FilterChip
              label={advDomain === "internal" ? "درون‌سازمانی" : "برون‌سازمانی"}
              onClear={() => setAdvDomain("")}
            />
          )}
          {advFrom && <FilterChip label={`از ${fmtJDateLong(advFrom)}`} onClear={() => setAdvFrom("")} />}
          {advTo && <FilterChip label={`تا ${fmtJDateLong(advTo)}`} onClear={() => setAdvTo("")} />}
        </div>
      )}

      {/* فیلتر پیشرفته: تاریخ، نوع، دامنه */}
      {advOpen && (
        <div className="rounded-xl border border-cborder bg-ccard2/60 p-3">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Field label="از تاریخ">
              <button type="button" className={inputClass} onClick={() => setPickFrom(true)}>
                <span className="num">{advFrom ? fmtJDateLong(advFrom) : "—"}</span>
              </button>
            </Field>
            <Field label="تا تاریخ">
              <button type="button" className={inputClass} onClick={() => setPickTo(true)}>
                <span className="num">{advTo ? fmtJDateLong(advTo) : "—"}</span>
              </button>
            </Field>
            <Field label="نوع رویداد">
              <AdminSelect value={advType} onChange={(e) => setAdvType(e.target.value as "" | TopCategory)}>
                <option value="">همهٔ انواع</option>
                {CATEGORIES.map((c) => (
                  <option key={c.key} value={c.key}>
                    {c.label}
                  </option>
                ))}
              </AdminSelect>
            </Field>
            <Field label="دامنه رویداد">
              <AdminSelect
                value={advDomain}
                onChange={(e) => setAdvDomain(e.target.value as "" | MeetingScope)}
              >
                <option value="">همهٔ دامنه‌ها</option>
                <option value="internal">درون‌سازمانی</option>
                <option value="external">برون‌سازمانی</option>
              </AdminSelect>
            </Field>
          </div>
          {advActiveCount > 0 && (
            <div className="mt-3 flex justify-end">
              <AdminButton onClick={clearAdvanced}>
                <X size={13} />
                پاک‌کردن فیلترها
              </AdminButton>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
