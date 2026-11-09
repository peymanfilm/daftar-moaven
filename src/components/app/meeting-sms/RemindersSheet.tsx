"use client";

// برگهٔ تنظیم یادآوری پیامکی (موبایل) — ۲۴ ساعت قبل / شب قبل / دلخواه
// زمان دقیق ارسال پیش از تأیید نمایش داده می‌شود؛ ارسال با زمان‌بند سرور است.

import { useEffect, useMemo, useState } from "react";
import { AlarmClock, Check, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Sheet } from "../Pickers";
import { fetchMeetingReminders, setMeetingReminders } from "@/lib/endpoints";
import { errorMessage } from "@/lib/api";
import type { Meeting, ReminderInput, SmsReminder } from "@/lib/types";
import { REMINDER_KIND_LABEL, computeReminderSendAtMs, toFa } from "@/lib/sms-templates";
import { dateToKey, fmtJDateLong } from "@/lib/jalali";
import { fmtTime } from "@/lib/format";

const REMINDER_STATUS_CLS: Record<string, string> = {
  pending: "bg-cwarn/10 text-cwarn",
  dispatched: "bg-cprimary-soft text-cprimary",
  sent: "bg-csuccess/10 text-csuccess",
  failed: "bg-cdanger/10 text-cdanger",
  cancelled: "bg-ccard2 text-cmuted",
};
const REMINDER_STATUS_LABEL: Record<string, string> = {
  pending: "در انتظار ارسال",
  dispatched: "در صف دستگاه",
  sent: "ارسال شد",
  failed: "ناموفق",
  cancelled: "لغوشده",
};

function fmtSendAt(ms: number): string {
  const d = new Date(ms);
  return `${fmtJDateLong(dateToKey(d))} ساعت ${fmtTime(d.getHours() * 60 + d.getMinutes())}`;
}

