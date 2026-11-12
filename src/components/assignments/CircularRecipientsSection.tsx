"use client";

// مخاطبان ابلاغیه — رؤیت و اقدام، جدا برای هر نفر
//
// قواعدی که این بخش رعایت می‌کند:
//   • «رؤیت» و «اقدام» دو وضعیت مستقل هستند.
//   • رؤیت/اقدام یک مخاطب هیچ‌اثری روی بقیه ندارد.
//   • برای مخاطب خارجی (isInternal=false) هیچ وضعیتی ثبت نمی‌شود.
//   • ثبت برای خودِ مخاطب یا دبیرخانه (رئیس/مسئول دفتر) مجاز است — سرور هم همین را اعمال می‌کند.

import { useState } from "react";
import { Check, Eye, Loader2, UserX } from "lucide-react";
import { toast } from "sonner";
import { useApp } from "@/lib/store";
import { useMe, usePeople } from "@/hooks/use-people";
import { errorMessage } from "@/lib/api";
import { setRecipientAction } from "@/lib/endpoints";
import { CIRCULAR_ACK_LABEL, type Assignment } from "@/lib/types";
import { toFa } from "@/lib/format";

const ACTION_LABEL: Record<"pending" | "done", string> = {
  pending: "در انتظار اقدام",
  done: "اقدام انجام شد",
};

export function CircularRecipientsSection({ a }: { a: Assignment }) {
  const me = useMe();
  const people = usePeople();
  const acknowledge = useApp((s) => s.acknowledgeCircular);
  const unacknowledge = useApp((s) => s.unacknowledgeCircular);
  const [busy, setBusy] = useState<string | null>(null);

  if (!a.circular) return null;
  const recipients = a.circular.recipients ?? [];
  if (recipients.length === 0) {
    return (
      <section className="glass-card px-4 py-3.5">
        <h3 className="text-[14.5px] font-bold">مخاطبان ابلاغیه</h3>
        <p className="mt-1.5 text-[13px] text-cmuted">برای این ابلاغیه مخاطبی ثبت نشده است.</p>
      </section>
    );
  }

  // اقدام برای ردیف «دیگران» = مدیریت دفتر (allowed_actions سرور)؛ اقدام روی ردیف خود مستقل از آن
  const isOffice = a.actions?.canUpdate ?? false;
  const nameOf = (personId: string, stored?: string) =>
    stored || people.find((p) => p.id === personId)?.name || personId;

  const toggleAck = async (personId: string, acknowledged: boolean) => {
    setBusy(`ack:${personId}`);
    try {
      if (acknowledged) await unacknowledge(a.id, personId);
      else await acknowledge(a.id, personId);
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setBusy(null);
    }
  };

  const toggleAction = async (personId: string, done: boolean) => {
    setBusy(`act:${personId}`);
    try {
      await setRecipientAction(a.id, { personId, actionStatus: done ? "pending" : "done" });
      await useApp.getState().refresh({ silent: true });
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setBusy(null);
    }
  };

  return (
    <section className="glass-card px-4 py-3.5">
      <div className="mb-2 flex items-center justify-between gap-2">
        <h3 className="text-[14.5px] font-bold">مخاطبان ابلاغیه</h3>
        <span className="num rounded-full bg-cprimary-soft px-2 py-0.5 text-[12px] font-bold text-cprimary">
          {toFa(recipients.length)}
        </span>
      </div>

      <ul className="space-y-2">
        {recipients.map((r) => {
          const internal = r.isInternal !== false;
          const acknowledged = r.ackStatus === "acknowledged" || r.ackStatus === "declined";
          const isSelf = me?.id === r.personId;
          const canAct = internal && (isSelf || isOffice);
          const done = r.actionStatus === "done";
          return (
            <li key={r.personId} className="rounded-xl border border-cborder bg-ccard2 px-3 py-2.5">
              <div className="flex items-center gap-2">
                <span className="min-w-0 flex-1 truncate text-[14px] font-bold text-ctext">
                  {nameOf(r.personId, r.name)}
                  {isSelf && <span className="text-[12px] font-medium text-cmuted"> (شما)</span>}
                </span>
                {!internal && (
                  <span className="flex items-center gap-1 rounded-full bg-cmuted/15 px-2 py-0.5 text-[11.5px] font-bold text-cmuted">
                    <UserX size={11} />
                    خارج از سامانه
                  </span>
                )}
              </div>

              <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                {/* رؤیت */}
                <span
                  className={
                    "rounded-full px-2 py-0.5 text-[11.5px] font-bold " +
                    (r.ackStatus === "acknowledged"
                      ? "bg-csuccess/15 text-csuccess"
                      : r.ackStatus === "declined"
                        ? "bg-cdanger/10 text-cdanger"
                        : "bg-cmuted/15 text-cmuted")
                  }
                >
                  {CIRCULAR_ACK_LABEL[r.ackStatus]}
                </span>

                {/* اقدام */}
                <span
                  className={
                    "rounded-full px-2 py-0.5 text-[11.5px] font-bold " +
                    (done ? "bg-csuccess/15 text-csuccess" : "bg-cmuted/15 text-cmuted")
                  }
                >
                  {ACTION_LABEL[done ? "done" : "pending"]}
                </span>
              </div>

              {canAct && (
                <div className="mt-2 flex flex-wrap gap-2">
                  <button
                    onClick={() => void toggleAck(r.personId, acknowledged)}
                    disabled={busy !== null}
                    className="flex min-h-[32px] items-center gap-1 rounded-lg border border-cborder bg-ccard px-2.5 py-1 text-[12.5px] font-bold text-csoft transition-colors hover:border-cprimary/40 hover:text-cprimary disabled:opacity-50"
                  >
                    {busy === `ack:${r.personId}` ? <Loader2 size={12} className="animate-spin" /> : <Eye size={12} />}
                    {acknowledged ? "لغو رؤیت" : "رؤیت کردم"}
                  </button>
                  <button
                    onClick={() => void toggleAction(r.personId, done)}
                    disabled={busy !== null}
                    className="flex min-h-[32px] items-center gap-1 rounded-lg border border-cborder bg-ccard px-2.5 py-1 text-[12.5px] font-bold text-csoft transition-colors hover:border-cprimary/40 hover:text-cprimary disabled:opacity-50"
                  >
                    {busy === `act:${r.personId}` ? <Loader2 size={12} className="animate-spin" /> : <Check size={12} />}
                    {done ? "بازگشت به در انتظار" : "اقدام انجام شد"}
                  </button>
                </div>
              )}
            </li>
          );
        })}
      </ul>

      {!isOffice && !recipients.some((r) => r.personId === me?.id) && (
        <p className="mt-2 text-[12px] text-cmuted">
          شما مخاطب این ابلاغیه نیستید؛ امکان ثبت رؤیت یا اقدام برای شما وجود ندارد.
        </p>
      )}
    </section>
  );
}
