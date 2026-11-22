"use client";

// تب مدیریت ماموریت‌ها — فهرست، ثبت، ویرایش، بستن/بازکردن و حذف
//
// • بستن ماموریت = `closed=true` (برای حفظ پیوند رویدادها و تکالیف)
// • حذف فیزیکی با تأیید انجام می‌شود؛ پیوند رویدادها/تکالیف باز می‌شود
// • جزئیات ماموریت (برنامهٔ ساعتی سفر، پنجرهٔ دسترسی، رویدادها و تکالیف پیوندی)
//   از دیالوگ «جزئیات» مدیریت می‌شود — هم‌راستا با اپ موبایل

import { useEffect, useMemo, useState } from "react";
import { Search, Plane, Plus, Pencil, Trash2, Lock, Unlock, Eye } from "lucide-react";
import { toast } from "sonner";
import {
  deleteMission as apiDeleteMission,
  fetchAllAssignments,
  fetchAllMeetings,
  fetchAllMissions,
  fetchAllUsers,
  updateMission as apiUpdateMission,
} from "@/lib/admin-api";
import { errorMessage } from "@/lib/api";
import { MISSION_STATUS, type Assignment, type Meeting, type Mission } from "@/lib/types";
import type { ServerUser } from "@/lib/endpoints";
import { missionDayCount, toFa } from "@/lib/format";
import { fmtJDate } from "@/lib/jalali";
import {
  AdminButton,
  AdminCard,
  AdminDialog,
  Badge,
  CardHeader,
  EmptyState,
  AdminPagination,
  TableWrap,
  Td,
  Th,
} from "../ui";
import { MissionDetailDialog } from "../missions/MissionDetailDialog";
import { MissionFormDialog } from "./MissionFormDialog";

type StatusFilter = "" | "open" | "closed";

