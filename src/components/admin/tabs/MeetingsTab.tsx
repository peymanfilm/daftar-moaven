"use client";

// تب مدیریت رویدادها — فهرست گروه‌بندی‌شده بر اساس روز، جست‌وجو با بازه‌های سریع،
// فیلتر وضعیت سه‌حالته (تنظیم‌شده / انجام شد / انجام نشد)، فیلتر پیشرفته
// (تاریخ/نوع/دامنه)، ویرایش سریع هر ردیف، ثبت «انجام شد»، لغو و احیا.
//
// • ستون «مالک تقویم» طبق دستورالعمل حذف شد (هویت رویداد = بچ «نوع — دامنه»)
// • حذف فیزیکی وجود ندارد؛ چرخهٔ عمر: تنظیم‌شده → انجام شد / انجام نشد
//   و بازگردانی به تنظیم‌شده — تا تاریخچهٔ «چه جلساتی برگزار شد» حفظ شود.
// • آمار بالای فهرست تعاملی است: با کلیک، همان وضعیت فیلتر می‌شود.

import { useEffect, useMemo, useState } from "react";
import {
  Search,
  CalendarX,
  RotateCcw,
  CalendarDays,
  Ban,
  CheckCircle2,
  Clock3,
  Plus,
  Eye,
  Pencil,
  SlidersHorizontal,
  X,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import {
  cancelMeeting,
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
  AdminDialog,
  AdminInput,
  AdminPagination,
  AdminSelect,
  Badge,
  CardHeader,
  EmptyState,
  Field,
  TableWrap,
  Td,
  Th,
  inputClass,
} from "../ui";
import { MeetingFormDialog } from "../meetings/MeetingFormDialog";
import { MeetingDetailDialog } from "../meetings/MeetingDetailDialog";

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

/** بج وضعیت رویداد — سه‌حالته با آیکن؛ دلیل لغو در tooltip */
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
      title={st === "cancelled" && reason ? `دلیل: ${reason}` : meta.hint}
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
  // فیلتر پیشرفته — تاریخ، نوع (دسته) و دامنه؛ ستون «مالک تقویم» حذف شده است
  const [advOpen, setAdvOpen] = useState(false);
  const [advType, setAdvType] = useState<"" | TopCategory>("");
  const [advDomain, setAdvDomain] = useState<"" | MeetingScope>("");
  const [advFrom, setAdvFrom] = useState("");
  const [advTo, setAdvTo] = useState("");
  const [pickFrom, setPickFrom] = useState(false);
  const [pickTo, setPickTo] = useState(false);
  const [cancelTarget, setCancelTarget] = useState<Meeting | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<Meeting | null>(null);
  const [detail, setDetail] = useState<Meeting | null>(null);
  const [users, setUsers] = useState<ServerUser[]>([]);
  const [locations, setLocations] = useState<AdminLocation[]>([]);
  const [missions, setMissions] = useState<Mission[]>([]);
  const [page, setPage] = useState(1);
  const PAGE_SIZE = 12;

  // ساعت زنده (هر ۳۰ ثانیه) — مبنای گیت زمانی دکمهٔ «انجام شد»:
  // دکمه فقط بعد از فرا رسیدن وقت شروع رویداد ظاهر می‌شود
  const [nowMs, setNowMs] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNowMs(Date.now()), 30000);
    return () => clearInterval(t);
  }, []);

  const load = async () => {
    setLoading(true);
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

  const filtered = useMemo(() => {
    const nq = norm(query);
    let rangeFrom: string | null = null;
    let rangeTo: string | null = null;
    let monthPrefix = "";
    if (scope === "week") {
      const ws = addDaysKey(todayKey, -jalaliDow(keyToDate(todayKey)));
      rangeFrom = ws;
      rangeTo = addDaysKey(ws, 6);
    } else if (scope === "month") {
      const j = parseJKey(todayKey);
      monthPrefix = `${j.jy}-${String(j.jm).padStart(2, "0")}-`;
    }

    const rows = meetings.filter((m) => {
      const st: MeetingStatus = m.status ?? "scheduled";
      if (status && st !== status) return false;

      if (scope === "future" && m.dateKey < todayKey) return false;
      if (scope === "past" && m.dateKey >= todayKey) return false;
      if (rangeFrom && rangeTo && (m.dateKey < rangeFrom || m.dateKey > rangeTo)) return false;
      if (monthPrefix && !m.dateKey.startsWith(monthPrefix)) return false;

      // فیلتر پیشرفته: نوع (دسته)، دامنه و بازهٔ تاریخ
      if (advType && categoryOf(m.type) !== advType) return false;
      if (advDomain === "internal" && m.type.startsWith("external")) return false;
      if (advDomain === "external" && !m.type.startsWith("external")) return false;
      if (advFrom && m.dateKey < advFrom) return false;
      if (advTo && m.dateKey > advTo) return false;

      if (!nq) return true;
      const hay = norm(
        [
          m.title,
          m.location,
          meetingBadgeLabel(m.type),
          ...m.participants.map((p) => nameById[p.personId] ?? ""),
        ].join(" · "),
      );
      return hay.includes(nq);
    });
    // مرتب‌سازی رویدادها: نزدیک‌ترین روز و ساعت بالا، بقیه به ترتیب پایین‌تر
    // (صعودی بر اساس روز، سپس صعودی بر اساس ساعت) — هماهنگ با موبایل (SearchScreen)
    return rows.sort((a, b) =>
      a.dateKey === b.dateKey ? a.start - b.start : a.dateKey < b.dateKey ? -1 : 1,
    );
  }, [
    meetings,
    query,
    status,
    scope,
    todayKey,
    nameById,
    advType,
    advDomain,
    advFrom,
    advTo,
  ]);

  const paginated = useMemo(() => {
    const start = (page - 1) * PAGE_SIZE;
    return filtered.slice(start, start + PAGE_SIZE);
  }, [filtered, page]);

  /** گروه‌بندی روزانهٔ ردیف‌های صفحهٔ جاری — چون فهرست صعودی است، گروه‌ها پشت‌سرهم می‌آیند */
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
          subtitle={`${toFa(stats.total)} رویداد — ${toFa(stats.scheduled)} تنظیم‌شده، ${toFa(stats.done)} انجام‌شده، ${toFa(stats.cancelled)} انجام‌نشده`}
          action={
            <AdminButton tone="primary" onClick={() => setFormOpen(true)}>
              <Plus size={13} />
              رویداد جدید
            </AdminButton>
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

          {/* فیلتر پیشرفته: تاریخ، نوع، دامنه — وب: فیلتربار افقی؛ موبایل: کشویی (DashboardScreen) */}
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

          {/* آمار تعاملی وضعیت — کلیک = فیلتر همان وضعیت (هماهنگ با موبایل: شیت فیلتر) */}
          <div className="no-scrollbar flex gap-2 overflow-x-auto" role="group" aria-label="فیلتر وضعیت رویدادها">
            <StatusPill
              selected={status === ""}
              count={stats.total}
              label="همه"
              dot="bg-cmuted"
              onClick={() => setStatus("")}
            />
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
            <TableWrap>
              <thead>
                <tr>
                  <Th>عنوان</Th>
                  <Th>نوع</Th>
                  <Th>ساعت</Th>
                  <Th>مکان</Th>
                  <Th>حاضران</Th>
                  <Th>وضعیت</Th>
                  <Th className="text-left">عملیات</Th>
                </tr>
              </thead>
              <tbody>
                {pageGroups.flatMap((g) => [
                  <tr key={`day-${g.key}`} className="bg-ccard2/70">
                    <Td colSpan={7} className="!py-2">
                      <div className="flex items-center gap-2">
                        <CalendarDays size={14} className="shrink-0 text-cprimary" aria-hidden />
                        <span
                          className={
                            "text-[13.5px] font-extrabold " + (g.key === todayKey ? "text-cprimary" : "text-ctext")
                          }
                        >
                          {fmtJDateLong(g.key)}
                        </span>
                        {g.key === todayKey && <Badge tone="primary">امروز</Badge>}
                        <span className="num text-[12px] font-bold text-cmuted">
                          {toFa(g.items.length)} رویداد
                        </span>
                      </div>
                    </Td>
                  </tr>,
                  ...g.items.map((m) => {
                    const st: MeetingStatus = m.status ?? "scheduled";
                    const style = TYPE_STYLE[m.type];
                    // رویداد تنظیم‌شده‌ای که وقتش گذشته و نتیجه‌اش ثبت نشده —
                    // همان «جلساتی که علیرغم تنظیم وقت، تکلیفشان روشن نیست»
                    const outcomePending = st === "scheduled" && m.dateKey < todayKey;
                    return (
                      <tr
                        key={m.id}
                        className={
                          st === "cancelled" ? "opacity-60" : st === "done" ? "opacity-80" : outcomePending ? "bg-cwarn/[0.04]" : ""
                        }
                      >
                        <Td className="font-bold">
                          <span className={st === "cancelled" ? "line-through decoration-cdanger/50" : ""}>
                            {m.title}
                          </span>
                        </Td>
                        <Td>
                          <span
                            className={"inline-flex items-center rounded-full px-2 py-0.5 text-[12px] font-bold text-white " + style.bg}
                          >
                            {meetingBadgeLabel(m.type)}
                          </span>
                        </Td>
                        <Td className="num text-csoft">
                          {fmtTime(m.start)} - {fmtTime(m.end)}
                        </Td>
                        <Td className="text-csoft">{m.location}</Td>
                        <Td className="num text-csoft">{toFa(m.participants.length)} نفر</Td>
                        <Td>
                          <div className="flex flex-col items-start gap-1">
                            <MeetingStatusBadge status={st} reason={m.cancelReason} />
                            {outcomePending && (
                              <span className="rounded-full border border-cwarn/30 bg-cwarn/10 px-2 py-0.5 text-[11px] font-bold text-cwarn">
                                نتیجه ثبت نشده
                              </span>
                            )}
                          </div>
                        </Td>
                        <Td className="text-left">
                          <div className="flex justify-end gap-1.5">
                            {/* «انجام شد» فقط پس از فرا رسیدن وقت شروع — طبق دستورالعمل */}
                            {st === "scheduled" && startReached(m.dateKey, m.start, nowMs) && (
                              <AdminButton tone="success" onClick={() => void markDone(m)} title="این رویداد برگزار و تمام شد">
                                <CheckCircle2 size={13} />
                                انجام شد
                              </AdminButton>
                            )}
                            <AdminButton onClick={() => setEditTarget(m)} title="ویرایش سریع رویداد">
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
                                {st === "cancelled" ? "احیا" : "بازگردانی"}
                              </AdminButton>
                            ) : (
                              <AdminButton tone="danger" onClick={() => setCancelTarget(m)} title="این رویداد برگزار نشد">
                                <Ban size={13} />
                                لغو
                              </AdminButton>
                            )}
                          </div>
                        </Td>
                      </tr>
                    );
                  }),
                ])}
              </tbody>
            </TableWrap>
            <AdminPagination page={page} pageSize={PAGE_SIZE} total={filtered.length} onPageChange={setPage} />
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
          onDone={() => {
            setFormOpen(false);
            setEditTarget(null);
            void load();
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
        <CancelDialog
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

function CancelDialog({
  meeting,
  onClose,
  onDone,
}: {
  meeting: Meeting;
  onClose: () => void;
  onDone: () => void;
}) {
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    setBusy(true);
    try {
      await cancelMeeting(meeting.id, reason.trim() || undefined);
      toast.success("رویداد به‌عنوان «انجام نشد» ثبت شد", {
        description: "سابقهٔ رویداد در دیتابیس حفظ می‌شود",
      });
      onDone();
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setBusy(false);
    }
  };

  return (
    <AdminDialog open onClose={onClose} title="ثبت «انجام نشد»" subtitle={meeting.title}>
      <div className="mb-3 flex items-start gap-2 rounded-xl border border-cdanger/40 bg-cdanger/10 px-3 py-2.5">
        <CalendarX size={16} className="mt-0.5 shrink-0 text-cdanger" />
        <p className="text-[13.5px] font-semibold leading-5 text-cdanger">
          رویداد حذف فیزیکی نمی‌شود؛ به‌عنوان «انجام نشد» ثبت می‌شود تا مشخص باشد با وجود تنظیم وقت، برگزار نشده است.
        </p>
      </div>
      <Field label="دلیل (اختیاری)">
        <AdminInput
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          placeholder="مثال: تغییر برنامهٔ معاون"
        />
      </Field>
      <div className="mt-5 flex justify-end gap-2">
        <AdminButton onClick={onClose}>انصراف</AdminButton>
        <AdminButton tone="danger" busy={busy} onClick={() => void submit()}>
          تأیید «انجام نشد»
        </AdminButton>
      </div>
    </AdminDialog>
  );
}