export function RemindersSheet({
  open,
  meeting,
  onClose,
}: {
  open: boolean;
  meeting: Meeting;
  onClose: () => void;
}) {
  const [items, setItems] = useState<ReminderInput[]>([]);
  const [existing, setExisting] = useState<SmsReminder[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    void (async () => {
      setLoading(true);
      try {
        const reminders = await fetchMeetingReminders(meeting.id);
        setExisting(reminders);
        setItems(
          reminders
            .filter((r) => r.status === "pending")
            .map((r) =>
              r.kind === "hours_24"
                ? ({ kind: "hours_24" } as ReminderInput)
                : r.kind === "night_before"
                  ? ({ kind: "night_before", nightHour: r.nightHour ?? 18 * 60 } as ReminderInput)
                  : ({ kind: "custom_minutes", leadMinutes: r.leadMinutes ?? 60 } as ReminderInput),
            ),
        );
      } catch (error) {
        toast.error(errorMessage(error));
      } finally {
        setLoading(false);
      }
    })();
  }, [open, meeting.id]);

  const previewTime = useMemo(
    () => items.map((it) => computeReminderSendAtMs(it, meeting.dateKey, meeting.start)),
    [items, meeting.dateKey, meeting.start],
  );

  const save = async () => {
    setBusy(true);
    try {
      const saved = await setMeetingReminders(meeting.id, items);
      setExisting(saved);
      toast.success("یادآوری پیامکی تنظیم شد", {
        description: "ارسال توسط سرور انجام می‌شود و نیازی به باز بودن برنامه نیست",
      });
      onClose();
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet open={open} onClose={onClose} title="یادآوری پیامکی">
      {loading ? (
        <p className="py-6 text-center text-[13.5px] font-bold text-cmuted">در حال بارگذاری...</p>
      ) : (
        <div className="space-y-2.5">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setItems((prev) => (prev.some((p) => p.kind === "hours_24") ? prev : [...prev, { kind: "hours_24" }]))}
              className="flex min-h-[40px] items-center gap-1.5 rounded-full border border-cborder bg-ccard2 px-3.5 text-[13px] font-bold text-csoft active:scale-95"
            >
              <Plus size={13} aria-hidden />
              {REMINDER_KIND_LABEL.hours_24}
            </button>
            <button
              type="button"
              onClick={() =>
                setItems((prev) =>
                  prev.some((p) => p.kind === "night_before")
                    ? prev
                    : [...prev, { kind: "night_before", nightHour: 18 * 60 }],
                )
              }
              className="flex min-h-[40px] items-center gap-1.5 rounded-full border border-cborder bg-ccard2 px-3.5 text-[13px] font-bold text-csoft active:scale-95"
            >
              <Plus size={13} aria-hidden />
              شب قبل (۱۸:۰۰)
            </button>
            <button
              type="button"
              onClick={() =>
                setItems((prev) =>
                  prev.some((p) => p.kind === "custom_minutes")
                    ? prev
                    : [...prev, { kind: "custom_minutes", leadMinutes: 60 }],
                )
              }
              className="flex min-h-[40px] items-center gap-1.5 rounded-full border border-cborder bg-ccard2 px-3.5 text-[13px] font-bold text-csoft active:scale-95"
            >
              <Plus size={13} aria-hidden />
              دلخواه
            </button>
          </div>

          {items.length === 0 ? (
            <p className="rounded-xl border border-dashed border-cborder px-3 py-5 text-center text-[13px] font-bold text-cmuted">
              یادآوری‌ای تنظیم نشده است
            </p>
          ) : (
            items.map((it, i) => (
              <div key={it.kind} className="rounded-xl border border-cborder bg-ccard2 p-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="flex items-center gap-1.5 text-[13.5px] font-extrabold">
                    <AlarmClock size={14} className="text-cprimary" aria-hidden />
                    {REMINDER_KIND_LABEL[it.kind]}
                  </p>
                  <button
                    type="button"
                    onClick={() => setItems((prev) => prev.filter((p) => p.kind !== it.kind))}
                    aria-label="حذف یادآوری"
                    className="flex h-[36px] w-[36px] items-center justify-center rounded-lg text-cmuted hover:bg-cdanger/10 hover:text-cdanger"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
                {it.kind === "night_before" && (
                  <input
                    dir="ltr"
                    type="time"
                    value={`${String(Math.floor(it.nightHour / 60)).padStart(2, "0")}:${String(it.nightHour % 60).padStart(2, "0")}`}
                    onChange={(e) => {
                      const [h, m] = e.target.value.split(":").map(Number);
                      if (!Number.isNaN(h)) {
                        const nh = h * 60 + (m || 0);
                        setItems((prev) => prev.map((p, pi) => (pi === i ? { ...p, nightHour: nh } : p)));
                      }
                    }}
                    className="num mt-2 w-32 rounded-lg border border-cborder bg-ccard px-2.5 py-2 text-left text-[14px] font-bold outline-none"
                  />
                )}
                {it.kind === "custom_minutes" && (
                  <div className="mt-2 flex items-center gap-2">
                    <input
                      dir="ltr"
                      type="number"
                      min={5}
                      max={10080}
                      value={it.leadMinutes}
                      onChange={(e) => {
                        const v = Math.min(10080, Math.max(5, Number(e.target.value) || 60));
                        setItems((prev) => prev.map((p, pi) => (pi === i ? { ...p, leadMinutes: v } : p)));
                      }}
                      className="num w-24 rounded-lg border border-cborder bg-ccard px-2.5 py-2 text-center text-[14px] font-bold outline-none"
                    />
                    <span className="text-[13px] font-bold text-csoft">دقیقه قبل از جلسه</span>
                  </div>
                )}
                <p className="num mt-2 rounded-lg bg-ccard px-3 py-2 text-[12.5px] font-semibold text-csoft">
                  زمان ارسال: {fmtSendAt(previewTime[i])}
                </p>
              </div>
            ))
          )}

          {existing.filter((r) => r.status !== "pending").length > 0 && (
            <div className="rounded-xl border border-cborder bg-ccard2 p-3">
              <p className="mb-1.5 text-[12px] font-extrabold text-cmuted">وضعیت یادآوری‌های قبلی:</p>
              <div className="space-y-1">
                {existing
                  .filter((r) => r.status !== "pending")
                  .map((r) => (
                    <div key={r.id} className="flex items-center justify-between gap-2 text-[12.5px] font-bold">
                      <span>
                        {REMINDER_KIND_LABEL[r.kind]}
                        {r.error ? ` — ${r.error}` : ""}
                      </span>
                      <span className={"rounded-full px-2 py-0.5 text-[11px] font-extrabold " + (REMINDER_STATUS_CLS[r.status] ?? "")}>
                        {REMINDER_STATUS_LABEL[r.status] ?? r.status}
                      </span>
                    </div>
                  ))}
              </div>
            </div>
          )}

          <p className="rounded-lg bg-ccard2 px-3 py-2 text-[11.5px] font-semibold leading-5 text-cmuted">
            ارسال توسط سرور انجام می‌شود؛ با تغییر زمان جلسه یادآوری‌های ارسال‌نشده به‌روز و با لغو/حذف جلسه متوقف می‌شوند.
          </p>

          <button
            type="button"
            disabled={busy || items.length === 0}
            onClick={() => void save()}
            className={
              "flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl text-[15px] font-extrabold text-white transition-transform active:scale-[0.98] " +
              (items.length ? "bg-cprimary" : "bg-cmuted/40")
            }
          >
            <Check size={15} aria-hidden />
            ذخیرهٔ یادآوری‌ها
          </button>
        </div>
      )}
    </Sheet>
  );
}
