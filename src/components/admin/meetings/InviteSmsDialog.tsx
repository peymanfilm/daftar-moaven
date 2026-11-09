"use client";

// دیالوگ ارسال دعوت‌نامهٔ پیامکی — انتخاب گیرندگان، پیش‌نمایش متن، نتیجهٔ هر گیرنده
//
// وضعیت‌ها تفکیک‌شده‌اند: ثبت درخواست (queued) → پذیرش سرویس (submitted) →
// ارسال (sent) → تحویل (delivered) — و خطاها به‌صورت قابل‌فهم نمایش داده می‌شوند.

import { useEffect, useMemo, useState } from "react";
import { Check, MessageSquareText, RefreshCw, Send } from "lucide-react";
import { toast } from "sonner";
import {
  fetchSmsRecipients,
  sendMeetingInvites,
  type SmsRecipientItem,
} from "@/lib/admin-api";
import { errorMessage } from "@/lib/api";
import type { Meeting } from "@/lib/types";
import { buildInviteMessage, SMS_STATUS_LABEL, smsPartsCount, toFa } from "@/lib/sms-templates";
import { AdminButton, AdminDialog, AdminTextarea } from "../ui";

type SendState =
  | { phase: "idle" }
  | { phase: "sending" }
  | {
      phase: "done";
      results: { name: string; phone: string; status: string; error?: string }[];
      sentCount: number;
      failedCount: number;
      duplicates: number;
      noPhone: { name: string }[];
    };

