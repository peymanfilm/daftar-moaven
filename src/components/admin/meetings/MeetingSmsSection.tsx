"use client";

// بخش پیامک‌ها و یادآوری‌های پیامکی دیالوگ جزئیات رویداد — جداشده از MeetingDetailDialog (حرکت صرف کد؛ بدون تغییر رفتار)

import { MessageSquareText } from "lucide-react";
import { SMS_KIND_LABEL, SMS_STATUS_LABEL, toFa } from "@/lib/sms-templates";
import { REMINDER_KIND_LABEL, REMINDER_STATUS_CLS, REMINDER_STATUS_LABEL, SMS_STATUS_CLS } from "./MeetingDetailMeta";
import type { SmsMessage, SmsReminder } from "@/lib/types";

export function MeetingSmsSection({
  smsMessages,
  smsReminders,
}: {
  smsMessages: SmsMessage[];
  smsReminders: SmsReminder[];
}) {
  return (
    <>
      {/* پیامک و یادآوری */}
      {(smsReminders.length > 0 || smsMessages.length > 0) && (
        <section className="mt-3 space-y-2 rounded-2xl border border-cborder bg-ccard2/50 p-4">
          <h3 className="flex items-center gap-2 text-[14px] font-extrabold">
            <MessageSquareText size={14} className="text-cmuted" />
            پیامک‌ها و یادآوری‌های پیامکی
          </h3>

          {smsReminders.length > 0 && (
            <div className="space-y-1">
              {smsReminders.map((r) => (
                <div key={r.id} className="flex items-center justify-between gap-2 text-[12.5px] font-bold text-csoft">
                  <span>
                    یادآوری {REMINDER_KIND_LABEL[r.kind] ?? r.kind}
                    {r.leadMinutes ? ` (${toFa(r.leadMinutes)} دقیقه قبل)` : ""}
                    {r.error ? ` — ${r.error}` : ""}
                  </span>
                  <span className={"rounded-full px-2 py-0.5 text-[11px] font-extrabold " + (REMINDER_STATUS_CLS[r.status] ?? "")}>
                    {REMINDER_STATUS_LABEL[r.status] ?? r.status}
                  </span>
                </div>
              ))}
            </div>
          )}

          {smsMessages.length > 0 && (
            <div className="space-y-1">
              {smsMessages.slice(0, 8).map((s) => (
                <div key={s.id} className="flex items-center justify-between gap-2 text-[12.5px] font-bold text-csoft">
                  <span className="min-w-0 truncate">
                    {SMS_KIND_LABEL[s.kind] ?? s.kind} — <span dir="ltr" className="num">{s.phone}</span>
                    {s.error ? <span className="text-cdanger"> — {s.error}</span> : null}
                  </span>
                  <span className={"shrink-0 rounded-full px-2 py-0.5 text-[11px] font-extrabold " + (SMS_STATUS_CLS[s.status] ?? "")}>
                    {SMS_STATUS_LABEL[s.status] ?? s.status}
                  </span>
                </div>
              ))}
              {smsMessages.length > 8 && (
                <p className="num text-[11.5px] font-bold text-cmuted">و {toFa(smsMessages.length - 8)} پیامک دیگر…</p>
              )}
            </div>
          )}
        </section>
      )}
    </>
  );
}
