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
  createMission as apiCreateMission,
  deleteMission as apiDeleteMission,
  fetchAllAssignments,
  fetchAllMeetings,
  fetchAllMissions,
  fetchAllUsers,
  updateMission as apiUpdateMission,
  type MissionInput,
} from "@/lib/admin-api";
import { errorMessage } from "@/lib/api";
import { MISSION_STATUS, type Assignment, type Meeting, type Mission } from "@/lib/types";
import type { ServerUser } from "@/lib/endpoints";
import { clockToMin, minToClock, missionDayCount, toFa } from "@/lib/format";
import { dateToKey, fmtJDate } from "@/lib/jalali";
import { JalaliDatePicker } from "@/components/app/Pickers";
import {
  AdminButton,
  AdminCard,
  AdminDialog,
  AdminInput,
  AdminTextarea,
  Badge,
  CardHeader,
  EmptyState,
  Field,
  AdminPagination,
  TableWrap,
  Td,
  Th,
} from "../ui";
import { MissionDetailDialog } from "../missions/MissionDetailDialog";
import { TimeField } from "../TimeField";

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

function MissionFormDialog({
  mission,
  users,
  onClose,
  onSaved,
}: {
  mission: Mission | null;
  users: ServerUser[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const isEdit = Boolean(mission);
  const today = dateToKey(new Date());
  const [title, setTitle] = useState(mission?.title ?? "");
  const [destination, setDestination] = useState(mission?.destination ?? "");
  const [startKey, setStartKey] = useState(mission?.startDateKey ?? today);
  const [endKey, setEndKey] = useState(mission?.endDateKey ?? today);
  const [note, setNote] = useState(mission?.note ?? "");
  const [companions, setCompanions] = useState<string[]>(mission?.companions ?? []);
  const [contactFrom, setContactFrom] = useState(
    mission?.contactFrom != null ? minToClock(mission.contactFrom) : "",
  );
  const [contactTo, setContactTo] = useState(
    mission?.contactTo != null ? minToClock(mission.contactTo) : "",
  );
  const [pickStart, setPickStart] = useState(false);
  const [pickEnd, setPickEnd] = useState(false);
  const [busy, setBusy] = useState(false);

  const activeUsers = useMemo(() => users.filter((u) => u.isActive !== false), [users]);

  const toggleCompanion = (userId: string) => {
    setCompanions((prev) =>
      prev.includes(userId) ? prev.filter((id) => id !== userId) : [...prev, userId],
    );
  };

  const submit = async () => {
    if (title.trim().length < 2) return toast.error("عنوان ماموریت را وارد کنید");
    if (destination.trim().length < 2) return toast.error("مقصد را وارد کنید");
    if (endKey < startKey) return toast.error("تاریخ پایان نمی‌تواند پیش از شروع باشد");

    const cf = contactFrom.trim() ? clockToMin(contactFrom) : undefined;
    const ct = contactTo.trim() ? clockToMin(contactTo) : undefined;
    if (cf !== undefined && ct !== undefined && cf > ct) {
      return toast.error("ساعت پایان نمی‌تواند پیش از شروع باشد");
    }

    const payload: MissionInput = {
      title: title.trim(),
      destination: destination.trim(),
      startDateKey: startKey,
      endDateKey: endKey,
      note: note.trim(),
      companions,
      ...(cf !== undefined ? { contactFrom: cf } : {}),
      ...(ct !== undefined ? { contactTo: ct } : {}),
    };

    setBusy(true);
    try {
      if (isEdit && mission) {
        await apiUpdateMission(mission.id, payload);
        toast.success("ماموریت ویرایش شد");
      } else {
        await apiCreateMission(payload);
        toast.success("ماموریت جدید ثبت شد");
      }
      onSaved();
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setBusy(false);
    }
  };

  return (
    <AdminDialog
      open
      wide
      onClose={onClose}
      title={isEdit ? "ویرایش ماموریت" : "ماموریت جدید"}
      subtitle={isEdit ? mission?.title : "ثبت سفر استانی یا خارج از شهر"}
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="عنوان ماموریت">
          <AdminInput
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="مثال: سفر استانی اردبیل"
          />
        </Field>
        <Field label="مقصد">
          <AdminInput
            value={destination}
            onChange={(e) => setDestination(e.target.value)}
            placeholder="شهر / استان"
          />
        </Field>
        <Field label="از تاریخ">
          <button type="button" className="w-full rounded-xl border border-cborder bg-ccard2 px-3 py-2.5 text-[14.5px] font-semibold text-ctext outline-none transition-colors focus:border-cprimary/60" onClick={() => setPickStart(true)}>
            <span className="num">{fmtJDate(startKey)}</span>
          </button>
        </Field>
        <Field label="تا تاریخ">
          <button type="button" className="w-full rounded-xl border border-cborder bg-ccard2 px-3 py-2.5 text-[14.5px] font-semibold text-ctext outline-none transition-colors focus:border-cprimary/60" onClick={() => setPickEnd(true)}>
            <span className="num">{fmtJDate(endKey)}</span>
          </button>
        </Field>
        <Field label="پنجرهٔ دسترسی — از ساعت (اختیاری)" hint="خالی = بدون تغییر">
          <TimeField value={contactFrom} onChange={setContactFrom} ariaLabel="پنجرهٔ دسترسی از ساعت" allowEmpty />
        </Field>
        <Field label="پنجرهٔ دسترسی — تا ساعت (اختیاری)" hint="خالی = بدون تغییر">
          <TimeField value={contactTo} onChange={setContactTo} ariaLabel="پنجرهٔ دسترسی تا ساعت" allowEmpty />
        </Field>
        <Field label="یادداشت" className="sm:col-span-2">
          <AdminTextarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="هتل، بلیت، نکات هماهنگی..."
          />
        </Field>
        <Field label="همسفران (اختیاری)" hint="از میان کاربران فعال سامانه" className="sm:col-span-2">
          {activeUsers.length === 0 ? (
            <p className="rounded-xl border border-dashed border-cborder px-4 py-3 text-center text-[13.5px] font-bold text-cmuted">
              کاربر فعالی برای انتخاب وجود ندارد
            </p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {activeUsers.map((u) => {
                const on = companions.includes(u.id);
                return (
                  <button
                    key={u.id}
                    type="button"
                    onClick={() => toggleCompanion(u.id)}
                    aria-pressed={on}
                    className={`rounded-full border px-3 py-1.5 text-[13px] font-bold transition-colors ${
                      on
                        ? "border-cprimary bg-cprimary-soft text-cprimary"
                        : "border-cborder bg-ccard2 text-csoft hover:border-cprimary/40"
                    }`}
                  >
                    {u.name}
                  </button>
                );
              })}
            </div>
          )}
        </Field>
      </div>

      <JalaliDatePicker open={pickStart} onClose={() => setPickStart(false)} value={startKey} onChange={setStartKey} />
      <JalaliDatePicker open={pickEnd} onClose={() => setPickEnd(false)} value={endKey} onChange={setEndKey} />

      <div className="mt-5 flex justify-end gap-2">
        <AdminButton onClick={onClose}>انصراف</AdminButton>
        <AdminButton tone="primary" busy={busy} onClick={() => void submit()}>
          {isEdit ? "ذخیرهٔ تغییرات" : "ثبت ماموریت"}
        </AdminButton>
      </div>
    </AdminDialog>
  );
}