export function InviteSmsDialog({
  meeting,
  onClose,
  onSent,
}: {
  meeting: Meeting;
  onClose: () => void;
  onSent: () => void;
}) {
  const [recipients, setRecipients] = useState<SmsRecipientItem[] | null>(null);
  const [smsConfigured, setSmsConfigured] = useState(true);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [message, setMessage] = useState(() => buildInviteMessage(meeting));
  const [state, setState] = useState<SendState>({ phase: "idle" });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    void (async () => {
      try {
        const res = await fetchSmsRecipients(meeting.id);
        setRecipients(res.recipients);
        setSmsConfigured(res.smsConfigured);
        // پیش‌فرض: همهٔ دارای شمارهٔ معتبر انتخاب شده‌اند
        setSelected(new Set(res.recipients.filter((r) => r.valid).map((r) => r.key)));
      } catch (error) {
        toast.error(errorMessage(error));
      } finally {
        setLoading(false);
      }
    })();
  }, [meeting.id]);

  const validSelected = useMemo(
    () => (recipients ?? []).filter((r) => r.valid && selected.has(r.key)),
    [recipients, selected],
  );

  const toggle = (key: string) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });

  const send = async (resend: boolean) => {
    if (validSelected.length === 0) {
      toast.error("گیرنده‌ای با شمارهٔ معتبر انتخاب نشده است");
      return;
    }
    setState({ phase: "sending" });
    try {
      const userIds = validSelected.filter((r) => r.key.startsWith("u:")).map((r) => r.key.slice(2));
      const guestIds = validSelected.filter((r) => r.key.startsWith("g:")).map((r) => r.key.slice(2));
      const res = await sendMeetingInvites(meeting.id, {
        userIds,
        guestIds,
        message: message.trim() || undefined,
        resend,
      });
      setState({
        phase: "done",
        results: res.results,
        sentCount: res.sentCount,
        failedCount: res.failedCount,
        duplicates: res.duplicates,
        noPhone: res.noPhone,
      });
      onSent();
    } catch (error) {
      toast.error(errorMessage(error));
      setState({ phase: "idle" });
    }
  };

  const validCount = (recipients ?? []).filter((r) => r.valid).length;
  const noPhone = (recipients ?? []).filter((r) => !r.valid);

  return (
    <AdminDialog open wide onClose={onClose} title="دعوت‌نامهٔ پیامکی" subtitle={meeting.title}>
      {loading ? (
        <p className="py-6 text-center text-[13.5px] font-bold text-cmuted">در حال بارگذاری گیرندگان...</p>
      ) : (
        <div className="space-y-3">
          {!smsConfigured && (
            <p className="rounded-xl border border-cwarn/40 bg-cwarn/10 px-3 py-2.5 text-[13px] font-bold text-cwarn">
              سرویس پیامک در سرور پیکربندی نشده است — با پیکربندی متغیرهای SMS_PROVIDER_URL و SMS_API_KEY ارسال واقعی فعال می‌شود.
            </p>
          )}

          {state.phase === "done" ? (
            <div className="space-y-3">
              <div className="rounded-xl border border-cborder bg-ccard2 px-3.5 py-3">
                <p className="text-[14px] font-extrabold">
                  نتیجهٔ ارسال: <span className="num text-csuccess">{toFa(state.sentCount)}</span> موفق،{" "}
                  <span className="num text-cdanger">{toFa(state.failedCount)}</span> ناموفق
                  {state.duplicates > 0 && <>، <span className="num">{toFa(state.duplicates)}</span> تکراری رد شد</>}
                </p>
                {state.noPhone.length > 0 && (
                  <p className="mt-1 text-[12.5px] font-semibold text-cmuted">
                    بدون شمارهٔ معتبر: {state.noPhone.map((n) => n.name).join("، ")}
                  </p>
                )}
              </div>
              <div className="max-h-64 space-y-1.5 overflow-y-auto pl-1 slim-scroll">
                {state.results.map((r, i) => (
                  <div key={i} className="flex items-center justify-between gap-2 rounded-lg border border-cborder bg-ccard px-3 py-2">
                    <span className="truncate text-[13px] font-bold">{r.name}</span>
                    <span
                      className={
                        "rounded-full px-2 py-0.5 text-[11.5px] font-extrabold " +
                        (r.status === "sent" || r.status === "submitted" || r.status === "delivered"
                          ? "bg-csuccess/10 text-csuccess"
                          : r.status === "failed"
                            ? "bg-cdanger/10 text-cdanger"
                            : "bg-ccard2 text-cmuted")
                      }
                    >
                      {SMS_STATUS_LABEL[r.status] ?? r.status}
                      {r.error ? ` — ${r.error}` : ""}
                    </span>
                  </div>
                ))}
              </div>
              <div className="flex justify-end gap-2">
                <AdminButton onClick={() => setState({ phase: "idle" })}>
                  <RefreshCw size={13} />
                  ارسال مجدد / ادامه
                </AdminButton>
                <AdminButton tone="primary" onClick={onClose}>
                  بستن
                </AdminButton>
              </div>
            </div>
          ) : (
            <>
              {/* گیرندگان */}
              <div className="rounded-xl border border-cborder bg-ccard2/60 p-3">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <p className="flex items-center gap-1.5 text-[13.5px] font-extrabold">
                    <MessageSquareText size={14} className="text-cprimary" aria-hidden />
                    گیرندگان
                    <span className="num text-[12px] font-bold text-cmuted">
                      {toFa(validSelected.length)} از {toFa(validCount)} شمارهٔ معتبر
                    </span>
                  </p>
                  {noPhone.length > 0 && (
                    <span className="num text-[11.5px] font-bold text-cmuted" title={noPhone.map((n) => n.name).join("، ")}>
                      {toFa(noPhone.length)} نفر بدون شمارهٔ معتبر
                    </span>
                  )}
                </div>
                <div className="max-h-52 space-y-1.5 overflow-y-auto pl-1 slim-scroll">
                  {(recipients ?? []).map((r) => (
                    <label
                      key={r.key}
                      className={
                        "flex cursor-pointer items-center justify-between gap-2 rounded-lg border px-3 py-2 text-[13px] font-bold transition-colors " +
                        (r.valid
                          ? selected.has(r.key)
                            ? "border-cprimary/50 bg-cprimary-soft text-cprimary"
                            : "border-cborder bg-ccard text-csoft"
                          : "border-dashed border-cborder bg-ccard/50 text-cmuted")
                      }
                    >
                      <span className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          disabled={!r.valid}
                          checked={r.valid && selected.has(r.key)}
                          onChange={() => toggle(r.key)}
                          className="h-4 w-4 accent-[var(--primary)]"
                        />
                        {r.name}
                        {r.phone && <span dir="ltr" className="num text-[11.5px] font-semibold text-cmuted">{r.phone}</span>}
                      </span>
                      {!r.valid && <span className="text-[11px] font-bold">شمارهٔ معتبر ندارد</span>}
                      {r.valid && selected.has(r.key) && <Check size={13} aria-hidden />}
                    </label>
                  ))}
                </div>
              </div>

              {/* متن پیام */}
              <div className="rounded-xl border border-cborder bg-ccard2/60 p-3">
                <p className="mb-1.5 text-[13.5px] font-extrabold">
                  متن پیام
                  <span className="num mr-2 text-[11.5px] font-bold text-cmuted">
                    ({toFa(smsPartsCount(message))} بخش پیامک)
                  </span>
                </p>
                <AdminTextarea
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="عنوان جلسه، تاریخ، ساعت و مکان به‌صورت خودکار درج می‌شود"
                />
                <div className="mt-2 rounded-lg border border-cborder bg-ccard px-3 py-2">
                  <p className="mb-1 text-[11px] font-bold text-cmuted">پیش‌نمایش:</p>
                  <p className="whitespace-pre-line text-[12.5px] leading-5 text-csoft">{message}</p>
                </div>
              </div>

              <div className="flex justify-end gap-2">
                <AdminButton onClick={onClose}>انصراف</AdminButton>
                <AdminButton
                  tone="primary"
                  busy={state.phase === "sending"}
                  disabled={validSelected.length === 0}
                  onClick={() => void send(false)}
                >
                  <Send size={13} />
                  ارسال به {toFa(validSelected.length)} نفر
                </AdminButton>
              </div>
            </>
          )}
        </div>
      )}
    </AdminDialog>
  );
}
