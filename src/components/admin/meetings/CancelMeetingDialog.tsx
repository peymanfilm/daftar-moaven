"use client";

// دیالوگ لغو رویداد — علت اختیاری + گزینهٔ مستقل اطلاع‌رسانی پیامکی لغو
//
// • لغو = حفظ رویداد با وضعیت «لغوشده» (نه حذف)
// • علت خالی مانع لغو نمی‌شود
// • پیامک لغو فقط پس از تأیید کاربر و با پیش‌نمایش متن ارسال می‌شود

import { useEffect, useState } from "react";
import { CalendarX, MessageSquareWarning, Users } from "lucide-react";
import { toast } from "sonner";
import {
  cancelMeeting,
  sendCancelNotify,
  fetchSmsRecipients,
  type SmsMode,
  type SmsRecipientItem,
} from "@/lib/admin-api";
import { errorMessage } from "@/lib/api";
import type { Meeting } from "@/lib/types";
import { buildCancelMessage, SMS_STATUS_LABEL, smsPartsCount, toFa } from "@/lib/sms-templates";
import { AdminButton, AdminDialog, AdminTextarea, Field } from "../ui";

export function CancelMeetingDialog({
  meeting,
  onClose,
  onDone,
}: {
  meeting: Meeting;
  onClose: () => void;
  onDone: () => void;
}) {
  const [reason, setReason] = useState("");
  const [notifyBySms, setNotifyBySms] = useState(false);
  const [recipients, setRecipients] = useState<SmsRecipientItem[] | null>(null);
  const [smsConfigured, setSmsConfigured] = useState(true);
  const [smsMode, setSmsMode] = useState<SmsMode>("panel");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!notifyBySms || recipients) return;
    void (async () => {
      try {
        const res = await fetchSmsRecipients(meeting.id);
        setRecipients(res.recipients);
        setSmsConfigured(res.smsConfigured);
        setSmsMode(res.smsMode ?? "panel");
      } catch (error) {
        toast.error(errorMessage(error));
        setNotifyBySms(false);
      }
    })();
  }, [notifyBySms, recipients, meeting.id]);

  const validCount = recipients?.filter((r) => r.valid).length ?? 0;
  const noPhoneCount = recipients?.filter((r) => !r.valid).length ?? 0;
  const preview = buildCancelMessage(meeting, { reason, includeReason: true });

  const submit = async () => {
    setBusy(true);
    try {
      await cancelMeeting(meeting.id, reason.trim() || undefined);
      toast.success("رویداد لغو شد", {
        description: "رکورد رویداد با وضعیت «لغوشده» حفظ شد — حذف فیزیکی جداگانه است",
      });

      if (notifyBySms) {
        try {
          const res = await sendCancelNotify(meeting.id, { includeReason: true });
          if ((res.queuedCount ?? 0) > 0) {
            toast.success(
              `اطلاع‌رسانی لغو: ${toFa(res.queuedCount)} پیامک در صف ارسال با دستگاه شما`,
              {
                description:
                  "گوشی متصل صف را می‌برد و با سیم‌کارت شما می‌فرستد — نتیجهٔ هر گیرنده در جزئیات رویداد ثبت می‌شود.",
              },
            );
          } else {
            toast.success(
              `اطلاع‌رسانی لغو: ${toFa(res.sentCount)} ارسال‌شده، ${toFa(res.failedCount)} ناموفق`,
              {
                description:
                  res.noPhone.length > 0
                    ? `${toFa(res.noPhone.length)} نفر شمارهٔ معتبر نداشتند`
                    : undefined,
              },
            );
          }
          const failed = res.results.filter((r) => r.status === "failed");
          if (failed.length > 0) {
            toast.error("نتیجهٔ هر گیرنده در جزئیات رویداد ثبت شد", {
              description: failed
                .slice(0, 3)
                .map((f) => `${f.name}: ${f.error ?? SMS_STATUS_LABEL.failed}`)
                .join(" • "),
            });
          }
        } catch (error) {
          toast.error(`اطلاع‌رسانی پیامکی: ${errorMessage(error)}`);
        }
      }

      onDone();
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setBusy(false);
    }
  };

  return (
    <AdminDialog open onClose={onClose} title="لغو رویداد" subtitle={meeting.title}>
      <div className="mb-3 flex items-start gap-2 rounded-xl border border-cdanger/40 bg-cdanger/10 px-3 py-2.5">
        <CalendarX size={16} className="mt-0.5 shrink-0 text-cdanger" />
        <p className="text-[13.5px] font-semibold leading-5 text-cdanger">
          رویداد به‌عنوان «لغوشده» ثبت می‌شود و در فهرست با برچسب مشخص باقی می‌ماند. علت اختیاری است و حذف فیزیکی از این مسیر انجام نمی‌شود.
        </p>
      </div>

      <Field label="علت لغو (اختیاری)">
        <AdminTextarea
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          placeholder="مثال: هم‌پوشانی با سفر استانی معاون"
        />
      </Field>

      <div className="mt-3 rounded-xl border border-cborder bg-ccard2/60 p-3">
        <label className="flex items-center justify-between gap-2 text-[13.5px] font-bold">
          <span className="flex items-center gap-2">
            <MessageSquareWarning size={15} className="text-cprimary" aria-hidden />
            اطلاع‌رسانی پیامکی لغو به مدعوین
          </span>
          <input
            type="checkbox"
            checked={notifyBySms}
            onChange={(e) => setNotifyBySms(e.target.checked)}
            className="h-4 w-4 accent-[var(--primary)]"
          />
        </label>

        {notifyBySms && (
          <div className="mt-2.5 space-y-2">
            {smsMode === "device" ? (
              <p className="rounded-lg border border-csuccess/40 bg-csuccess/10 px-2.5 py-2 text-[12.5px] font-bold leading-5 text-csuccess">
                ارسال با گوشی شخصی فعال است — پیامک‌های لغو در صف قرار می‌گیرد و دستگاه متصل به‌صورت خودکار با سیم‌کارت شما می‌فرستد.
              </p>
            ) : !smsConfigured ? (
              <p className="rounded-lg border border-cwarn/40 bg-cwarn/10 px-2.5 py-2 text-[12.5px] font-bold text-cwarn">
                سرویس پیامک در سرور پیکربندی نشده است — از تب «تنظیمات» پنل مدیریت می‌توانید ارسال با گوشی شخصی را فعال کنید.
              </p>
            ) : null}
            {recipients && (
              <p className="flex items-center gap-1.5 text-[12.5px] font-semibold text-cmuted">
                <Users size={13} aria-hidden />
                گیرندگان دارای شمارهٔ معتبر: <span className="num font-extrabold text-ctext">{toFa(validCount)}</span> نفر
                {noPhoneCount > 0 && <> — بدون شمارهٔ معتبر: <span className="num">{toFa(noPhoneCount)}</span> نفر</>}
              </p>
            )}
            <div className="rounded-lg border border-cborder bg-ccard px-3 py-2">
              <p className="mb-1 text-[11px] font-bold text-cmuted">پیش‌نمایش پیامک ({toFa(smsPartsCount(preview))} بخش):</p>
              <p className="whitespace-pre-line text-[12.5px] leading-5 text-csoft">{preview}</p>
            </div>
          </div>
        )}
      </div>

      <div className="mt-5 flex justify-end gap-2">
        <AdminButton onClick={onClose}>انصراف</AdminButton>
        <AdminButton tone="danger" busy={busy} onClick={() => void submit()}>
          تأیید لغو
        </AdminButton>
      </div>
    </AdminDialog>
  );
}
