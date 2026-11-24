"use client";

// مستندات و پیگیری‌های تکلیف — نمای پنل مدیریت (دسکتاپ)
// همان API موبایل را مصرف می‌کند؛ کنترل دسترسی در سرور اعمال می‌شود.

import { useCallback, useEffect, useState } from "react";
import { Loader2, MessageSquarePlus, Plus } from "lucide-react";
import { toast } from "sonner";
import { errorMessage } from "@/lib/api";
import {
  addFollowUp,
  fetchFollowUps,
  type ServerFollowUp,
} from "@/lib/endpoints";
import { dateToKey, fmtJDate } from "@/lib/jalali";
import { toFa } from "@/lib/format";
import { AdminButton } from "../ui";

function faDate(ts: number): string {
  return fmtJDate(dateToKey(new Date(ts)));
}

export function AdminAssignmentExtras({ assignmentId }: { assignmentId: string }) {
  const [followUps, setFollowUps] = useState<ServerFollowUp[] | null>(null);
  const [busy, setBusy] = useState(false);

  // فرم پیگیری
  const [note, setNote] = useState("");

  const load = useCallback(async () => {
    try {
      setFollowUps(await fetchFollowUps(assignmentId));
    } catch (error) {
      toast.error(errorMessage(error));
      setFollowUps([]);
    }
  }, [assignmentId]);

  useEffect(() => {
    void load();
  }, [load]);

  const submitFollowUp = async () => {
    if (note.trim().length < 2) {
      toast.error("متن پیگیری را وارد کنید");
      return;
    }
    setBusy(true);
    try {
      await addFollowUp(assignmentId, { note: note.trim() });
      setNote("");
      await load();
      toast.success("پیگیری ثبت شد");
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mt-3">
      {/* پیگیری‌ها */}
      <section className="rounded-2xl border border-cborder bg-ccard2 p-4">
        <p className="flex items-center gap-2 text-[14px] font-extrabold">
          <MessageSquarePlus size={15} className="text-cprimary" />
          پیگیری‌ها و توضیحات
          {followUps && followUps.length > 0 && (
            <span className="num rounded-full bg-cprimary-soft px-2 py-0.5 text-[12px] font-bold text-cprimary">
              {toFa(followUps.length)}
            </span>
          )}
        </p>

        {followUps === null ? (
          <p className="mt-2 text-[13px] text-cmuted">در حال بارگذاری…</p>
        ) : followUps.length === 0 ? (
          <p className="mt-2 text-[13px] text-cmuted">هنوز پیگیری‌ای ثبت نشده است.</p>
        ) : (
          <ol className="mt-2 max-h-56 space-y-2 overflow-y-auto pr-1">
            {followUps.map((f) => (
              <li key={f.id} className="rounded-xl border border-cborder bg-ccard px-3 py-2">
                <p className="text-[13.5px] leading-6 text-csoft">{f.note}</p>
                <p className="mt-0.5 flex flex-wrap gap-x-2 text-[12px] text-cmuted">
                  <span className="num">{faDate(f.createdAt)}</span>
                  {f.createdByName && <span>· {f.createdByName}</span>}
                  {f.progress !== null && <span className="num">· پیشرفت ٪{toFa(f.progress)}</span>}
                </p>
              </li>
            ))}
          </ol>
        )}

        <div className="mt-3 space-y-2 rounded-xl border border-cborder bg-ccard px-3 py-3">
          <textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="متن پیگیری…"
            aria-label="متن پیگیری"
            className="min-h-20 w-full resize-none rounded-xl border border-cborder bg-ccard2 px-3 py-2 text-[13.5px] leading-6 outline-none focus:border-cprimary/60"
          />
          <AdminButton onClick={() => void submitFollowUp()} disabled={busy} className="w-full justify-center">
            {busy ? <Loader2 size={13} className="animate-spin" /> : <Plus size={13} />}
            ثبت پیگیری
          </AdminButton>
        </div>
      </section>
    </div>
  );
}
