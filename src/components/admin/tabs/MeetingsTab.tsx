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
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Coffee,
  Copy,
  Eye,
  MapPin,
  Network,
  Pencil,
  Plus,
  Repeat,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Bookmark,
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
  type MeetingTemplate,
  type Meeting,
  type MeetingScope,
  type MeetingStatus,
  type Mission,
} from "@/lib/types";
import { MEAL_TYPE_LABEL } from "@/lib/sms-templates";
import type { ServerUser } from "@/lib/endpoints";
import { hasPerm } from "@/lib/menu-registry";
import { TYPE_STYLE, meetingTone } from "@/lib/constants";
import { norm } from "@/lib/persian";
import {
  addDaysKey,
  addMonthsKey,
  J_MONTHS,
  fmtJDateLong,
  jalaliDow,
  keyToDate,
  parseJKey,
  startReached,
} from "@/lib/jalali";
import { dayKeyInTz, minutesInDay } from "@/lib/now";
import { fmtTime, toFa } from "@/lib/format";
import { JalaliDatePicker } from "@/components/app/Pickers";
import { Avatar } from "@/components/app/Avatar";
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
import { TemplatesManager } from "../meetings/TemplatesManager";
import { MeetingDetailDialog } from "../meetings/MeetingDetailDialog";
import { CancelMeetingDialog } from "../meetings/CancelMeetingDialog";

type StatusFilter = "" | MeetingStatus;
type Scope = "day" | "future" | "week" | "month" | "past" | "all";

