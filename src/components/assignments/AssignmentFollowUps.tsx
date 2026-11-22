"use client";

// پیگیری‌های تکلیف — بخش «پیگیری‌ها» از AssignmentExtras (استخراج‌شده؛ همان زیرساخت
// برای هر چهار نوع سند استفاده می‌شود و هیچ سیستم موازی ساخته نشده است.
// کنترل دسترسی در سرور اعمال می‌شود؛ اینجا فقط فرم نوشتن بر اساس نقش پنهان می‌شود.)

import { useCallback, useEffect, useState } from "react";
import { Loader2, MessageSquarePlus, Plus } from "lucide-react";
import { toast } from "sonner";
import { errorMessage } from "@/lib/api";
import { addFollowUp, fetchFollowUps, type ServerFollowUp } from "@/lib/endpoints";
import { fmtJDate } from "@/lib/jalali";
import { toFa } from "@/lib/format";
import { JalaliDatePicker, Sheet } from "@/components/app/Pickers";
import { faDate } from "./extras-date";

// ---------------- پیگیری‌ها ----------------

export function FollowUpsSection({
  assignmentId,
  canWrite,
}: {
  assignmentId: string;
  canWrite: boolean;
}) {
  const [rows, setRows] = useState<ServerFollowUp[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState("");
  const [progress, setProgress] = useState<number | "">("");
  const [dueKey, setDueKey] = useState<string>("");
  const [pickDue, setPickDue] = useState(false);

  const load = useCallback(async () => {
    try {
      setRows(await fetchFollowUps(assignmentId));
    } catch (error) {
      toast.error(errorMessage(error));
      setRows([]);
    }
  }, [assignmentId]);

  useEffect(() => {
    void load();
  }, [load]);

  const submit = async () => {
    if (note.trim().length < 2) {
      toast.error("متن پیگیری را وارد کنید");
      return;
    }
    setBusy(true);
    try {
      await addFollowUp(assignmentId, {
        note: note.trim(),
        ...(progress === "" ? {} : { progress: Number(progress) }),
        ...(dueKey ? { dueDateKey: dueKey } : {}),
      });
      setNote("");
      setProgress("");
      setDueKey("");
      setOpen(false);
      await load();
      toast.success("پیگیری ثبت شد");
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="glass-card px-4 py-3.5">
      <div className="mb-2 flex items-center justify-between gap-2">
        <span className="flex items-center gap-2 text-[14.5px] font-bold">
          <MessageSquarePlus size={15} className="text-cprimary" aria-hidden />
          پیگیری‌ها و توضیحات
          {rows && rows.length > 0 && (
            <span className="num rounded-full bg-cprimary-soft px-2 py-0.5 text-[12px] font-bold text-cprimary">
              {toFa(rows.length)}
            </span>
          )}
        </span>
        {canWrite && (
          <button
            onClick={() => setOpen(true)}
            className="flex min-h-[32px] items-center gap-1 rounded-lg border border-cborder bg-ccard2 px-2.5 py-1 text-[12.5px] font-bold text-csoft transition-colors hover:border-cprimary/40 hover:text-cprimary"
          >
            <Plus size={13} aria-hidden />
            ثبت پیگیری
          </button>
        )}
      </div>

      {rows === null ? (
        <p className="py-1 text-[13px] text-cmuted">در حال بارگذاری…</p>
      ) : rows.length === 0 ? (
        <p className="py-1 text-[13px] text-cmuted">هنوز پیگیری‌ای ثبت نشده است.</p>
      ) : (
        <ol className="space-y-2">
          {rows.map((f) => (
            <li key={f.id} className="rounded-xl border border-cborder bg-ccard2 px-3 py-2.5">
              <p className="text-[14px] leading-6 text-ctext">{f.note}</p>
              <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[12px] text-cmuted">
                <span className="num">{faDate(f.createdAt)}</span>
                {f.createdByName && <span>· {f.createdByName}</span>}
                {f.progress !== null && <span className="num">· پیشرفت ٪{toFa(f.progress)}</span>}
                {f.dueDateKey && <span className="num">· پیگیری بعدی {fmtJDate(f.dueDateKey)}</span>}
              </p>
            </li>
          ))}
        </ol>
      )}

      <Sheet open={open} onClose={() => setOpen(false)} title="ثبت پیگیری">
        <div className="space-y-3">
          <div>
            <label htmlFor="fu-note" className="mb-1.5 block text-[13.5px] font-bold text-csoft">
              متن پیگیری
            </label>
            <textarea
              id="fu-note"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className="min-h-24 w-full resize-none rounded-xl border border-cborder bg-ccard2 px-3.5 py-3 text-[14.5px] leading-6 outline-none focus:border-cprimary/60"
            />
          </div>

          <div>
            <label htmlFor="fu-progress" className="mb-1.5 block text-[13.5px] font-bold text-csoft">
              درصد پیشرفت (اختیاری)
            </label>
            <select
              id="fu-progress"
              value={progress}
              onChange={(e) => setProgress(e.target.value === "" ? "" : Number(e.target.value))}
              className="w-full rounded-xl border border-cborder bg-ccard2 px-3.5 py-2.5 text-[14.5px] outline-none focus:border-cprimary/60"
            >
              <option value="">بدون تغییر</option>
              {[0, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100].map((p) => (
                <option key={p} value={p}>
                  ٪{p}
                </option>
              ))}
            </select>
          </div>

          <div>
            <span className="mb-1.5 block text-[13.5px] font-bold text-csoft">موعد پیگیری بعدی (اختیاری)</span>
            <button
              onClick={() => setPickDue(true)}
              className="flex w-full items-center justify-between rounded-xl border border-cborder bg-ccard2 px-3.5 py-2.5 text-[14.5px]"
            >
              <span className="text-cmuted">تاریخ</span>
              <span className="num font-bold">{dueKey ? fmtJDate(dueKey) : "انتخاب کنید"}</span>
            </button>
          </div>

          <button
            onClick={() => void submit()}
            disabled={busy}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-cprimary py-3 text-[15px] font-extrabold text-white transition-transform active:scale-[0.98] disabled:opacity-60"
          >
            {busy && <Loader2 size={15} className="animate-spin" aria-hidden />}
            ثبت
          </button>
        </div>
      </Sheet>

      <JalaliDatePicker
        open={pickDue}
        onClose={() => setPickDue(false)}
        value={dueKey}
        onChange={(k) => {
          setDueKey(k);
          setPickDue(false);
        }}
      />
    </section>
  );
}
