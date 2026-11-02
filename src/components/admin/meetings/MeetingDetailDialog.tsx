"use client";

// دیالوگ جزئیات جلسه — معادل وب «شناسنامه و اتاق وضعیت جلسه»ی اپ موبایل:
// نوع، زمان و مدت، مکان، مالکان تقویم، شرکت‌کنندگان به تفکیک وضعیت،
// حضور اجباری، یادداشت محرمانه، ماموریت، فیلدهای تدریس و لغو/احیا.

import { useMemo, useState } from "react";
import {
  CalendarDays,
  CheckCircle2,
  Clock,
  Clock3,
  Lock,
  MapPin,
  Pencil,
  RotateCcw,
  Timer,
  Trash2,
  Users,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { cancelMeeting, restoreMeeting } from "@/lib/admin-api";
import { errorMessage } from "@/lib/api";
import { MEETING_TYPE_LABEL, type Meeting, type ParticipantStatus } from "@/lib/types";
import type { ServerUser } from "@/lib/endpoints";
import { TYPE_STYLE } from "@/lib/constants";
import { dateToKey, fmtJFull } from "@/lib/jalali";
import { fmtDuration, fmtTime, toFa } from "@/lib/format";
import { Avatar } from "@/components/app/Avatar";
import { AdminButton, AdminDialog, Badge } from "../ui";

const STATUS_META: Record<ParticipantStatus, { label: string; color: string; icon: React.ElementType }> = {
  accepted: { label: "حاضر", color: "var(--success)", icon: CheckCircle2 },
  pending: { label: "منتظر پاسخ", color: "var(--warn)", icon: Clock3 },
  declined: { label: "عذرخواهی کرده", color: "var(--danger)", icon: XCircle },
};

export function MeetingDetailDialog({
  meeting,
  users,
  onClose,
  onEdit,
  onChanged,
}: {
  meeting: Meeting;
  users: ServerUser[];
  onClose: () => void;
  onEdit: (m: Meeting) => void;
  onChanged: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [confirmCancel, setConfirmCancel] = useState(false);

  const byId = useMemo(() => {
    const map: Record<string, ServerUser> = {};
    for (const u of users) map[u.id] = u;
    return map;
  }, [users]);

  const groups = useMemo(() => {
    const g: Record<ParticipantStatus, { personId: string; status: ParticipantStatus }[]> = {
      accepted: [],
      pending: [],
      declined: [],
    };
    for (const p of meeting.participants) g[p.status].push(p);
    return g;
  }, [meeting.participants]);

  const cancelled = meeting.status === "cancelled";
  const style = TYPE_STYLE[meeting.type];
  const isToday = meeting.dateKey === dateToKey(new Date());

  const doCancel = async () => {
    setBusy(true);
    try {
      await cancelMeeting(meeting.id, "به دستور رئیس لغو شد");
      toast.success("جلسه لغو شد");
      onChanged();
      onClose();
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setBusy(false);
    }
  };

  const doRestore = async () => {
    setBusy(true);
    try {
      await restoreMeeting(meeting.id);
      toast.success("جلسه احیا شد");
      onChanged();
      onClose();
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setBusy(false);
    }
  };

  return (
    <AdminDialog open wide onClose={onClose} title="جزئیات جلسه" subtitle={`${MEETING_TYPE_LABEL[meeting.type]} — ${meeting.title}`}>
      <section className="rounded-2xl border border-cborder bg-ccard2 p-4">
        <div className="flex items-start gap-3">
          <span
            className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl text-white"
            style={{ background: style.bg }}
          >
            <CalendarDays size={22} />
          </span>
          <div className="min-w-0 flex-1">
            <h2 className="text-[17px] font-extrabold leading-6">{meeting.title}</h2>
            <p className="num mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13.5px] font-bold text-cmuted">
              <span className="flex items-center gap-1">
                <CalendarDays size={13} /> {fmtJFull(meeting.dateKey)}
              </span>
              <span className="flex items-center gap-1">
                <Clock size={13} /> {fmtTime(meeting.start)} تا {fmtTime(meeting.end)}
              </span>
              <span className="flex items-center gap-1">
                <Timer size={13} /> {fmtDuration(meeting.end - meeting.start)}
              </span>
            </p>
          </div>
          <div className="flex shrink-0 flex-col items-end gap-1.5">
            {cancelled ? <Badge tone="danger">لغوشده</Badge> : <Badge tone="success">فعال</Badge>}
            {isToday && !cancelled && <Badge tone="primary">امروز</Badge>}
          </div>
        </div>

        <div className="mt-3 grid gap-2 text-[13.5px] font-semibold text-csoft sm:grid-cols-2">
          <p className="flex items-center gap-1.5">
            <MapPin size={13} className="shrink-0 text-cmuted" />
            {meeting.location || "—"}
          </p>
          <p className="flex items-center gap-1.5">
            <Users size={13} className="shrink-0 text-cmuted" />
            مالک تقویم: {meeting.owners.map((id) => byId[id]?.name ?? id).join("، ") || "—"}
          </p>
          {meeting.missionId && (
            <p className="flex items-center gap-1.5 sm:col-span-2">
              <MapPin size={13} className="shrink-0 text-cmuted" />
              پیوند ماموریت: {meeting.missionId}
            </p>
          )}
        </div>

        {cancelled && meeting.cancelReason && (
          <p className="mt-2.5 rounded-xl border border-cdanger/40 bg-cdanger/10 px-3 py-2.5 text-[13px] font-semibold leading-5 text-cdanger">
            دلیل لغو: {meeting.cancelReason}
          </p>
        )}
      </section>

      {meeting.type.endsWith("_teaching") && (
        <section className="mt-3 rounded-2xl border border-cborder bg-ccard2 p-4">
          <h3 className="mb-2 text-[14.5px] font-extrabold">اطلاعات تدریس</h3>
          <div className="grid grid-cols-2 gap-2 text-[13.5px] font-semibold text-csoft sm:grid-cols-4">
            <p>ترم: <span className="num">{meeting.term || "—"}</span></p>
            <p>درس: {meeting.courseName || "—"}</p>
            <p>کلاس: {meeting.className || "—"}</p>
            <p>شماره جلسه: <span className="num">{meeting.sessionNumber ? toFa(meeting.sessionNumber) : "—"}</span></p>
          </div>
        </section>
      )}

      <section className="mt-3">
        <h3 className="mb-2 flex items-center gap-2 text-[14.5px] font-extrabold">
          <Users size={15} className="text-cmuted" />
          شرکت‌کنندگان
          <span className="num mr-auto text-[12.5px] font-bold text-cmuted">{toFa(meeting.participants.length)} نفر</span>
        </h3>
        {meeting.participants.length === 0 ? (
          <p className="rounded-xl border border-dashed border-cborder px-4 py-3 text-center text-[13px] font-bold text-cmuted">
            شرکت‌کننده‌ای ثبت نشده است
          </p>
        ) : (
          <div className="space-y-3">
            {(Object.keys(STATUS_META) as ParticipantStatus[]).map((st) => {
              const list = groups[st];
              if (list.length === 0) return null;
              const meta = STATUS_META[st];
              const Icon = meta.icon;
              return (
                <div key={st}>
                  <p className="mb-1.5 flex items-center gap-1.5 text-[13px] font-extrabold" style={{ color: meta.color }}>
                    <Icon size={13} />
                    {meta.label} ({toFa(list.length)})
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {list.map((p) => {
                      const u = byId[p.personId];
                      const isRequired = meeting.requiredParticipants?.includes(p.personId);
                      return (
                        <span
                          key={p.personId}
                          className="flex items-center gap-2 rounded-full border border-cborder bg-ccard px-2.5 py-1.5 text-[13px] font-bold"
                        >
                          <Avatar name={u?.name ?? p.personId} color={u?.color ?? "#5b7291"} src={u?.photo ?? undefined} size={20} />
                          {u?.name ?? p.personId}
                          {isRequired && <Badge tone="warn">اجباری</Badge>}
                        </span>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <section className="mt-3 rounded-2xl border border-cwarn/40 bg-cwarn/10 p-4">
        <h3 className="flex items-center gap-2 text-[14px] font-extrabold text-cwarn">
          <Lock size={15} />
          یادداشت اختصاصی و محرمانهٔ مسئول دفتر
        </h3>
        <p className="mt-2 text-[13.5px] leading-6 text-csoft">{meeting.note || "—"}</p>
      </section>

      <div className="mt-4 flex flex-wrap justify-end gap-2">
        {cancelled ? (
          <AdminButton onClick={() => void doRestore()} busy={busy}>
            <RotateCcw size={14} />
            احیای جلسه
          </AdminButton>
        ) : (
          <>
            <AdminButton onClick={() => onEdit(meeting)}>
              <Pencil size={14} />
              ویرایش
            </AdminButton>
            <AdminButton tone="danger" onClick={() => setConfirmCancel(true)}>
              <Trash2 size={14} />
              لغو جلسه
            </AdminButton>
          </>
        )}
      </div>

      {confirmCancel && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-6">
          <div className="fixed inset-0 bg-black/65" onClick={() => setConfirmCancel(false)} />
          <div className="relative w-full max-w-sm rounded-2xl border border-cborder bg-ccard p-5 text-center">
            <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-cdanger/15 text-cdanger">
              <Trash2 size={22} />
            </span>
            <h3 className="mt-3 text-[16px] font-extrabold">لغو این جلسه؟</h3>
            <p className="mt-1.5 text-[13.5px] leading-5 text-cmuted">
              «{meeting.title}» لغو و اطلاع‌رسانی به شرکت‌کنندگان انجام می‌شود. سابقهٔ جلسه حفظ می‌شود.
            </p>
            <div className="mt-4 flex gap-2">
              <AdminButton onClick={() => setConfirmCancel(false)} className="flex-1">
                انصراف
              </AdminButton>
              <AdminButton tone="danger" busy={busy} className="flex-1" onClick={() => void doCancel()}>
                لغو جلسه
              </AdminButton>
            </div>
          </div>
        </div>
      )}
    </AdminDialog>
  );
}
