"use client";

// تب مدیریت جلسات — فهرست، جست‌وجو، فیلتر وضعیت، لغو و احیای جلسه
//
// حذف فیزیکی وجود ندارد؛ لغو = `status=cancelled` و احیا = `/restore`
// تا تاریخچهٔ جلسات سازمانی حفظ شود.

import { useEffect, useMemo, useState } from "react";
import { Search, CalendarX, RotateCcw, CalendarDays, Ban, Plus } from "lucide-react";
import { toast } from "sonner";
import { cancelMeeting, createMeeting, fetchAllMeetings, restoreMeeting, fetchAllUsers, fetchLocations } from "@/lib/admin-api";
import { errorMessage } from "@/lib/api";
import type { Meeting, MeetingType } from "@/lib/types";
import { MEETING_TYPE_LABEL } from "@/lib/types";
import type { ServerUser } from "@/lib/endpoints";
import type { AdminLocation } from "@/lib/admin-api";
import { TYPE_STYLE } from "@/lib/constants";
import { toFa, fmtTime } from "@/lib/format";
import { JalaliDatePicker } from "@/components/app/Pickers";
import { dateToKey, fmtJDate } from "@/lib/jalali";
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
  inputClass,
  TableWrap,
  Td,
  Th,
} from "../ui";

type StatusFilter = "" | "scheduled" | "cancelled";

