"use client";

// برگهٔ ارسال دعوت‌نامهٔ پیامکی (موبایل) — واقعی و قابل پیگیری
// وضعیت هر گیرنده ثبت و نمایش داده می‌شود (پذیرش سرویس / ارسال / خطا).

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Capacitor } from "@capacitor/core";
import { MessageCircle, Send, Smartphone } from "lucide-react";
import { toast } from "sonner";
import { Sheet } from "../Pickers";
import {
  fetchMeetingSms,
  fetchSmsRecipients,
  sendSmsInvites,
  type SmsMode,
  type SmsRecipient,
} from "@/lib/endpoints";
import { SmsGateway } from "@/lib/native-sms-gateway";
import { errorMessage } from "@/lib/api";
import type { Meeting } from "@/lib/types";
import { buildInviteMessage, smsPartsCount, toFa } from "@/lib/sms-templates";
import { fmtJFull } from "@/lib/jalali";
import { fmtTime } from "@/lib/format";
import { InviteSmsSheetResultPanel, type SendState } from "./InviteSmsSheetResultPanel";
import { InviteSmsRecipientList } from "./InviteSmsRecipientList";

export function InviteSmsSheet({
  open,
  meeting,
  onClose,
}: {
  open: boolean;
  meeting: Meeting;
  onClose: () => void;
}) {
  const [recipients, setRecipients] = useState<SmsRecipient[]>([]);
  const [smsConfigured, setSmsConfigured] = useState(true);
  const [smsMode, setSmsMode] = useState<SmsMode>("panel");
  /** اتصال زندهٔ درگاه — null یعنی هنوز پاسخ سرور نرسیده */
  const [deviceOnline, setDeviceOnline] = useState<boolean | null>(null);
  /** فقط روی APK — در مرورگر دکمهٔ پیام‌رسان گوشی معنا ندارد */
  const [isNative, setIsNative] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [message, setMessage] = useState(() =>
    buildInviteMessage({
      title: meeting.title,
      dateKey: meeting.dateKey,
      start: meeting.start,
      location: meeting.location,
      locationAddress: meeting.locationAddress,
    }),
  );
  const [state, setState] = useState<SendState>({ phase: "idle" });
  const [loading, setLoading] = useState(true);
  const pollTimer = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    setIsNative(Capacitor.isNativePlatform());
  }, []);

  useEffect(() => {
    if (!open) return;
    void (async () => {
      setLoading(true);
      try {
        const res = await fetchSmsRecipients(meeting.id);
        setRecipients(res.recipients);
        setSmsConfigured(res.smsConfigured);
        setSmsMode(res.smsMode ?? "panel");
        setDeviceOnline(typeof res.deviceOnline === "boolean" ? res.deviceOnline : null);
        setSelected(new Set(res.recipients.filter((r) => r.valid).map((r) => r.key)));
      } catch (error) {
        toast.error(errorMessage(error));
      } finally {
        setLoading(false);
      }
    })();
  }, [open, meeting.id]);

  // پاک‌سازی تایمر پیگیری هنگام بستن برگه
  useEffect(
    () => () => {
      if (pollTimer.current) clearInterval(pollTimer.current);
    },
    [],
  );

  /** پیگیری زندهٔ وضعیت پیامک‌های در صف (پل دستگاه) — هر ۳ ثانیه تا حداکثر ۵ دقیقه */
  const startStatusPolling = useCallback(
    (ids: string[]) => {
      if (pollTimer.current) clearInterval(pollTimer.current);
      const startedAt = Date.now();
      pollTimer.current = setInterval(() => {
        void (async () => {
          try {
            const { messages } = await fetchMeetingSms(meeting.id);
            const byId = new Map(messages.map((m) => [m.id, m]));
            setState((prev) => {
              if (prev.phase !== "done") return prev;
              const results = prev.result.results.map((r) => {
                const m = byId.get(r.id);
                return m && (m.status !== r.status || (m.error ?? undefined) !== r.error)
                  ? { ...r, status: m.status, error: m.error ?? undefined }
                  : r;
              });
              return {
                phase: "done",
                result: {
                  ...prev.result,
                  results,
                  sentCount: results.filter((r) => r.status === "sent" || r.status === "delivered").length,
                  failedCount: results.filter((r) => r.status === "failed").length,
                  queuedCount: results.filter((r) => r.status === "queued" || r.status === "submitted").length,
                },
              };
            });
            const allTerminal = ids.every((id) => {
              const m = byId.get(id);
              return !m || (m.status !== "queued" && m.status !== "submitted");
            });
            if ((allTerminal || Date.now() - startedAt > 5 * 60_000) && pollTimer.current) {
              clearInterval(pollTimer.current);
              pollTimer.current = null;
            }
          } catch {
            /* خطای موقتی — تیک بعدی */
          }
        })();
      }, 3_000);
    },
    [meeting.id],
  );

  const validSelected = useMemo(
    () => recipients.filter((r) => r.valid && selected.has(r.key)),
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
      const result = await sendSmsInvites(meeting.id, {
        userIds,
        guestIds,
        message: message.trim() || undefined,
        resend,
      });
      setState({ phase: "done", result });
      if ((result.queuedCount ?? 0) > 0) {
        startStatusPolling(result.results.map((r) => r.id));
      }
    } catch (error) {
      toast.error(errorMessage(error));
      setState({ phase: "idle" });
    }
  };

  const validCount = recipients.filter((r) => r.valid).length;
  const noPhone = recipients.filter((r) => !r.valid);

  /** ارسال دستی با پیام‌رسان پیش‌فرض گوشی — قطعی و قابل‌مشاهده در خود اپ پیامک */
  const sendViaSmsApp = async () => {
    if (validSelected.length === 0) {
      toast.error("گیرنده‌ای با شمارهٔ معتبر انتخاب نشده است");
      return;
    }
    const phones = validSelected
      .map((r) => r.phone?.trim())
      .filter((p): p is string => Boolean(p));
    if (phones.length === 0) {
      toast.error("شماره‌ای برای ارسال نیست");
      return;
    }
    try {
      const r = await SmsGateway.openDefaultSms({ phones, body: message.trim() });
      if (r.opened) {
        toast.success("پیام‌رسان گوشی باز شد ✓", {
          description: "متن و گیرنده‌ها آماده است — فقط «ارسال» را بزنید. سابقه و پاسخ‌ها در خود اپ پیامک گوشی دیده می‌شود.",
          duration: 8_000,
        });
      } else {
        toast.error("پیام‌رسان گوشی باز نشد — از «ارسال خودکار» استفاده کنید");
      }
    } catch (error) {
      toast.error(errorMessage(error));
    }
  };

  return (
    <Sheet open={open} onClose={onClose} title="دعوت‌نامهٔ پیامکی">
      {loading ? (
        <p className="py-6 text-center text-[13.5px] font-bold text-cmuted">در حال بارگذاری گیرندگان...</p>
      ) : state.phase === "done" ? (
        <InviteSmsSheetResultPanel
          state={state}
          deviceOnline={deviceOnline}
          onReset={() => setState({ phase: "idle" })}
          onClose={onClose}
        />
      ) : (
        <div className="space-y-2.5">
          <p className="rounded-lg bg-ccard2 px-3 py-2 text-[12px] font-semibold text-cmuted">
            جلسه «{meeting.title}» — {fmtJFull(meeting.dateKey)} ساعت <span className="num">{fmtTime(meeting.start)}</span>
          </p>
          {smsMode === "device" ? (
            deviceOnline ? (
              <p className="flex items-start gap-2 rounded-lg border border-csuccess/40 bg-csuccess/10 px-3 py-2 text-[12.5px] font-bold leading-5 text-csuccess">
                <Smartphone size={13} className="mt-0.5 shrink-0" aria-hidden />
                درگاه گوشی فعال و متصل است — «ارسال خودکار» با سیم‌کارت همین گوشی فرستاده می‌شود.
              </p>
            ) : (
              <p className="flex items-start gap-2 rounded-lg border border-cwarn/40 bg-cwarn/10 px-3 py-2 text-[12.5px] font-bold leading-5 text-cwarn">
                <Smartphone size={13} className="mt-0.5 shrink-0" aria-hidden />
                درگاه گوشی متصل نیست — «ارسال خودکار» فعلاً در صف می‌ماند. برای ارسال قطعی و فوری از «ارسال با پیام‌رسان گوشی» استفاده کنید یا درگاه را در تنظیمات فعال کنید.
              </p>
            )
          ) : !smsConfigured ? (
            <p className="rounded-lg border border-cwarn/40 bg-cwarn/10 px-3 py-2 text-[12.5px] font-bold text-cwarn">
              سرویس پیامک سرور پیکربندی نشده — از تنظیمات می‌توانید ارسال با گوشی شخصی (بدون پنل) را فعال کنید.
            </p>
          ) : null}

          <div className="flex items-center justify-between px-1">
            <span className="num text-[12.5px] font-bold text-cmuted">
              {toFa(validSelected.length)} از {toFa(validCount)} شمارهٔ معتبر
            </span>
            {noPhone.length > 0 && (
              <span className="num text-[11px] font-bold text-cmuted" title={noPhone.map((n) => n.name).join("، ")}>
                {toFa(noPhone.length)} نفر بدون شماره
              </span>
            )}
          </div>
          <InviteSmsRecipientList recipients={recipients} selected={selected} onToggle={toggle} />

          <div>
            <p className="mb-1 text-[11.5px] font-bold text-cmuted">
              متن پیام <span className="num">({toFa(smsPartsCount(message))} بخش)</span>
            </p>
            <textarea
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              rows={3}
              className="w-full resize-none rounded-xl border border-cborder bg-ccard2 px-3 py-2.5 text-[13px] font-semibold leading-5 outline-none focus:border-cprimary/60"
            />
          </div>

          {isNative && (
            <button
              type="button"
              disabled={validSelected.length === 0}
              onClick={() => void sendViaSmsApp()}
              className={
                "flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl text-[15px] font-extrabold text-white transition-transform active:scale-[0.98] " +
                (validSelected.length ? "bg-csuccess" : "bg-cmuted/40")
              }
            >
              <MessageCircle size={15} aria-hidden />
              ارسال با پیام‌رسان گوشی
            </button>
          )}

          <button
            type="button"
            disabled={validSelected.length === 0 || state.phase === "sending"}
            onClick={() => void send(false)}
            className={
              "flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border text-[14px] font-extrabold transition-colors " +
              (validSelected.length
                ? "border-cprimary/60 bg-cprimary-soft text-cprimary"
                : "border-cborder bg-ccard2 text-cmuted")
            }
          >
            <Send size={15} aria-hidden />
            ارسال خودکار (درگاه پیامک)
          </button>
        </div>
      )}
    </Sheet>
  );
}
