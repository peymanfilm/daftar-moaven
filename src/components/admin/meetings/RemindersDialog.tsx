"use client";

// دیالوگ تنظیم یادآوری پیامکی — گزینه‌های «۲۴ ساعت قبل»، «شب قبل در ساعت مشخص»
// و «زمان دلخواه پیش از جلسه»؛ زمان دقیق ارسال پیش از تأیید نمایش داده می‌شود.
//
// ارسال با زمان‌بند سمت سرور انجام می‌شود و به باز بودن مرورگر/گوشی وابسته نیست.
// با تغییر زمان جلسه، یادآوری‌های ارسال‌نشده به‌طور خودکار بازمحاسبه می‌شوند و
// با لغو/حذف جلسه متوقف می‌شوند.

import { useEffect, useMemo, useState } from "react";
import { AlarmClock, Check, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { fetchMeetingReminders, setMeetingReminders } from "@/lib/admin-api";
import { errorMessage } from "@/lib/api";
import type { Meeting, ReminderInput, SmsReminder } from "@/lib/types";
import { REMINDER_KIND_LABEL, computeReminderSendAtMs, toFa } from "@/lib/sms-templates";
import { dateToKey, fmtJDateLong } from "@/lib/jalali";
import { fmtTime } from "@/lib/format";
import { AdminButton, AdminDialog, AdminInput, Field, inputClass } from "../ui";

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

export function RemindersDialog({
  meeting,
  onClose,
  onChanged,
}: {
  meeting: Meeting;
  onClose: () => void;
  onChanged: () => void;
}) {
  const [items, setItems] = useState<ReminderInput[]>([]);
  const [existing, setExisting] = useState<SmsReminder[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    void (async () => {
      try {
        const reminders = await fetchMeetingReminders(meeting.id);
        setExisting(reminders);
        // تنظیمات فعلی در صف → ویرایش
        const current: ReminderInput[] = reminders
          .filter((r) => r.status === "pending")
          .map((r) =>
            r.kind === "hours_24"
              ? { kind: "hours_24" as const }
              : r.kind === "night_before"
                ? { kind: "night_before" as const, nightHour: r.nightHour ?? 18 * 60 }
                : { kind: "custom_minutes" as const, leadMinutes: r.leadMinutes ?? 60 },
          );
        setItems(current);
      } catch (error) {
        toast.error(errorMessage(error));
      } finally {
        setLoading(false);
      }
    })();
  }, [meeting.id]);

  const addItem = (item: ReminderInput) => {
    setItems((prev) => {
      // از افزودن نوع تکراری جلوگیری می‌شود (جایگزینی به‌جای دوگانگی)
      const filtered = prev.filter((p) => p.kind !== item.kind);
      return [...filtered, item];
    });
  };

  /** زمان ارسال پیش‌بینی‌شده — همان فرمول سرور */
  const previewTime = useMemo(
    () => items.map((it) => computeReminderSendAtMs(it, meeting.dateKey, meeting.start)),
    [items, meeting.dateKey, meeting.start],
  );

  const fmtSendAt = (ms: number) => {
    const d = new Date(ms);
    return `${fmtJDateLong(dateToKey(d))} ساعت ${fmtTime(d.getHours() * 60 + d.getMinutes())}`;
  };

  const save = async () => {
    setBusy(true);
    try {
      const saved = await setMeetingReminders(meeting.id, items);
      setExisting(saved);
      toast.success("یادآوری پیامکی تنظیم شد", {
        description: "ارسال توسط سرور انجام می‌شود و نیازی به باز بودن برنامه نیست",
      });
      onChanged();
      onClose();
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setBusy(false);
    }
  };

  return (
    <AdminDialog open onClose={onClose} title="یادآوری پیامکی" subtitle={meeting.title}>
      {loading ? (
        <p className="py-6 text-center text-[13.5px] font-bold text-cmuted">در حال بارگذاری...</p>
      ) : (
        <div className="space-y-3">
          {/* گزینه‌های پیشنهادی */}
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => addItem({ kind: "hours_24" })}
              className="flex min-h-[40px] items-center gap-1.5 rounded-xl border border-cborder bg-ccard2 px-3 text-[13px] font-bold text-csoft transition-colors hover:border-cprimary/50 hover:text-cprimary"
            >
              <Plus size={13} aria-hidden />
              {REMINDER_KIND_LABEL.hours_24}
            </button>
            <button
              type="button"
              onClick={() => addItem({ kind: "night_before", nightHour: 18 * 60 })}
              className="flex min-h-[40px] items-center gap-1.5 rounded-xl border border-cborder bg-ccard2 px-3 text-[13px] font-bold text-csoft transition-colors hover:border-cprimary/50 hover:text-cprimary"
            >
              <Plus size={13} aria-hidden />
              شب قبل (۱۸:۰۰)
            </button>
            <button
              type="button"
              onClick={() => addItem({ kind: "custom_minutes", leadMinutes: 60 })}
              className="flex min-h-[40px] items-center gap-1.5 rounded-xl border border-cborder bg-ccard2 px-3 text-[13px] font-bold text-csoft transition-colors hover:border-cprimary/50 hover:text-cprimary"
            >
              <Plus size={13} aria-hidden />
              دلخواه
            </button>
          </div>

          {/* تنظیمات فعلی */}
          {items.length === 0 ? (
            <p className="rounded-xl border border-dashed border-cborder px-4 py-3 text-center text-[13px] font-bold text-cmuted">
              یادآوری‌ای تنظیم نشده است — از گزینه‌های بالا اضافه کنید
            </p>
          ) : (
            <div className="space-y-2">
              {items.map((it, i) => (
                <div key={it.kind} className="rounded-xl border border-cborder bg-ccard2/60 p-3">
                  <div className="flex items-center justify-between gap-2">
                    <p className="flex items-center gap-1.5 text-[13.5px] font-extrabold">
                      <AlarmClock size={14} className="text-cprimary" aria-hidden />
                      {REMINDER_KIND_LABEL[it.kind]}
                    </p>
                    <AdminButton
                      onClick={() => setItems((prev) => prev.filter((p) => p.kind !== it.kind))}
                      title="حذف این یادآوری"
                    >
                      <Trash2 size={12} />
                    </AdminButton>
                  </div>

                  {it.kind === "night_before" && (
                    <div className="mt-2">
                      <Field label="ساعت ارسال شب قبل">
                        <AdminInput
                          dir="ltr"
                          className="num text-left"
                          type="time"
                          value={`${String(Math.floor(it.nightHour / 60)).padStart(2, "0")}:${String(it.nightHour % 60).padStart(2, "0")}`}
                          onChange={(e) => {
                            const [h, m] = e.target.value.split(":").map(Number);
                            if (!Number.isNaN(h)) {
                              const nh = h * 60 + (m || 0);
                              setItems((prev) => prev.map((p, pi) => (pi === i ? { ...p, nightHour: nh } : p)));
                            }
                          }}
                        />
                      </Field>
                    </div>
                  )}

                  {it.kind === "custom_minutes" && (
                    <div className="mt-2">
                      <Field label="چند دقیقه قبل از جلسه؟">
                        <AdminInput
                          dir="ltr"
                          className="num text-left"
                          type="number"
                          min={5}
                          max={10080}
                          value={it.leadMinutes}
                          onChange={(e) => {
                            const v = Math.min(10080, Math.max(5, Number(e.target.value) || 60));
                            setItems((prev) => prev.map((p, pi) => (pi === i ? { ...p, leadMinutes: v } : p)));
                          }}
                        />
                      </Field>
                    </div>
                  )}

                  <p className="mt-2 rounded-lg border border-cborder bg-ccard px-3 py-2 text-[12.5px] font-semibold text-csoft">
                    زمان ارسال: <span className="num font-extrabold text-ctext">{fmtSendAt(previewTime[i])}</span>
                  </p>
                </div>
              ))}
            </div>
          )}

          {/* یادآوری‌های قبلی و وضعیتشان */}
          {existing.filter((r) => r.status !== "pending").length > 0 && (
            <div className="rounded-xl border border-cborder bg-ccard2/60 p-3">
              <p className="mb-2 text-[12.5px] font-extrabold text-cmuted">وضعیت یادآوری‌های قبلی:</p>
              <div className="space-y-1.5">
                {existing
                  .filter((r) => r.status !== "pending")
                  .map((r) => (
                    <div key={r.id} className="flex items-center justify-between gap-2 text-[12.5px] font-bold">
                      <span>
                        {REMINDER_KIND_LABEL[r.kind]}
                        {r.leadMinutes ? ` (${toFa(r.leadMinutes)} دقیقه قبل)` : ""}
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

          <p className="rounded-lg border border-cborder bg-ccard2 px-3 py-2 text-[12px] font-semibold leading-5 text-cmuted">
            ارسال توسط زمان‌بند سرور انجام می‌شود و به باز بودن مرورگر یا گوشی وابسته نیست. با تغییر زمان جلسه، یادآوری‌های ارسال‌نشده خودکار به‌روز می‌شوند و با لغو/حذف جلسه متوقف می‌شوند.
          </p>

          <div className="flex justify-end gap-2">
            <AdminButton onClick={onClose}>انصراف</AdminButton>
            <AdminButton tone="primary" busy={busy} onClick={() => void save()} disabled={items.length === 0}>
              <Check size={14} />
              ذخیرهٔ یادآوری‌ها
            </AdminButton>
          </div>
        </div>
      )}
    </AdminDialog>
  );
}
