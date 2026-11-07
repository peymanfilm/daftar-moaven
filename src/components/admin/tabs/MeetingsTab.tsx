"use client";

// تب مدیریت جلسات — فهرست، جست‌وجو، فیلتر وضعیت، لغو و احیای جلسه
//
// حذف فیزیکی وجود ندارد؛ لغو = `status=cancelled` و احیا = `/restore`
// تا تاریخچهٔ جلسات سازمانی حفظ شود.

import { useEffect, useMemo, useState } from "react";
import { Search, CalendarX, RotateCcw, CalendarDays, Ban, Plus, Pencil } from "lucide-react";
import { toast } from "sonner";
import { cancelMeeting, createMeeting, fetchAllMeetings, restoreMeeting, fetchAllUsers, fetchLocations, updateMeeting } from "@/lib/admin-api";
import { errorMessage } from "@/lib/api";
import type { Meeting } from "@/lib/types";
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
  AdminSelect,
  Badge,
  CardHeader,
  EmptyState,
  Field,
  inputClass,
} from "../ui";

type StatusFilter = "" | "scheduled" | "cancelled";

export function MeetingsTab() {
  const [meetings, setMeetings] = useState<Meeting[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<StatusFilter>("");
  const [cancelTarget, setCancelTarget] = useState<Meeting | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [editingMeeting, setEditingMeeting] = useState<Meeting | null>(null);
  const [users, setUsers] = useState<ServerUser[]>([]);
  const [locations, setLocations] = useState<AdminLocation[]>([]);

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
    // نزدیک‌ترین روز و ساعت در بالا، سپس بقیه
    return rows.sort((a, b) =>
      a.dateKey === b.dateKey ? a.start - b.start : a.dateKey < b.dateKey ? -1 : 1
    );
  }, [meetings, query, status]);

  // گروه‌بندی جلسات بر اساس روز
  const groups = useMemo(() => {
    const map: Record<string, Meeting[]> = {};
    for (const m of filtered) {
      (map[m.dateKey] ??= []).push(m);
    }
    return Object.keys(map).sort((a, b) => (a < b ? -1 : a > b ? 1 : 0)).map((key) => ({
      key,
      items: map[key],
    }));
  }, [filtered]);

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
            {groups.map((g) => (
              <section key={g.key} className="mt-4">
                <div className="flex items-center gap-2 px-4 py-1.5 border-b border-cborder/50 bg-ccard/30">
                  <span className="text-[11px] font-extrabold text-cmuted">{fmtJDate(g.key, { withWeekday: true, withYear: false })}</span>
                  <span className="num text-[10px] font-bold text-cmuted">{toFa(g.items.length)} جلسه</span>
                </div>
                <div className="overflow-x-auto border border-cborder rounded-xl">
                  <table className="w-full text-left text-sm">
                    <thead>
                      <tr className="text-[10px] font-bold text-cmuted bg-ccard/30">
                        <th className="px-3 py-2">عنوان</th>
                        <th className="px-3 py-2">نوع</th>
                        <th className="px-3 py-2">ساعت</th>
                        <th className="px-3 py-2">مکان</th>
                        <th className="px-3 py-2">حاضران</th>
                        <th className="px-3 py-2">وضعیت</th>
                        <th className="px-3 py-2">عملیات</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-cborder/50">
                      {g.items.map((m) => {
                        const cancelled = m.status === "cancelled";
                        const style = TYPE_STYLE[m.type];
                        return (
                          <tr key={m.id} className={cancelled ? "opacity-60" : ""}>
                            <td className="px-3 py-2.5 font-bold">{m.title}</td>
                            <td className="px-3 py-2.5">
                              <span
                                className="inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-bold text-white"
                                style={{ background: style.solid }}
                              >
                                {MEETING_TYPE_LABEL[m.type]}
                              </span>
                            </td>
                            <td className="px-3 py-2.5 num text-csoft">
                              {fmtTime(m.start)} - {fmtTime(m.end)}
                            </td>
                            <td className="px-3 py-2.5 text-csoft">{m.location}</td>
                            <td className="px-3 py-2.5 num text-csoft">{toFa(m.participants.length)} نفر</td>
                            <td className="px-3 py-2.5">
                              {cancelled ? <Badge tone="danger">لغوشده</Badge> : <Badge tone="success">فعال</Badge>}
                            </td>
                            <td className="px-3 py-2.5">
                              <div className="flex gap-2">
                                {!cancelled && (
                                  <AdminButton onClick={() => { setEditingMeeting(m); setCreateOpen(true); }}>
                                    <Pencil size={13} />
                                    ویرایش
                                  </AdminButton>
                                )}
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
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </section>
            ))}
          </>
        )}
      </AdminCard>

      {createOpen && (
        <CreateMeetingDialog
          users={users}
          locations={locations}
          onClose={() => { setCreateOpen(false); setEditingMeeting(null); }}
          onDone={() => { setCreateOpen(false); setEditingMeeting(null); void load(); }}
          meeting={editingMeeting}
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
function minutesToTime(min: number): string {
  const h = Math.floor(min / 60);
  const m = min % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

function CreateMeetingDialog({
  users,
  locations,
  onClose,
  onDone,
  meeting,
}: {
  users: ServerUser[];
  locations: AdminLocation[];
  onClose: () => void;
  onDone: () => void;
  meeting?: Meeting | null;
}) {
  const [title, setTitle] = useState("");
  const [date, setDate] = useState(dateToKey(new Date()));
  const [start, setStart] = useState("10:00");
  const [durationMin, setDurationMin] = useState(60);
  const [type, setType] = useState("internal");
  const [location, setLocation] = useState(locations[0]?.name ?? "");
  const [ownerId, setOwnerId] = useState(users[0]?.id ?? "");
  const [participantIds, setParticipantIds] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [pickDate, setPickDate] = useState(false);

  const allUserIds = useMemo(() => users.map((u) => u.id), [users]);
  const isSelectAll = participantIds.length > 0 && participantIds.length === allUserIds.length;

  useEffect(() => {
    if (!meeting) return;
    setTitle(meeting.title);
    setDate(meeting.dateKey);
    setStart(minutesToTime(meeting.start));
    setDurationMin(meeting.end - meeting.start);
    setType(meeting.type);
    setLocation(meeting.location);
    setOwnerId(meeting.owners[0] ?? users[0]?.id ?? "");
    setParticipantIds(meeting.participants.map((p) => p.personId));
  }, [meeting, users]);

  const toggleParticipant = (userId: string) => {
    setParticipantIds((prev) =>
      prev.includes(userId) ? prev.filter((id) => id !== userId) : [...prev, userId]
    );
  };

  const toggleSelectAll = () => {
    if (isSelectAll) {
      setParticipantIds([]);
    } else {
      setParticipantIds([...allUserIds]);
    }
  };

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
      if (meeting) {
        await updateMeeting(meeting.id, {
          title: title.trim(),
          date,
          start: toMinutes(start),
          end: toMinutes(start) + durationMin,
          type,
          location: location || locations[0]?.name || "—",
          owners: [ownerId],
          participants: participantIds.map((userId) => ({ userId, status: "pending" })),
        });
        toast.success("جلسه به‌روزرسانی شد");
      } else {
        await createMeeting({
          title: title.trim(),
          date,
          start: toMinutes(start),
          end: toMinutes(start) + durationMin,
          type,
          location: location || locations[0]?.name || "—",
          owners: [ownerId],
          participants: participantIds.map((userId) => ({ userId, status: "pending" })),
          bufferBefore: 0,
          bufferAfter: 0,
          note: "",
          required: [],
          checklist: [],
        });
        toast.success("جلسه ثبت شد");
      }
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
              <span className="num">{fmtJDate(date, { withWeekday: true })}</span>
            </button>
          </Field>
          <Field label="نوع">
            <AdminSelect value={type} onChange={(e) => setType(e.target.value)}>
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
          <Field label="مدت جلسه">
            <div className="flex gap-2">
              {[15, 30, 60, 120].map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setDurationMin(m)}
                  className={`flex-1 items-center justify-center rounded-xl border py-2 text-[11px] font-bold transition-colors ${
                    durationMin === m
                      ? "bg-cprimary text-white border-cprimary"
                      : "bg-ccard text-ctext border-cborder"
                  }`}
                >
                  {m >= 60 ? `${toFa(Math.floor(m / 60))} ساعت` : `${toFa(m)} دقیقه`}
                </button>
              ))}
            </div>
            <p className="text-[10px] text-cmuted">
              پایان به صورت خودکار {fmtTime(toMinutes(start) + durationMin)} قرار می‌گیرد
            </p>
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
        <Field label="شرکت‌کنندگان">
          <div className="flex items-center gap-2 mb-2">
            <button
              type="button"
              onClick={toggleSelectAll}
              className="flex items-center gap-1 rounded-xl border border-cborder bg-ccard px-2.5 py-1 text-[11px] font-bold transition-colors hover:bg-cprimary/5"
            >
              {isSelectAll ? "انتخاب هیچ‌کدام" : "انتخاب همه"}
            </button>
            <span className="num text-[10px] font-bold text-cmuted">
              {toFa(participantIds.length)} / {toFa(users.length)} نفر
            </span>
          </div>
          <div className="slim-scroll max-h-32 overflow-y-auto border border-cborder rounded-xl bg-ccard/50 p-1.5 space-y-1">
            {users.map((u) => {
              const checked = participantIds.includes(u.id);
              return (
                <label key={u.id} className="flex items-center gap-2 rounded-lg p-1.5 cursor-pointer transition-colors hover:bg-cprimary/5">
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleParticipant(u.id)}
                    className="rounded border-cborder text-cprimary focus:ring-cprimary bg-ccard"
                  />
                  <span className="text-[11px] font-semibold text-ctext truncate">{u.name}</span>
                </label>
              );
            })}
          </div>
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

