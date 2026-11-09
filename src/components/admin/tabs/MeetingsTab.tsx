"use client";

// تب مدیریت رویدادها — فهرست کارتی گروه‌بندی‌شده بر اساس روز با گروه باز/بسته
// مستقل (− باز / + بسته، همه باز در ابتدا)، کلیک روی هر رویداد = جزئیات کامل،
// نشان‌های وضعیت/پذیرایی/جلسهٔ مشترک/تکرار، جست‌وجو و فیلترها، ویرایش سریع،
// لغو با علت و حذف دائمی، و به‌روزرسانی فوری فهرست پس از هر عملیات (بدون رفرش).
//
// • آمار بالای فهرست تعاملی است: با کلیک، همان وضعیت فیلتر می‌شود.
// • اگر فیلتر فعال مانع نمایش رویداد تازه ثبت‌شده شود، کاربر با امکان «نمایش» مطلع می‌شود.

import { useEffect, useMemo, useState } from "react";
import {
  Ban,
  CalendarDays,
  CheckCircle2,
  ChevronLeft,
  Clock3,
  Coffee,
  Eye,
  MessageSquareText,
  Minus,
  Network,
  Pencil,
  Plus,
  Repeat,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Users,
  X,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import {
  fetchAllMeetings,
  fetchAllMissions,
  fetchAllUsers,
  fetchLocations,
  markMeetingDone,
  restoreMeeting,
  type AdminLocation,
} from "@/lib/admin-api";
import { errorMessage } from "@/lib/api";
import {
  meetingBadgeLabel,
  MEETING_STATUS_META,
  type Meeting,
  type MeetingScope,
  type MeetingStatus,
  type Mission,
} from "@/lib/types";
import { MEAL_TYPE_LABEL } from "@/lib/sms-templates";
import type { ServerUser } from "@/lib/endpoints";
import { TYPE_STYLE } from "@/lib/constants";
import { norm } from "@/lib/persian";
import {
  addDaysKey,
  dateToKey,
  fmtJDateLong,
  jalaliDow,
  keyToDate,
  parseJKey,
  startReached,
} from "@/lib/jalali";
import { fmtTime, toFa } from "@/lib/format";
import { JalaliDatePicker } from "@/components/app/Pickers";
import { CATEGORIES, categoryOf, type TopCategory } from "@/components/app/create-meeting/config";
import {
  AdminButton,
  AdminCard,
  CardHeader,
  EmptyState,
  Field,
  AdminSelect,
  inputClass,
} from "../ui";
import { MeetingFormDialog } from "../meetings/MeetingFormDialog";
import { MeetingDetailDialog } from "../meetings/MeetingDetailDialog";
import { CancelMeetingDialog } from "../meetings/CancelMeetingDialog";
import { SmsSettingsDialog } from "../meetings/SmsSettingsDialog";

type StatusFilter = "" | MeetingStatus;
type Scope = "future" | "week" | "month" | "past" | "all";

const SCOPES: { key: Scope; label: string }[] = [
  { key: "future", label: "آینده" },
  { key: "week", label: "این هفته" },
  { key: "month", label: "این ماه" },
  { key: "past", label: "گذشته" },
  { key: "all", label: "همه" },
];

/** ظاهر بج وضعیت — هماهنگ با موبایل (MeetingCard / MeetingDetailScreen) */
const STATUS_BADGE: Record<MeetingStatus, { cls: string; icon: React.ElementType }> = {
  scheduled: { cls: "border border-cborder bg-ccard2 text-csoft", icon: Clock3 },
  done: { cls: "border border-csuccess/30 bg-csuccess/10 text-csuccess", icon: CheckCircle2 },
  cancelled: { cls: "border border-cdanger/30 bg-cdanger/10 text-cdanger", icon: XCircle },
};

/** بج وضعیت رویداد — سه‌حالته با آیکن + متن (تمایز فقط با رنگ نیست) */
export function MeetingStatusBadge({
  status,
  reason,
}: {
  status: Meeting["status"];
  reason?: string | null;
}) {
  const st: MeetingStatus = status ?? "scheduled";
  const meta = MEETING_STATUS_META[st];
  const { icon: Icon, cls } = STATUS_BADGE[st];
  return (
    <span
      title={st === "cancelled" && reason ? `علت لغو: ${reason}` : meta.hint}
      className={"inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[12px] font-bold " + cls}
    >
      <Icon size={11.5} aria-hidden />
      {meta.label}
    </span>
  );
}

export function MeetingsTab() {
  const [meetings, setMeetings] = useState<Meeting[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<StatusFilter>("");
  const [scope, setScope] = useState<Scope>("future");
  // فیلتر پیشرفته — تاریخ، نوع (دسته) و دامنه
  const [advOpen, setAdvOpen] = useState(false);
  const [advType, setAdvType] = useState<"" | TopCategory>("");
  const [advDomain, setAdvDomain] = useState<"" | MeetingScope>("");
  const [advFrom, setAdvFrom] = useState("");
  const [advTo, setAdvTo] = useState("");
  const [pickFrom, setPickFrom] = useState(false);
  const [pickTo, setPickTo] = useState(false);
  const [cancelTarget, setCancelTarget] = useState<Meeting | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [smsSettingsOpen, setSmsSettingsOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<Meeting | null>(null);
  const [detail, setDetail] = useState<Meeting | null>(null);
  const [users, setUsers] = useState<ServerUser[]>([]);
  const [locations, setLocations] = useState<AdminLocation[]>([]);
  const [missions, setMissions] = useState<Mission[]>([]);
  const [page, setPage] = useState(1);
  const PAGE_SIZE = 30;

  // گروه‌های روز — همهٔ روزها به‌صورت پیش‌فرض باز هستند؛ کلید غایب = باز
  const [closedDays, setClosedDays] = useState<Record<string, boolean>>({});

  // ساعت زنده (هر ۳۰ ثانیه) — مبنای گیت زمانی دکمهٔ «انجام شد»
  const [nowMs, setNowMs] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNowMs(Date.now()), 30000);
    return () => clearInterval(t);
  }, []);

  const load = async () => {
    try {
      const [rows, us, locs, ms] = await Promise.all([
        fetchAllMeetings(),
        fetchAllUsers(),
        fetchLocations(),
        fetchAllMissions(),
      ]);
      setMeetings(rows);
      setUsers(us);
      setLocations(locs);
      setMissions(ms);
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  useEffect(() => {
    setPage(1);
  }, [query, status, scope, advType, advDomain, advFrom, advTo]);

  const nameById = useMemo(() => {
    const map: Record<string, string> = {};
    for (const u of users) map[u.id] = u.name;
    return map;
  }, [users]);

  const todayKey = dateToKey(new Date());

  const advActiveCount =
    (advType ? 1 : 0) + (advDomain ? 1 : 0) + (advFrom ? 1 : 0) + (advTo ? 1 : 0);

  const stats = useMemo(
    () => ({
      total: meetings.length,
      scheduled: meetings.filter((m) => (m.status ?? "scheduled") === "scheduled").length,
      done: meetings.filter((m) => m.status === "done").length,
      cancelled: meetings.filter((m) => m.status === "cancelled").length,
    }),
    [meetings],
  );

  /** آیا رویداد با فیلترهای فعلی نمایش داده می‌شود؟ — برای اطلاع پس از ثبت */
  const matchesFilters = useMemo(() => {
    const nq = norm(query);
    return (m: Meeting) => {
      const st: MeetingStatus = m.status ?? "scheduled";
      if (status && st !== status) return false;
      if (scope === "future" && m.dateKey < todayKey) return false;
      if (scope === "past" && m.dateKey >= todayKey) return false;
      if (scope === "week") {
        const ws = addDaysKey(todayKey, -jalaliDow(keyToDate(todayKey)));
        if (m.dateKey < ws || m.dateKey > addDaysKey(ws, 6)) return false;
      }
      if (scope === "month") {
        const j = parseJKey(todayKey);
        if (!m.dateKey.startsWith(`${j.jy}-${String(j.jm).padStart(2, "0")}-`)) return false;
      }
      if (advType && categoryOf(m.type) !== advType) return false;
      if (advDomain === "internal" && m.type.startsWith("external")) return false;
      if (advDomain === "external" && !m.type.startsWith("external")) return false;
      if (advFrom && m.dateKey < advFrom) return false;
      if (advTo && m.dateKey > advTo) return false;
      if (!nq) return true;
      const hay = norm(
        [m.title, m.location, meetingBadgeLabel(m.type), ...m.participants.map((p) => nameById[p.personId] ?? "")].join(" · "),
      );
      return hay.includes(nq);
    };
  }, [query, status, scope, todayKey, advType, advDomain, advFrom, advTo, nameById]);

  const filtered = useMemo(() => {
    const rows = meetings.filter(matchesFilters);
    // مرتب‌سازی: نزدیک‌ترین روز و ساعت بالا (صعودی) — هماهنگ با موبایل
    return rows.sort((a, b) =>
      a.dateKey === b.dateKey ? a.start - b.start : a.dateKey < b.dateKey ? -1 : 1,
    );
  }, [meetings, matchesFilters]);

  const paginated = useMemo(() => {
    const start = (page - 1) * PAGE_SIZE;
    return filtered.slice(start, start + PAGE_SIZE);
  }, [filtered, page]);

  /** گروه‌بندی روزانهٔ ردیف‌های صفحهٔ جاری */
  const pageGroups = useMemo(() => {
    const out: { key: string; items: Meeting[] }[] = [];
    for (const m of paginated) {
      const g = out[out.length - 1];
      if (g && g.key === m.dateKey) g.items.push(m);
      else out.push({ key: m.dateKey, items: [m] });
    }
    return out;
  }, [paginated]);

  const clearAdvanced = () => {
    setAdvType("");
    setAdvDomain("");
    setAdvFrom("");
    setAdvTo("");
  };

  const resetFilters = () => {
    setQuery("");
    setStatus("");
    setScope("all");
    clearAdvanced();
  };

  const markDone = async (m: Meeting) => {
    try {
      await markMeetingDone(m.id);
      toast.success("«انجام شد» ثبت شد", { description: `${m.title} — برگزار و تمام شده` });
      await load();
    } catch (error) {
      toast.error(errorMessage(error));
    }
  };

  const restore = async (m: Meeting) => {
    try {
      await restoreMeeting(m.id);
      toast.success("به حالت «تنظیم‌شده» بازگشت");
      await load();
    } catch (error) {
      toast.error(errorMessage(error));
    }
  };

  return (
    <div className="space-y-4">
      <AdminCard>
        <CardHeader
          title="رویدادها"
          subtitle={`${toFa(stats.total)} رویداد — ${toFa(stats.scheduled)} تنظیم‌شده، ${toFa(stats.done)} انجام‌شده، ${toFa(stats.cancelled)} لغوشده`}
          action={
            <div className="flex items-center gap-2">
              <AdminButton onClick={() => setSmsSettingsOpen(true)}>
                <MessageSquareText size={13} />
                تنظیمات پیامک
              </AdminButton>
              <AdminButton tone="primary" onClick={() => setFormOpen(true)}>
                <Plus size={13} />
                رویداد جدید
              </AdminButton>
            </div>
          }
        />

        <div className="space-y-3 border-b border-cborder px-4 py-3">
          <div className="flex flex-wrap gap-3">
            <div className="flex min-w-[200px] flex-1 items-center gap-2 rounded-xl border border-cborder bg-ccard2 px-3 py-2">
              <Search size={15} className="shrink-0 text-cmuted" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="جست‌وجوی عنوان، مکان، نوع یا نام اعضا..."
                className="w-full bg-transparent text-[14px] font-semibold outline-none placeholder:text-cmuted/70"
              />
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

          {/* آمار تعاملی وضعیت — کلیک = فیلتر همان وضعیت */}
          <div className="no-scrollbar flex gap-2 overflow-x-auto" role="group" aria-label="فیلتر وضعیت رویدادها">
            <StatusPill selected={status === ""} count={stats.total} label="همه" dot="bg-cmuted" onClick={() => setStatus("")} />
            <StatusPill
              selected={status === "scheduled"}
              count={stats.scheduled}
              label={MEETING_STATUS_META.scheduled.label}
              dot="bg-cwarn"
              onClick={() => setStatus("scheduled")}
            />
            <StatusPill
              selected={status === "done"}
              count={stats.done}
              label={MEETING_STATUS_META.done.label}
              dot="bg-csuccess"
              onClick={() => setStatus("done")}
            />
            <StatusPill
              selected={status === "cancelled"}
              count={stats.cancelled}
              label={MEETING_STATUS_META.cancelled.label}
              dot="bg-cdanger"
              onClick={() => setStatus("cancelled")}
            />
          </div>

          <div className="no-scrollbar flex gap-2 overflow-x-auto">
            {SCOPES.map((s) => {
              const sel = scope === s.key;
              return (
                <button
                  key={s.key}
                  type="button"
                  onClick={() => setScope(s.key)}
                  className={
                    "shrink-0 rounded-full border px-3.5 py-1.5 text-[14px] font-bold transition-colors " +
                    (sel ? "border-cprimary bg-cprimary text-white" : "border-cborder bg-ccard2 text-csoft hover:border-cprimary/40")
                  }
                >
                  {s.label}
                </button>
              );
            })}
          </div>
        </div>

        {loading ? (
          <EmptyState icon={<CalendarDays size={20} />} title="در حال بارگذاری رویدادها..." />
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={<CalendarDays size={20} />}
            title="رویدادی یافت نشد"
            hint="فیلترها یا بازهٔ زمانی را تغییر دهید"
          />
        ) : (
          <>
            <div className="space-y-3 p-4">
              {pageGroups.map((g) => {
                const open = !closedDays[g.key];
                return (
                  <section key={g.key} className="overflow-hidden rounded-2xl border border-cborder">
                    {/* سرگروه روز — باز/بسته مستقل با − و +، با صفحه‌کلید هم کار می‌کند */}
                    <button
                      type="button"
                      onClick={() => setClosedDays((prev) => ({ ...prev, [g.key]: !prev[g.key] }))}
                      aria-expanded={open}
                      aria-controls={`day-group-${g.key}`}
                      className={
                        "flex w-full items-center gap-2 px-3.5 py-2.5 text-right transition-colors hover:bg-ccard2/80 " +
                        (g.key === todayKey ? "bg-cprimary-soft/60" : "bg-ccard2/70")
                      }
                    >
                      <span
                        className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border border-cborder bg-ccard text-csoft"
                        aria-hidden
                      >
                        {open ? <Minus size={14} /> : <Plus size={14} />}
                      </span>
                      <CalendarDays size={14} className="shrink-0 text-cprimary" aria-hidden />
                      <span
                        className={
                          "text-[13.5px] font-extrabold " + (g.key === todayKey ? "text-cprimary" : "text-ctext")
                        }
                      >
                        {fmtJDateLong(g.key)}
                      </span>
                      {g.key === todayKey && (
                        <span className="rounded-full bg-cprimary px-2 py-0.5 text-[10.5px] font-extrabold text-white">امروز</span>
                      )}
                      <span className="num text-[12px] font-bold text-cmuted">{toFa(g.items.length)} رویداد</span>
                      <ChevronLeft
                        size={15}
                        className={"mr-auto text-cmuted transition-transform " + (open ? "-rotate-90" : "")}
                        aria-hidden
                      />
                    </button>

                    {open && (
                      <div id={`day-group-${g.key}`} className="divide-y divide-cborder/70">
                        {g.items.map((m) => {
                          const st: MeetingStatus = m.status ?? "scheduled";
                          const style = TYPE_STYLE[m.type];
                          const outcomePending = st === "scheduled" && m.dateKey < todayKey;
                          const guests = m.guests ?? [];
                          const totalPeople = m.participants.length + guests.length;
                          const relatedNames = m.relatedUnitNames ?? [];
                          return (
                            <div
                              key={m.id}
                              className={
                                "group flex cursor-pointer flex-col gap-2 px-3.5 py-3 transition-colors hover:bg-ccard2/40 sm:flex-row sm:items-center " +
                                (st === "cancelled" ? "opacity-70" : st === "done" ? "opacity-85" : outcomePending ? "bg-cwarn/[0.04]" : "")
                              }
                              onClick={() => setDetail(m)}
                              role="button"
                              tabIndex={0}
                              onKeyDown={(e) => {
                                if (e.key === "Enter" || e.key === " ") {
                                  e.preventDefault();
                                  setDetail(m);
                                }
                              }}
                              aria-label={`جزئیات رویداد ${m.title}`}
                            >
                              {/* ساعت — ستون ثابت */}
                              <div className="num flex shrink-0 items-center gap-1.5 text-[13px] font-extrabold text-csoft sm:w-32">
                                <Clock3 size={13} className="text-cmuted" aria-hidden />
                                {fmtTime(m.start)}–{fmtTime(m.end)}
                              </div>

                              {/* عنوان و نشان‌ها */}
                              <div className="min-w-0 flex-1">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span
                                    className={
                                      "text-[14px] font-extrabold " +
                                      (st === "cancelled" ? "text-cmuted line-through decoration-cdanger/50" : "text-ctext")
                                    }
                                  >
                                    {m.title}
                                  </span>
                                  <span className={"rounded-full px-2 py-0.5 text-[10.5px] font-extrabold text-white " + style.bg}>
                                    {meetingBadgeLabel(m.type)}
                                  </span>
                                  <MeetingStatusBadge status={st} reason={m.cancelReason} />
                                  {m.mealEnabled && (
                                    <span
                                      className="inline-flex items-center gap-1 rounded-full border border-cwarn/40 bg-cwarn/10 px-2 py-0.5 text-[10.5px] font-bold text-cwarn"
                                      title={m.mealNotes || undefined}
                                    >
                                      <Coffee size={10} aria-hidden />
                                      {MEAL_TYPE_LABEL[m.mealType ?? "other"]}
                                    </span>
                                  )}
                                  {(relatedNames.length > 0 || (m.organizerUnitName && m.hostUnitName && m.organizerUnitName !== m.hostUnitName)) && (
                                    <span
                                      className="inline-flex items-center gap-1 rounded-full border border-cprimary/40 bg-cprimary-soft px-2 py-0.5 text-[10.5px] font-bold text-cprimary"
                                      title={[m.organizerUnitName, m.hostUnitName, ...relatedNames].filter(Boolean).join(" • ")}
                                    >
                                      <Network size={10} aria-hidden />
                                      جلسهٔ مشترک
                                    </span>
                                  )}
                                  {m.recurring && (
                                    <span
                                      className="inline-flex items-center gap-1 rounded-full border border-cborder bg-ccard2 px-2 py-0.5 text-[10.5px] font-bold text-cmuted"
                                      title="رویداد تکراری"
                                    >
                                      <Repeat size={10} aria-hidden />
                                      تکراری
                                    </span>
                                  )}
                                  {outcomePending && (
                                    <span className="rounded-full border border-cwarn/30 bg-cwarn/10 px-2 py-0.5 text-[10.5px] font-bold text-cwarn">
                                      نتیجه ثبت نشده
                                    </span>
                                  )}
                                </div>
                                <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[12px] font-semibold text-cmuted">
                                  <span className="flex items-center gap-1">
                                    <CalendarDays size={11} aria-hidden />
                                    {m.location}
                                  </span>
                                  <span className="num flex items-center gap-1">
                                    <Users size={11} aria-hidden />
                                    {toFa(totalPeople)} نفر
                                    {guests.length > 0 && <> (مهمان: {toFa(guests.length)})</>}
                                  </span>
                                  {st === "cancelled" && m.cancelReason && (
                                    <span className="truncate text-cdanger" title={m.cancelReason}>
                                      علت: {m.cancelReason}
                                    </span>
                                  )}
                                </div>
                              </div>

                              {/* عملیات سریع — کلیک روی کارت جزئیات را باز می‌کند */}
                              <div className="flex shrink-0 items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                                {st === "scheduled" && startReached(m.dateKey, m.start, nowMs) && (
                                  <AdminButton tone="success" onClick={() => void markDone(m)} title="این رویداد برگزار و تمام شد">
                                    <CheckCircle2 size={13} />
                                    انجام شد
                                  </AdminButton>
                                )}
                                <AdminButton onClick={() => setEditTarget(m)} title="ویرایش رویداد">
                                  <Pencil size={13} />
                                  ویرایش
                                </AdminButton>
                                <AdminButton onClick={() => setDetail(m)} title="مشاهدهٔ جزئیات">
                                  <Eye size={13} />
                                  جزئیات
                                </AdminButton>
                                {st !== "scheduled" ? (
                                  <AdminButton onClick={() => void restore(m)} title="بازگردانی به حالت تنظیم‌شده">
                                    <RotateCcw size={13} />
                                    احیا
                                  </AdminButton>
                                ) : (
                                  <AdminButton tone="danger" onClick={() => setCancelTarget(m)} title="لغو رویداد با ثبت علت اختیاری">
                                    <Ban size={13} />
                                    لغو
                                  </AdminButton>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </section>
                );
              })}
            </div>
            <div className="px-4 pb-4">
              <Pagination page={page} pageSize={PAGE_SIZE} total={filtered.length} onPageChange={setPage} />
            </div>
          </>
        )}
      </AdminCard>

      {(formOpen || editTarget) && (
        <MeetingFormDialog
          meeting={editTarget}
          users={users}
          locations={locations}
          missions={missions}
          meetings={meetings}
          onClose={() => {
            setFormOpen(false);
            setEditTarget(null);
          }}
          onDone={(created) => {
            // ویرایش یا ثبت — هر دو فهرست را بلافاصله تازه می‌کنند
            setFormOpen(false);
            setEditTarget(null);
            void load();
            if (!editTarget && created && !matchesFilters(created)) {
              toast.info("رویداد با فیلترهای فعلی نمایش داده نمی‌شود", {
                description: `${created.title} — ${fmtJDateLong(created.dateKey)}`,
                action: { label: "نمایش رویداد", onClick: resetFilters },
                duration: 8000,
              });
            }
          }}
        />
      )}

      {detail && (
        <MeetingDetailDialog
          meeting={detail}
          users={users}
          onClose={() => setDetail(null)}
          onEdit={(m) => {
            setDetail(null);
            setEditTarget(m);
          }}
          onChanged={() => {
            setDetail(null);
            void load();
          }}
        />
      )}

      <JalaliDatePicker open={pickFrom} onClose={() => setPickFrom(false)} value={advFrom || todayKey} onChange={setAdvFrom} />
      <JalaliDatePicker open={pickTo} onClose={() => setPickTo(false)} value={advTo || todayKey} onChange={setAdvTo} />

      {cancelTarget && (
        <CancelMeetingDialog
          meeting={cancelTarget}
          onClose={() => setCancelTarget(null)}
          onDone={() => {
            setCancelTarget(null);
            void load();
          }}
        />
      )}

      <SmsSettingsDialog open={smsSettingsOpen} onClose={() => setSmsSettingsOpen(false)} />
    </div>
  );
}

/** صفحه‌بندی ساده — سبک‌تر از جدول قبلی */
function Pagination({
  page,
  pageSize,
  total,
  onPageChange,
}: {
  page: number;
  pageSize: number;
  total: number;
  onPageChange: (p: number) => void;
}) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  if (pages <= 1) return null;
  return (
    <div className="flex items-center justify-center gap-2 pt-2">
      <AdminButton disabled={page <= 1} onClick={() => onPageChange(page - 1)}>
        قبلی
      </AdminButton>
      <span className="num text-[13px] font-extrabold text-csoft">
        {toFa(page)} از {toFa(pages)}
      </span>
      <AdminButton disabled={page >= pages} onClick={() => onPageChange(page + 1)}>
        بعدی
      </AdminButton>
    </div>
  );
}

/** قرص آمار/فیلتر وضعیت — با نقطهٔ رنگی و شمارنده */
function StatusPill({
  selected,
  count,
  label,
  dot,
  onClick,
}: {
  selected: boolean;
  count: number;
  label: string;
  dot: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      className={
        "flex shrink-0 items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-[13.5px] font-bold transition-colors " +
        (selected
          ? "border-cprimary/60 bg-cprimary-soft text-cprimary"
          : "border-cborder bg-ccard2 text-csoft hover:border-cprimary/40")
      }
    >
      <span className={"h-2 w-2 rounded-full " + dot} aria-hidden />
      {label}
      <span className="num rounded-full bg-ccard px-1.5 text-[11.5px] font-extrabold text-cmuted">
        {toFa(count)}
      </span>
    </button>
  );
}
