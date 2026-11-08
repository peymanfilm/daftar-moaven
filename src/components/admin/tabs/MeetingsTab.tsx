"use client";

// تب مدیریت جلسات — فهرست، جست‌وجو با بازه‌های سریع، فیلتر وضعیت و مالک تقویم،
// جزئیات جلسه، ثبت/ویرایش جلسه، لغو و احیا.
//
// حذف فیزیکی وجود ندارد؛ لغو = `status=cancelled` و احیا = `/restore`
// تا تاریخچهٔ جلسات سازمانی حفظ شود.

import { useEffect, useMemo, useState } from "react";
import { Search, CalendarX, RotateCcw, CalendarDays, Ban, Plus, Eye } from "lucide-react";
import { toast } from "sonner";
import {
  cancelMeeting,
  fetchAllMeetings,
  fetchAllMissions,
  fetchAllUsers,
  fetchLocations,
  restoreMeeting,
  type AdminLocation,
} from "@/lib/admin-api";
import { errorMessage } from "@/lib/api";
import { MEETING_TYPE_LABEL, type Meeting, type Mission } from "@/lib/types";
import type { ServerUser } from "@/lib/endpoints";
import { TYPE_STYLE } from "@/lib/constants";
import { norm } from "@/lib/persian";
import { addDaysKey, dateToKey, fmtJDate, jalaliDow, keyToDate, parseJKey } from "@/lib/jalali";
import { fmtTime, toFa } from "@/lib/format";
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
} from "../ui";
import { MeetingFormDialog } from "../meetings/MeetingFormDialog";
import { MeetingDetailDialog } from "../meetings/MeetingDetailDialog";

type StatusFilter = "" | "scheduled" | "cancelled";
type Scope = "future" | "week" | "month" | "past" | "all";

const SCOPES: { key: Scope; label: string }[] = [
  { key: "future", label: "آینده" },
  { key: "week", label: "این هفته" },
  { key: "month", label: "این ماه" },
  { key: "past", label: "گذشته" },
  { key: "all", label: "همه" },
];