export function MeetingsTab() {
  const [meetings, setMeetings] = useState<Meeting[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<StatusFilter>("");
  const [cancelTarget, setCancelTarget] = useState<Meeting | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [users, setUsers] = useState<ServerUser[]>([]);
  const [locations, setLocations] = useState<AdminLocation[]>([]);
  const [page, setPage] = useState(1);
  const PAGE_SIZE = 12;

  const load = async () => {
    setLoading(true);
    try {
      const [rows, us, locs] = await Promise.all([fetchAllMeetings(), fetchAllUsers(), fetchLocations()]);
      setMeetings(rows);
      setUsers(us);
      setLocations(locs);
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
  }, [query, status]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const rows = meetings.filter((m) => {
      const cancelled = m.status === "cancelled";
      if (status === "scheduled" && cancelled) return false;
      if (status === "cancelled" && !cancelled) return false;
      if (!q) return true;
      return (
        m.title.toLowerCase().includes(q) ||
        m.location.toLowerCase().includes(q) ||
        m.dateKey.includes(q)
      );
    });
    return rows.sort((a, b) => (a.dateKey < b.dateKey ? 1 : a.dateKey > b.dateKey ? -1 : b.start - a.start));
  }, [meetings, query, status]);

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
    <div className="mx-auto max-w-6xl space-y-4">
      <AdminCard>
        <CardHeader
          title="جلسات"
          subtitle={`${toFa(stats.total)} جلسه — ${toFa(stats.scheduled)} فعال، ${toFa(stats.cancelled)} لغوشده`}
          action={
            <AdminButton tone="primary" onClick={() => setCreateOpen(true)}>
              <Plus size={13} />
              جلسهٔ جدید
            </AdminButton>
          }
        />

        <div className="flex flex-wrap gap-3 border-b border-cborder px-4 py-3">
          <div className="flex min-w-[200px] flex-1 items-center gap-2 rounded-xl border border-cborder bg-ccard2 px-3 py-2">
            <Search size={15} className="shrink-0 text-cmuted" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="جست‌وجوی عنوان، مکان یا تاریخ..."
              className="w-full bg-transparent text-[12px] font-semibold outline-none placeholder:text-cmuted/70"
            />
          </div>
          <AdminSelect
            value={status}
            onChange={(e) => setStatus(e.target.value as StatusFilter)}
            className="max-w-[180px]"
          >
            <option value="">همهٔ وضعیت‌ها</option>
            <option value="scheduled">فعال</option>
            <option value="cancelled">لغوشده</option>
          </AdminSelect>
        </div>

        {loading ? (
          <EmptyState icon={<CalendarDays size={20} />} title="در حال بارگذاری جلسات..." />
        ) : filtered.length === 0 ? (
          <EmptyState icon={<CalendarDays size={20} />} title="جلسه‌ای یافت نشد" />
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
                        className="inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-bold text-white"
                        style={{ background: style.solid }}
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
                    <Td>
                      {cancelled ? <Badge tone="danger">لغوشده</Badge> : <Badge tone="success">فعال</Badge>}
                    </Td>
                    <Td className="text-left">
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

      {createOpen && (
        <CreateMeetingDialog
          users={users}
          locations={locations}
          onClose={() => setCreateOpen(false)}
          onDone={() => {
            setCreateOpen(false);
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
        <p className="text-[11.5px] font-semibold leading-5 text-cdanger">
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

function toMinutes(t: string): number {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + m;
}

function CreateMeetingDialog({
  users,
  locations,
  onClose,
  onDone,
}: {
  users: ServerUser[];
  locations: AdminLocation[];
  onClose: () => void;
  onDone: () => void;
}) {
  const [title, setTitle] = useState("");
  const [date, setDate] = useState(dateToKey(new Date()));
  const [start, setStart] = useState("10:00");
  const [end, setEnd] = useState("11:30");
  const [type, setType] = useState<MeetingType>("internal");
  const [location, setLocation] = useState(locations[0]?.name ?? "");
  const [ownerId, setOwnerId] = useState(users[0]?.id ?? "");
  const [busy, setBusy] = useState(false);
  const [pickDate, setPickDate] = useState(false);

  const submit = async () => {
    if (!title.trim()) {
      toast.error("عنوان جلسه را وارد کنید");
      return;
    }
    if (!ownerId) {
      toast.error("مالک جلسه را انتخاب کنید");
      return;
    }
    setBusy(true);
    try {
      await createMeeting({
        title: title.trim(),
        date,
        start: toMinutes(start),
        end: toMinutes(end),
        type,
        location: location || locations[0]?.name || "—",
        owners: [ownerId],
        participants: [],
        bufferBefore: 0,
        bufferAfter: 0,
        note: "",
        required: [],
        checklist: [],
      });
      toast.success("جلسه ثبت شد");
      onDone();
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setBusy(false);
    }
  };

  return (
    <AdminDialog open onClose={onClose} title="جلسهٔ جدید">
      <div className="space-y-3">
        <Field label="عنوان جلسه">
          <AdminInput value={title} onChange={(e) => setTitle(e.target.value)} />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="تاریخ">
            <button type="button" className={inputClass} onClick={() => setPickDate(true)}>
              <span className="num">{fmtJDate(date)}</span>
            </button>
          </Field>
          <Field label="نوع">
            <AdminSelect value={type} onChange={(e) => setType(e.target.value as MeetingType)}>
              {Object.entries(MEETING_TYPE_LABEL).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </AdminSelect>
          </Field>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Field label="شروع">
            <AdminInput type="time" value={start} onChange={(e) => setStart(e.target.value)} />
          </Field>
          <Field label="پایان">
            <AdminInput type="time" value={end} onChange={(e) => setEnd(e.target.value)} />
          </Field>
        </div>
        <Field label="مکان">
          <AdminSelect value={location} onChange={(e) => setLocation(e.target.value)}>
            {locations.map((l) => (
              <option key={l.id} value={l.name}>
                {l.name}
              </option>
            ))}
          </AdminSelect>
        </Field>
        <Field label="مالک تقویم">
          <AdminSelect value={ownerId} onChange={(e) => setOwnerId(e.target.value)}>
            {users.map((u) => (
              <option key={u.id} value={u.id}>
                {u.name}
              </option>
            ))}
          </AdminSelect>
        </Field>
      </div>
      <JalaliDatePicker open={pickDate} onClose={() => setPickDate(false)} value={date} onChange={setDate} />
      <div className="mt-5 flex justify-end gap-2">
        <AdminButton onClick={onClose}>انصراف</AdminButton>
        <AdminButton tone="primary" busy={busy} onClick={() => void submit()}>
          ثبت جلسه
        </AdminButton>
      </div>
    </AdminDialog>
  );
}