const SCOPES: { key: Scope; label: string }[] = [
  { key: "day", label: "روز" },
  { key: "future", label: "آینده" },
  { key: "week", label: "هفته" },
  { key: "month", label: "ماه" },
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

export function MeetingsTab({ me }: { me: ServerUser }) {
  // زیرزبانهٔ صفحه: «رویدادها» یا مدیریت «الگوها» — هر دو در همان مسیر قابل کشف
  const [view, setView] = useState<"events" | "templates">("events");
  const [meetings, setMeetings] = useState<Meeting[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<StatusFilter>("");
  const [scope, setScope] = useState<Scope>("day");
  const [selectedDate, setSelectedDate] = useState(() => dayKeyInTz(new Date()));
  // فیلتر پیشرفته — تاریخ، نوع (دسته) و دامنه
  const [advOpen, setAdvOpen] = useState(false);
  const [advType, setAdvType] = useState<"" | TopCategory>("");
  const [advDomain, setAdvDomain] = useState<"" | MeetingScope>("");
  const [advFrom, setAdvFrom] = useState("");
  const [advTo, setAdvTo] = useState("");
  const [pickFrom, setPickFrom] = useState(false);
  const [pickTo, setPickTo] = useState(false);
  const [pickDay, setPickDay] = useState(false);
  const [director, setDirector] = useState("");
  const [cancelTarget, setCancelTarget] = useState<Meeting | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<Meeting | null>(null);
  /** مبدأ «ثبت دوباره» — فرم با دادهٔ قابل استفادهٔ مجدد پیش‌پر می‌شود */
  const [duplicateTarget, setDuplicateTarget] = useState<Meeting | null>(null);
  /** الگوی انتخابی از مدیریت الگوها — فرم ثبت با آن پیش‌پر می‌شود */
  const [templateToUse, setTemplateToUse] = useState<MeetingTemplate | null>(null);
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
  }, [query, status, scope, selectedDate, advType, advDomain, advFrom, advTo, director]);

  const nameById = useMemo(() => {
    const map: Record<string, string> = {};
    for (const u of users) map[u.id] = u.name;
    return map;
  }, [users]);

  const todayKey = dayKeyInTz(new Date(nowMs));
  const nowMin = minutesInDay(new Date(nowMs));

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
      if (director && !m.owners.includes(director)) return false;
      if (scope === "day" && m.dateKey !== selectedDate) return false;
      if (scope === "future" && m.dateKey < todayKey) return false;
      if (scope === "past" && m.dateKey >= todayKey) return false;
      if (scope === "week") {
        const ws = addDaysKey(selectedDate, -jalaliDow(keyToDate(selectedDate)));
        if (m.dateKey < ws || m.dateKey > addDaysKey(ws, 6)) return false;
      }
      if (scope === "month") {
        const j = parseJKey(selectedDate);
        if (!m.dateKey.startsWith(`${j.jy}-${String(j.jm).padStart(2, "0")}-`)) return false;
      }
      if (advType && categoryOf(m.type) !== advType) return false;
      if (advDomain === "internal" && m.type.startsWith("external")) return false;
      if (advDomain === "external" && !m.type.startsWith("external")) return false;
      if (advFrom && m.dateKey < advFrom) return false;
      if (advTo && m.dateKey > advTo) return false;
      if (!nq) return true;
      // دستور جلسه، مهمانان و واحد برگزارکننده هم جست‌وجو می‌شوند
      const hay = norm(
        [
          m.title,
          m.agenda ?? "",
          m.location,
          meetingBadgeLabel(m.type),
          ...m.participants.map((p) => nameById[p.personId] ?? ""),
          ...(m.guests ?? []).map((g) => g.name),
          m.organizerUnitName ?? "",
        ].join(" · "),
      );
      return hay.includes(nq);
    };
  }, [query, status, scope, selectedDate, todayKey, advType, advDomain, advFrom, advTo, nameById, director]);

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
    setScope("day");
    setSelectedDate(todayKey);
    setDirector("");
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
          title="رویدادها و تقویم"
          subtitle={
            view === "events"
              ? `${toFa(stats.total)} رویداد — ${toFa(stats.scheduled)} تنظیم‌شده، ${toFa(stats.done)} انجام‌شده، ${toFa(stats.cancelled)} لغوشده`
              : "کتابخانهٔ الگوهای رویدادهای پرتکرار با تاریخ نامنظم"
          }
          action={
            <div className="flex flex-wrap items-center gap-2">
              {/* زیرزبانه: رویدادها | الگوها — محل واضح و قابل کشف برای مدیریت الگوها */}
              <div
                role="tablist"
                aria-label="بخش رویدادها"
                className="inline-flex items-center gap-1 rounded-xl border border-cborder bg-ccard2 p-1"
              >
                {(
                  [
                    { key: "events" as const, label: "رویدادها", icon: CalendarDays },
                    { key: "templates" as const, label: "الگوها", icon: Bookmark },
                  ]
                ).map((v) => (
                  <button
                    key={v.key}
                    type="button"
                    role="tab"
                    aria-selected={view === v.key}
                    onClick={() => setView(v.key)}
                    className={
                      "flex min-h-[36px] items-center gap-1.5 rounded-lg px-3 text-[13px] font-bold transition-colors " +
                      (view === v.key ? "bg-cprimary text-white" : "text-csoft hover:bg-ccard hover:text-ctext")
                    }
                  >
                    <v.icon size={13.5} aria-hidden />
                    {v.label}
                  </button>
                ))}
              </div>
              {/* دکمهٔ ثبت رویداد — فقط با مجوز meetings.create (مدیرکل: فقط برای خودش) */}
              {hasPerm(me.permissions, "meetings.create") && (
                <AdminButton tone="primary" onClick={() => setFormOpen(true)}>
                  <Plus size={13} />
                  رویداد جدید
                </AdminButton>
              )}
            </div>
          }
        />

        {/* ---------- نوار ابزار: جست‌وجو، بازه و فیلتر پیشرفته (فقط نمای رویدادها) ---------- */}
        {view === "events" && (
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

        )}

        {view === "templates" && (
          <div className="p-4">
            <TemplatesManager
              users={users}
              onUse={(t) => {
                setTemplateToUse(t);
                setFormOpen(true);
              }}
            />
          </div>
        )}

        {view === "events" && (loading ? (
          <EmptyState icon={<CalendarDays size={20} />} title="در حال بارگذاری رویدادها..." />
        ) : filtered.length === 0 ? (
          <div>
            <EmptyState
              icon={<Search size={20} />}
              title={query.trim() ? "نتیجه‌ای برای این جست‌وجو پیدا نشد" : "رویدادی با این فیلترها پیدا نشد"}
              hint={
                query.trim()
                  ? "جست‌وجو در عنوان، دستور جلسه، مکان، نوع و نام اعضا/مهمانان انجام می‌شود"
                  : "بازهٔ زمانی یا فیلترها را تغییر دهید"
              }
            />
            <div className="flex justify-center pb-4">
              <AdminButton onClick={resetFilters}>
                <X size={13} />
                پاک‌کردن جست‌وجو و فیلترها
              </AdminButton>
            </div>
          </div>
        ) : (
          <>
            {query.trim() && (
              <p className="px-4 pt-3 text-[12.5px] font-bold text-cmuted">
                <span className="num">{toFa(filtered.length)}</span> نتیجه برای «{query.trim()}»
              </p>
            )}
            <div className="space-y-4 bg-cbg px-3 py-4 sm:px-4">
              {pageGroups.map((g) => {
                const open = !closedDays[g.key];
                const isTodayGroup = g.key === todayKey;
                const isPastGroup = g.key < todayKey;
                return (
                  <section
                    key={g.key}
                    className={
                      "rounded-2xl border bg-ccard focus-within:border-cprimary/40 " +
                      (isTodayGroup ? "border-cprimary/35" : isPastGroup ? "border-cborder" : "border-cborder")
                    }
                    style={
                      !isTodayGroup && !isPastGroup
                        ? { borderColor: "color-mix(in srgb, var(--indigo) 22%, transparent)" }
                        : undefined
                    }
                  >
                    {/* سرگروه روز — چسبان تا در فهرست بلند گم نشوید */}
                    <button
                      type="button"
                      onClick={() => setClosedDays((prev) => ({ ...prev, [g.key]: !prev[g.key] }))}
                      aria-expanded={open}
                      aria-controls={`day-group-${g.key}`}
                      className={
                        "sticky top-0 z-10 flex w-full items-center gap-2.5 border-b border-cborder px-3 py-2.5 text-right transition-colors hover:bg-ccard2 " +
                        (isTodayGroup ? "bg-cprimary-soft " : "bg-ccard2 ") +
                        (open ? "rounded-t-2xl" : "rounded-2xl border-b-0")
                      }
                    >
                      {/* نوار رنگ روز — همان منطق رنگ چیپ، برای دیدهشدن از دور */}
                      <span
                        aria-hidden
                        className="h-8 w-[3px] shrink-0 rounded-full"
                        style={{
                          background: isTodayGroup
                            ? "var(--primary)"
                            : isPastGroup
                              ? "var(--muted)"
                              : "var(--indigo)",
                        }}
                      />

                      {/* چیپ روز — رنگ = نسبت روز با امروز (گذشته/امروز/آینده) */}
                      <span
                        className={
                          "num flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border text-[16px] font-black leading-none " +
                          (isTodayGroup
                            ? "border-cprimary/40 bg-ccard text-cprimary"
                            : isPastGroup
                              ? "border-cborder bg-ccard2 text-muted"
                              : "border-cborder bg-ccard text-ctext")
                        }
                        style={
                          !isTodayGroup && !isPastGroup
                            ? { borderColor: "color-mix(in srgb, var(--indigo) 35%, transparent)", color: "var(--indigo)" }
                            : undefined
                        }
                        aria-hidden
                      >
                        {toFa(parseJKey(g.key).jd)}
                      </span>
                      <span className="min-w-0">
                        <span
                          className={
                            "block truncate text-[14px] font-extrabold " +
                            (isTodayGroup ? "text-cprimary" : "text-ctext")
                          }
                        >
                          {fmtJDateLong(g.key)}
                        </span>
                        <span className="num mt-0.5 flex items-center gap-1.5 text-[11.5px] font-bold text-cmuted">
                          {toFa(g.items.length)} رویداد
                          {g.items.some((x) => x.status === "done") && (
                            <span className="rounded-full bg-csuccess/12 px-1.5 text-[10.5px] font-black text-csuccess">
                              {toFa(g.items.filter((x) => x.status === "done").length)} انجام شد
                            </span>
                          )}
                          {g.items.some((x) => x.status === "cancelled") && (
                            <span className="rounded-full bg-cdanger/12 px-1.5 text-[10.5px] font-black text-cdanger">
                              {toFa(g.items.filter((x) => x.status === "cancelled").length)} لغو
                            </span>
                          )}
                        </span>
                      </span>
                      {isTodayGroup && (
                        <span className="shrink-0 rounded-full bg-cprimary px-2 py-0.5 text-[10.5px] font-extrabold text-white">
                          امروز
                        </span>
                      )}
                      <ChevronDown
                        size={16}
                        className={"mr-auto shrink-0 text-cmuted transition-transform " + (open ? "" : "-rotate-90")}
                        aria-hidden
                      />
                    </button>

                    {open && (
                      <div id={`day-group-${g.key}`} role="list" className="flex flex-col gap-3 bg-ccard2/40 p-3 sm:p-4">
                        {g.items.map((m) => {
                          const st: MeetingStatus = m.status ?? "scheduled";
                          const ended = m.dateKey < todayKey || (m.dateKey === todayKey && m.end <= nowMin);
                          const typeStyle = TYPE_STYLE[m.type];
                          const outcomePending = st === "scheduled" && m.dateKey < todayKey;
                          const guests = m.guests ?? [];
                          const totalPeople = m.participants.length + guests.length;
                          const relatedNames = m.relatedUnitNames ?? [];
                          const sharedMeeting =
                            relatedNames.length > 0 ||
                            Boolean(m.organizerUnitName && m.hostUnitName && m.organizerUnitName !== m.hostUnitName);
                          return (
                            <div
                              key={m.id}
                              role="listitem"
                              tabIndex={0}
                              onClick={() => setDetail(m)}
                              onKeyDown={(e) => {
                                if (e.key === "Enter" || e.key === " ") {
                                  e.preventDefault();
                                  setDetail(m);
                                }
                              }}
                              aria-label={`جزئیات رویداد ${m.title}`}
                              className={
                                /* چیدمان منظم (الگوی Data-Dense): نوار نوع | ساعت | ریل وضعیت | محتوا | عملیات —
                                   ستون‌های ثابت بدون شکستن خط؛ هر ردیف متن تک‌خطی و کوتاه‌شده */
                                "group relative flex cursor-pointer flex-wrap items-start gap-4 rounded-2xl border border-cborder bg-ccard p-4 transition-colors hover:border-cprimary/50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-cprimary sm:p-5 " +
                                (ended || st === "cancelled" ? "opacity-70 " : "")
                              }
                            >
                              {/* نوار رنگ نوع رویداد — نشانهٔ بصری در لبهٔ ردیف */}
                              <span
                                aria-hidden
                                className={"absolute inset-y-4 right-0 w-[3px] rounded-full " + typeStyle.text}
                                style={{ background: "currentColor" }}
                              />

                              {/* ساعت — ستون ثابت، وسط‌چین عمودی */}
                              <div className="num flex w-16 shrink-0 flex-col items-center gap-1 rounded-xl border border-cborder bg-ccard2 px-2 py-3 text-center sm:w-20">
                                <span className="block text-base font-bold leading-5 text-ctext">
                                  {fmtTime(m.start)}
                                </span>
                                <span className="block text-[11.5px] font-semibold leading-4 text-cmuted">
                                  {fmtTime(m.end)}
                                </span>
                              </div>

                              {/* ریل زمانی + نقطهٔ وضعیت: ستون فقرات فهرست — نقطه هم‌تراز وسط ردیف */}

                              {/* محتوا — سه ردیف منظم: عنوان، متادیتا، نشان‌های ویژگی */}
                              <div className="flex min-w-0 flex-1 flex-col gap-2">
                                <div className="flex min-w-0 flex-wrap items-center gap-2">
                                  {/* عنوان تک‌خطی — کوتاه‌شده با «…»؛ نشان‌ها همیشه کامل دیده می‌شوند */}
                                  <span
                                    className={
                                      "min-w-0 basis-full break-words text-base font-bold leading-7 [overflow-wrap:anywhere] " +
                                      (st === "cancelled"
                                        ? "text-cmuted line-through decoration-cdanger/50"
                                        : "text-ctext")
                                    }
                                    title={m.title}
                                  >
                                    {m.title}
                                  </span>
                                  <span
                                    className={"shrink-0 rounded-md px-1.5 py-0.5 text-[11px] font-extrabold " + typeStyle.text}
                                    style={{ background: "color-mix(in srgb, currentColor 12%, transparent)" }}
                                  >
                                    {meetingBadgeLabel(m.type)}
                                  </span>
                                  {st !== "scheduled" && <MeetingStatusBadge status={st} reason={m.cancelReason} />}
                                  {outcomePending && (
                                    <span className="shrink-0 rounded-md border border-cwarn/30 bg-cwarn/10 px-1.5 py-0.5 text-[11px] font-extrabold text-cwarn">
                                      نتیجه ثبت نشده
                                    </span>
                                  )}
                                </div>

                                {/* متادیتا — یک خط منظم: محل | شمار حاضران | واحد برگزارکننده */}
                                <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-2 text-[13px] text-csoft">
                                  <span className="inline-flex min-w-0 items-center gap-1">
                                    <MapPin size={12} className="shrink-0 text-cmuted" aria-hidden />
                                    <span className="truncate" title={m.location}>{m.location}</span>
                                  </span>
                                  {m.organizerUnitName && (
                                    <span className="hidden min-w-0 items-center gap-1 truncate text-cmuted md:inline-flex" title={m.organizerUnitName}>
                                      <span className="truncate">{m.organizerUnitName}</span>
                                    </span>
                                  )}
                                </div>

                                {/* نشان‌های ویژگی — تک‌خطی و کوتاه‌شده */}
                                {(m.mealEnabled || sharedMeeting || m.recurring || (st === "cancelled" && m.cancelReason)) && (
                                  <div className="flex min-w-0 flex-wrap items-center gap-1.5 text-[11.5px] font-bold">
                                    {m.mealEnabled && (
                                      <span
                                        className="inline-flex shrink-0 items-center gap-1 rounded-md border border-cwarn/35 bg-cwarn/10 px-1.5 py-0.5 text-cwarn"
                                        title={m.mealNotes || undefined}
                                      >
                                        <Coffee size={10} aria-hidden />
                                        {MEAL_TYPE_LABEL[m.mealType ?? "other"]}
                                      </span>
                                    )}
                                    {sharedMeeting && (
                                      <span
                                        className="inline-flex shrink-0 items-center gap-1 rounded-md border border-cprimary/35 bg-cprimary-soft px-1.5 py-0.5 text-cprimary"
                                        title={[m.organizerUnitName, m.hostUnitName, ...relatedNames]
                                          .filter(Boolean)
                                          .join(" • ")}
                                      >
                                        <Network size={10} aria-hidden />
                                        جلسهٔ مشترک
                                      </span>
                                    )}
                                    {m.recurring && (
                                      <span
                                        className="inline-flex shrink-0 items-center gap-1 rounded-md border px-1.5 py-0.5"
                                        style={{
                                          borderColor: "color-mix(in srgb, var(--indigo) 35%, transparent)",
                                          background: "color-mix(in srgb, var(--indigo) 10%, transparent)",
                                          color: "var(--indigo)",
                                        }}
                                        title="رویداد تکراری"
                                      >
                                        <Repeat size={10} aria-hidden />
                                        تکراری
                                      </span>
                                    )}
                                    {st === "cancelled" && m.cancelReason && (
                                      <span className="min-w-0 truncate text-[11.5px] font-semibold text-cdanger" title={m.cancelReason}>
                                        علت: {m.cancelReason}
                                      </span>
                                    )}
                                  </div>
                                )}
                              </div>

                              {/* عملیات — ستون ثابت در انتهای کارت، هم‌تراز عمودی */}
                              <div
                                className="flex w-full flex-wrap items-center justify-between gap-2 border-t border-cborder pt-3"
                                onClick={(e) => e.stopPropagation()}
                                onKeyDown={(e) => e.stopPropagation()}
                              >
                                <div className="flex min-w-0 items-center gap-2">
                                  {m.participants.length ? (
                                    <div className="flex items-center" aria-label="شرکت‌کنندگان">
                                      {m.participants.slice(0, 5).map((participant, index) => {
                                        const person = users.find((user) => user.id === participant.personId);
                                        return <span key={participant.personId} title={person?.name ?? "شرکت‌کننده"} style={{ marginInlineStart: index ? -8 : 0 }}><Avatar name={person?.name ?? "؟"} color={person?.color ?? "var(--muted)"} src={person?.photo ?? undefined} size={32} ring="var(--card)" /></span>;
                                      })}
                                    </div>
                                  ) : <Users size={17} className="text-cmuted" aria-hidden />}
                                  <span className="num text-xs font-medium text-csoft">{toFa(totalPeople)} نفر{guests.length > 0 && ` · ${toFa(guests.length)} مهمان`}</span>
                                </div>
                                <div className="flex flex-wrap items-center justify-end gap-1">
                                {/* اقدام‌های رکوردی — فقط از allowed_actions سرور (fail-closed) */}
                                {m.actions?.canUpdate && st === "scheduled" && startReached(m.dateKey, m.start, nowMs) && (
                                  <RowAction
                                    label="ثبت انجام شد"
                                    tone="success"
                                    onClick={() => void markDone(m)}
                                  >
                                    <CheckCircle2 size={15} aria-hidden />
                                  </RowAction>
                                )}
                                {m.actions?.canUpdate && (
                                  <RowAction label="ویرایش رویداد" onClick={() => setEditTarget(m)}>
                                    <Pencil size={15} aria-hidden />
                                  </RowAction>
                                )}
                                {hasPerm(me.permissions, "meetings.create") && (
                                  <RowAction
                                    label="ثبت دوباره از این رویداد"
                                    onClick={() => {
                                      setDuplicateTarget(m);
                                      setFormOpen(true);
                                    }}
                                  >
                                    <Copy size={15} aria-hidden />
                                  </RowAction>
                                )}
                                <RowAction label="مشاهدهٔ جزئیات" onClick={() => setDetail(m)}>
                                  <Eye size={15} aria-hidden />
                                </RowAction>
                                {m.actions?.canUpdate &&
                                  (st !== "scheduled" ? (
                                    <RowAction label="احیا" onClick={() => void restore(m)}>
                                      <RotateCcw size={15} aria-hidden />
                                    </RowAction>
                                  ) : (
                                    <RowAction label="لغو رویداد" tone="danger" onClick={() => setCancelTarget(m)}>
                                      <Ban size={15} aria-hidden />
                                    </RowAction>
                                  ))}
                                </div>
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
            <Pagination page={page} pageSize={PAGE_SIZE} total={filtered.length} onPageChange={setPage} />
          </>
        ))}
      </AdminCard>

      {(formOpen || editTarget) && (
        <MeetingFormDialog
          meeting={editTarget}
          fromMeeting={duplicateTarget}
          initialTemplate={templateToUse}
          users={users}
          locations={locations}
          missions={missions}
          meetings={meetings}
          onClose={() => {
            setFormOpen(false);
            setEditTarget(null);
            setDuplicateTarget(null);
            setTemplateToUse(null);
          }}
          onDone={(created) => {
            // ویرایش یا ثبت — هر دو فهرست را بلافاصله تازه می‌کنند
            setFormOpen(false);
            setEditTarget(null);
            setDuplicateTarget(null);
            setTemplateToUse(null);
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
          onDuplicate={(m) => {
            setDetail(null);
            setDuplicateTarget(m);
            setFormOpen(true);
          }}
          onChanged={() => {
            setDetail(null);
            void load();
          }}
        />
      )}

      <JalaliDatePicker open={pickFrom} onClose={() => setPickFrom(false)} value={advFrom || todayKey} onChange={(date) => { setAdvFrom(date); setScope("all"); }} />
      <JalaliDatePicker open={pickTo} onClose={() => setPickTo(false)} value={advTo || todayKey} onChange={(date) => { setAdvTo(date); setScope("all"); }} />
      <JalaliDatePicker open={pickDay} onClose={() => setPickDay(false)} value={selectedDate} onChange={(date) => { setSelectedDate(date); setScope("day"); setAdvFrom(""); setAdvTo(""); }} />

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

    </div>
  );
}

/** صفحه‌بندی — بازهٔ نمایش + ناوبری فشرده */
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
  const from = (page - 1) * pageSize + 1;
  const to = Math.min(page * pageSize, total);
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-cborder px-4 py-3">
      <p className="text-[12.5px] font-semibold text-cmuted">
        نمایش <span className="num font-extrabold text-csoft">{toFa(from)}</span> تا{" "}
        <span className="num font-extrabold text-csoft">{toFa(to)}</span> از{" "}
        <span className="num font-extrabold text-csoft">{toFa(total)}</span> رویداد
      </p>
      <div className="flex items-center gap-1.5">
        <AdminButton disabled={page <= 1} onClick={() => onPageChange(page - 1)}>
          قبلی
        </AdminButton>
        <span className="num rounded-lg border border-cborder bg-ccard2 px-2.5 py-1.5 text-[12.5px] font-extrabold text-csoft">
          {toFa(page)} / {toFa(pages)}
        </span>
        <AdminButton disabled={page >= pages} onClick={() => onPageChange(page + 1)}>
          بعدی
        </AdminButton>
      </div>
    </div>
  );
}

/** رنگ معنایی کاشی‌های آمار — فقط از توکن‌ها */
const COUNT_TONE = {
  neutral: "var(--text-soft)",
  warn: "var(--warn)",
  success: "var(--success)",
  danger: "var(--danger)",
} as const;

/** کاشی آمار/فیلتر وضعیت — عدد بزرگ، برچسب آرام و نقطهٔ رنگی */
function CountTile({
  selected,
  count,
  label,
  tone,
  onClick,
}: {
  selected: boolean;
  count: number;
  label: string;
  tone: keyof typeof COUNT_TONE;
  onClick: () => void;
}) {
  const color = COUNT_TONE[tone];
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      style={
        selected
          ? undefined
          : {
              background: `color-mix(in srgb, ${color} 6%, transparent)`,
              borderColor: `color-mix(in srgb, ${color} 22%, transparent)`,
            }
      }
      className={
        "flex min-h-[64px] flex-col items-start justify-center rounded-xl border px-3 py-2 text-right transition-colors " +
        (selected ? "border-cprimary bg-cprimary-soft" : "border-cborder bg-ccard2 hover:border-cprimary/40")
      }
    >
      <span
        className="num text-[22px] font-black leading-none"
        style={{ color: selected ? "var(--primary)" : color }}
      >
        {toFa(count)}
      </span>
      <span className="mt-1 flex items-center gap-1.5 text-[12px] font-bold text-cmuted">
        <span className="h-1.5 w-1.5 rounded-full" style={{ background: color }} aria-hidden />
        {label}
      </span>
    </button>
  );
}

/** چیپ فیلتر فعال — قابل حذف، تا کاربر بداند چرا فهرست کوتاه است */
function FilterChip({ label, onClear }: { label: string; onClear: () => void }) {
  return (
    <span className="inline-flex max-w-full items-center gap-1 rounded-full border border-cborder bg-ccard2 py-0.5 pl-1 pr-2.5 text-[12px] font-bold text-csoft">
      <span className="truncate">{label}</span>
      <button
        type="button"
        onClick={onClear}
        className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-cmuted transition-colors hover:bg-ccard hover:text-cdanger"
        aria-label={`حذف فیلتر ${label}`}
      >
        <X size={11} aria-hidden />
      </button>
    </span>
  );
}

/** دکمهٔ آیکونی ردیف — کم‌نویز، با tooltip و برچسب دسترس‌پذیر */
function RowAction({
  label,
  onClick,
  tone = "default",
  children,
}: {
  label: string;
  onClick: () => void;
  tone?: "default" | "success" | "danger";
  children: React.ReactNode;
}) {
  const tones = {
    default: "text-cmuted hover:bg-cprimary-soft hover:text-cprimary",
    success: "text-cmuted hover:bg-csuccess/10 hover:text-csuccess",
    danger: "text-cmuted hover:bg-cdanger/10 hover:text-cdanger",
  } as const;
  return (
    <button
      type="button"
      onClick={onClick}
      title={label}
      aria-label={label}
      className={"flex h-11 w-11 items-center justify-center rounded-xl transition-colors " + tones[tone]}
    >
      {children}
    </button>
  );
}