export function MeetingsTab() {
  const [meetings, setMeetings] = useState<Meeting[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<StatusFilter>("");
  const [owner, setOwner] = useState("");
  const [scope, setScope] = useState<Scope>("future");
  const [cancelTarget, setCancelTarget] = useState<Meeting | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<Meeting | null>(null);
  const [detail, setDetail] = useState<Meeting | null>(null);
  const [users, setUsers] = useState<ServerUser[]>([]);
  const [locations, setLocations] = useState<AdminLocation[]>([]);
  const [missions, setMissions] = useState<Mission[]>([]);
  const [page, setPage] = useState(1);
  const PAGE_SIZE = 12;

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
  }, [query, status, owner, scope]);

  const nameById = useMemo(() => {
    const map: Record<string, string> = {};
    for (const u of users) map[u.id] = u.name;
    return map;
  }, [users]);

  const todayKey = dateToKey(new Date());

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
      const cancelled = m.status === "cancelled";
      if (status === "scheduled" && cancelled) return false;
      if (status === "cancelled" && !cancelled) return false;
      if (owner && !m.owners.includes(owner)) return false;

      if (scope === "future" && m.dateKey < todayKey) return false;
      if (scope === "past" && m.dateKey >= todayKey) return false;
      if (rangeFrom && rangeTo && (m.dateKey < rangeFrom || m.dateKey > rangeTo)) return false;
      if (monthPrefix && !m.dateKey.startsWith(monthPrefix)) return false;

      if (!nq) return true;
      const hay = norm(
        [
          m.title,
          m.location,
          MEETING_TYPE_LABEL[m.type],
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
  }, [meetings, query, status, owner, scope, todayKey, nameById]);

  const paginated = useMemo(() => {
    const start = (page - 1) * PAGE_SIZE;
    return filtered.slice(start, start + PAGE_SIZE);
  }, [filtered, page]);

  const restore = async (m: Meeting) => {
    try {
      await restoreMeeting(m.id);
      toast.success("جلسه احیا شد");
      await load();
    } catch (error) {
      toast.error(errorMessage(error));
    }
  };

  const stats = {
    total: meetings.length,
    scheduled: meetings.filter((m) => m.status !== "cancelled").length,
    cancelled: meetings.filter((m) => m.status === "cancelled").length,
  };

  return (
    <div className="space-y-4">
      <AdminCard>
        <CardHeader
          title="رویدادها"
          subtitle={`${toFa(stats.total)} رویداد — ${toFa(stats.scheduled)} فعال، ${toFa(stats.cancelled)} لغوشده`}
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
            <AdminSelect
              value={status}
              onChange={(e) => setStatus(e.target.value as StatusFilter)}
              className="max-w-[160px]"
            >
              <option value="">همهٔ وضعیت‌ها</option>
              <option value="scheduled">فعال</option>
              <option value="cancelled">لغوشده</option>
            </AdminSelect>
            <AdminSelect
              value={owner}
              onChange={(e) => setOwner(e.target.value)}
              className="max-w-[190px]"
            >
              <option value="">همهٔ مالکان تقویم</option>
              {users.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name}
                </option>
              ))}
            </AdminSelect>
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
          <EmptyState icon={<CalendarDays size={20} />} title="رویدادی یافت نشد" hint="فیلترها یا بازهٔ زمانی را تغییر دهید" />
        ) : (
          <>
            <TableWrap>
              <thead>
                <tr>
                  <Th>عنوان</Th>
                  <Th>نوع</Th>
                  <Th>تاریخ</Th>
                  <Th>ساعت</Th>
                  <Th>مکان</Th>
                  <Th>حاضران</Th>
                  <Th>مالک تقویم</Th>
                  <Th>وضعیت</Th>
                  <Th className="text-left">عملیات</Th>
                </tr>
              </thead>
              <tbody>
                {paginated.map((m) => {
                  const cancelled = m.status === "cancelled";
                  const style = TYPE_STYLE[m.type];
                  return (
                    <tr key={m.id} className={cancelled ? "opacity-60" : ""}>
                      <Td className="font-bold">{m.title}</Td>
                      <Td>
                        <span
                          className="inline-flex items-center rounded-full px-2 py-0.5 text-[12px] font-bold text-white"
                          style={{ background: style.bg }}
                        >
                          {MEETING_TYPE_LABEL[m.type]}
                        </span>
                      </Td>
                      <Td className="num text-csoft">{fmtJDate(m.dateKey)}</Td>
                      <Td className="num text-csoft">
                        {fmtTime(m.start)} - {fmtTime(m.end)}
                      </Td>
                      <Td className="text-csoft">{m.location}</Td>
                      <Td className="num text-csoft">{toFa(m.participants.length)} نفر</Td>
                      <Td className="text-csoft">
                        {m.owners.map((id) => nameById[id] ?? id).join("، ") || "—"}
                      </Td>
                      <Td>
                        {cancelled ? <Badge tone="danger">لغوشده</Badge> : <Badge tone="success">فعال</Badge>}
                      </Td>
                      <Td className="text-left">
                        <div className="flex justify-end gap-1.5">
                          <AdminButton onClick={() => setDetail(m)}>
                            <Eye size={13} />
                            جزئیات
                          </AdminButton>
                          {cancelled ? (
                            <AdminButton onClick={() => void restore(m)}>
                              <RotateCcw size={13} />
                              احیا
                            </AdminButton>
                          ) : (
                            <AdminButton tone="danger" onClick={() => setCancelTarget(m)}>
                              <Ban size={13} />
                              لغو
                            </AdminButton>
                          )}
                        </div>
                      </Td>
                    </tr>
                  );
                })}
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
      toast.success("جلسه لغو شد", { description: "سابقهٔ جلسه در دیتابیس حفظ می‌شود" });
      onDone();
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setBusy(false);
    }
  };

  return (
    <AdminDialog open onClose={onClose} title="لغو جلسه" subtitle={meeting.title}>
      <div className="mb-3 flex items-start gap-2 rounded-xl border border-cdanger/40 bg-cdanger/10 px-3 py-2.5">
        <CalendarX size={16} className="mt-0.5 shrink-0 text-cdanger" />
        <p className="text-[13.5px] font-semibold leading-5 text-cdanger">
          جلسه حذف فیزیکی نمی‌شود؛ فقط لغو شده و از تقویم کنار می‌رود. در صورت نیاز می‌توانید آن را احیا کنید.
        </p>
      </div>
      <Field label="دلیل لغو (اختیاری)">
        <AdminInput
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          placeholder="مثال: تغییر برنامهٔ معاون"
        />
      </Field>
      <div className="mt-5 flex justify-end gap-2">
        <AdminButton onClick={onClose}>انصراف</AdminButton>
        <AdminButton tone="danger" busy={busy} onClick={() => void submit()}>
          تأیید لغو جلسه
        </AdminButton>
      </div>
    </AdminDialog>
  );
}