export function MissionsTab() {
  const [rows, setRows] = useState<Mission[]>([]);
  const [users, setUsers] = useState<ServerUser[]>([]);
  const [meetings, setMeetings] = useState<Meeting[]>([]);
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<StatusFilter>("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<Mission | null>(null);
  const [detailId, setDetailId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<Mission | null>(null);
  const PAGE_SIZE = 12;

  const load = async () => {
    setLoading(true);
    try {
      const [missions, us, ms, asg] = await Promise.all([
        fetchAllMissions(),
        fetchAllUsers(),
        fetchAllMeetings(),
        fetchAllAssignments(),
      ]);
      setRows(missions);
      setUsers(us);
      setMeetings(ms);
      setAssignments(asg);
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return rows
      .filter((m) => {
        if (status === "open" && m.closed) return false;
        if (status === "closed" && !m.closed) return false;
        if (!q) return true;
        return m.title.toLowerCase().includes(q) || m.destination.toLowerCase().includes(q);
      })
      .sort((a, b) => (a.startDateKey < b.startDateKey ? 1 : -1));
  }, [rows, query, status]);

  useEffect(() => {
    setPage(1);
  }, [query, status]);

  const paginated = useMemo(() => {
    const start = (page - 1) * PAGE_SIZE;
    return filtered.slice(start, start + PAGE_SIZE);
  }, [filtered, page]);

  const detail = detailId ? rows.find((m) => m.id === detailId) ?? null : null;

  const toggleClosed = async (m: Mission) => {
    setBusyId(m.id);
    try {
      const updated = await apiUpdateMission(m.id, { closed: !m.closed });
      setRows((prev) => prev.map((x) => (x.id === m.id ? updated : x)));
      toast.success(m.closed ? "ماموریت بازگشایی شد" : "ماموریت بسته شد");
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setBusyId(null);
    }
  };

  const confirmDelete = async () => {
    if (!deleting) return;
    setBusyId(deleting.id);
    try {
      await apiDeleteMission(deleting.id);
      setRows((prev) => prev.filter((x) => x.id !== deleting.id));
      toast.success("ماموریت حذف شد");
      setDeleting(null);
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setBusyId(null);
    }
  };
  return (
    <div className="space-y-4">
      <AdminCard>
        <CardHeader
          title="ماموریت‌ها"
          subtitle={`${toFa(rows.length)} ماموریت — ${toFa(rows.filter((m) => !m.closed).length)} باز`}
          action={
            <AdminButton tone="primary" onClick={() => setCreating(true)}>
              <Plus size={15} />
              ماموریت جدید
            </AdminButton>
          }
        />

        <div className="flex flex-wrap gap-3 border-b border-cborder px-4 py-3">
          <div className="flex min-w-[200px] flex-1 items-center gap-2 rounded-xl border border-cborder bg-ccard2 px-3 py-2">
            <Search size={15} className="shrink-0 text-cmuted" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="جست‌وجوی عنوان یا مقصد..."
              className="w-full bg-transparent text-[14px] font-semibold outline-none placeholder:text-cmuted/70"
            />
          </div>
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value as StatusFilter)}
            className="max-w-[180px] rounded-xl border border-cborder bg-ccard2 px-3 py-2.5 text-[14.5px] font-semibold text-ctext outline-none focus:border-cprimary/60"
          >
            <option value="">همه</option>
            <option value="open">باز</option>
            <option value="closed">بسته‌شده</option>
          </select>
        </div>

        {loading ? (
          <EmptyState icon={<Plane size={20} />} title="در حال بارگذاری ماموریت‌ها..." />
        ) : filtered.length === 0 ? (
          <EmptyState icon={<Plane size={20} />} title="ماموریتی یافت نشد" />
        ) : (
          <>
            <TableWrap>
              <thead>
                <tr>
                  <Th>عنوان</Th>
                  <Th>مقصد</Th>
                  <Th>از تاریخ</Th>
                  <Th>تا تاریخ</Th>
                  <Th>روزها</Th>
                  <Th>وضعیت</Th>
                  <Th className="text-left">عملیات</Th>
                </tr>
              </thead>
              <tbody>
                {paginated.map((m) => (
                  <tr key={m.id} className={m.closed ? "opacity-60" : ""}>
                    <Td className="font-bold">{m.title}</Td>
                    <Td className="text-csoft">{m.destination}</Td>
                    <Td className="num text-csoft">{fmtJDate(m.startDateKey)}</Td>
                    <Td className="num text-csoft">{fmtJDate(m.endDateKey)}</Td>
                    <Td>
                      <span className="num inline-flex items-center rounded-full bg-cprimary-soft px-2 py-0.5 text-[12px] font-black text-cprimary">
                        {toFa(missionDayCount(m.startDateKey, m.endDateKey))} روز
                      </span>
                    </Td>
                    <Td>
                      {m.closed ? (
                        <Badge tone="neutral">{MISSION_STATUS.closed}</Badge>
                      ) : (
                        <Badge tone="primary">باز</Badge>
                      )}
                    </Td>
                    <Td className="text-left">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => setDetailId(m.id)}
                          title="جزئیات و برنامهٔ سفر"
                          className="flex h-8 w-8 items-center justify-center rounded-lg border border-cborder bg-ccard2 text-csoft transition-colors hover:border-cprimary/50 hover:text-cprimary"
                        >
                          <Eye size={14} />
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditing(m)}
                          title="ویرایش"
                          className="flex h-8 w-8 items-center justify-center rounded-lg border border-cborder bg-ccard2 text-csoft transition-colors hover:border-cprimary/50 hover:text-cprimary"
                        >
                          <Pencil size={14} />
                        </button>
                        <button
                          type="button"
                          onClick={() => void toggleClosed(m)}
                          disabled={busyId === m.id}
                          title={m.closed ? "بازگشایی" : "بستن"}
                          className="flex h-8 w-8 items-center justify-center rounded-lg border border-cborder bg-ccard2 text-csoft transition-colors hover:border-cprimary/50 hover:text-cprimary disabled:opacity-50"
                        >
                          {m.closed ? <Unlock size={14} /> : <Lock size={14} />}
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleting(m)}
                          title="حذف"
                          className="flex h-8 w-8 items-center justify-center rounded-lg border border-cborder bg-ccard2 text-csoft transition-colors hover:border-cdanger/50 hover:text-cdanger"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </Td>
                  </tr>
                ))}
              </tbody>
            </TableWrap>
            <AdminPagination page={page} pageSize={PAGE_SIZE} total={filtered.length} onPageChange={setPage} />
          </>
        )}
      </AdminCard>

      {(creating || editing) && (
        <MissionFormDialog
          mission={editing}
          users={users}
          onClose={() => {
            setCreating(false);
            setEditing(null);
          }}
          onSaved={() => {
            setCreating(false);
            setEditing(null);
            void load();
          }}
        />
      )}

      {detail && (
        <MissionDetailDialog
          mission={detail}
          users={users}
          meetings={meetings}
          assignments={assignments}
          onClose={() => setDetailId(null)}
          onChanged={() => void load()}
        />
      )}

      {deleting && (
        <AdminDialog
          open
          onClose={() => setDeleting(null)}
          title="حذف ماموریت"
          subtitle={deleting.title}
        >
          <p className="text-[14px] font-semibold leading-6 text-csoft">
            با حذف، ماموریت برای همیشه پاک می‌شود و پیوند رویدادها و تکالیف آن باز می‌شود.
            برای حفظ تاریخچه، بهتر است به‌جای حذف از «بستن» استفاده کنید.
          </p>
          <div className="mt-5 flex justify-end gap-2">
            <AdminButton onClick={() => setDeleting(null)}>انصراف</AdminButton>
            <AdminButton tone="danger" busy={busyId === deleting.id} onClick={() => void confirmDelete()}>
              <Trash2 size={14} />
              حذف ماموریت
            </AdminButton>
          </div>
        </AdminDialog>
      )}
    </div>
  );
}

