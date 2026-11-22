"use client";

// برگه‌های صفحهٔ جزئیات — لغو با علت اختیاری + اطلاع‌رسانی پیامکی، حذف دائمی با تأیید دوم،
// ذخیره به‌عنوان الگو و برگه‌های پیامکی (دعوت/یادآوری).
// استخراج‌شده به‌صورت مکانیکی از MeetingDetailScreen.

import type { Dispatch, SetStateAction } from "react";
import { Bookmark, MessageSquareText, Trash2, XCircle } from "lucide-react";
import { toast } from "sonner";
import { errorMessage } from "@/lib/api";
import { createMeetingTemplate } from "@/lib/endpoints";
import type { Meeting } from "@/lib/types";
import { meetingToTemplateInput } from "./create-meeting/sheets/TemplateSheet";
import { Sheet } from "./Pickers";
import { InviteSmsSheet } from "./meeting-sms/InviteSmsSheet";
import { RemindersSheet } from "./meeting-sms/RemindersSheet";

export function MeetingDetailDialogs({
  meeting,
  confirmCancel,
  setConfirmCancel,
  cancelReason,
  setCancelReason,
  cancelNotify,
  setCancelNotify,
  cancelSmsPreview,
  submitCancel,
  confirmPurge,
  setConfirmPurge,
  purgeText,
  setPurgeText,
  onDone,
  deleteMeeting,
  saveTplOpen,
  setSaveTplOpen,
  templateName,
  setTemplateName,
  savingTpl,
  setSavingTpl,
  inviteOpen,
  setInviteOpen,
  remindersOpen,
  setRemindersOpen,
}: {
  meeting: Meeting;
  confirmCancel: boolean;
  setConfirmCancel: Dispatch<SetStateAction<boolean>>;
  cancelReason: string;
  setCancelReason: Dispatch<SetStateAction<string>>;
  cancelNotify: boolean;
  setCancelNotify: Dispatch<SetStateAction<boolean>>;
  cancelSmsPreview: string;
  submitCancel: () => Promise<void>;
  confirmPurge: boolean;
  setConfirmPurge: Dispatch<SetStateAction<boolean>>;
  purgeText: string;
  setPurgeText: Dispatch<SetStateAction<string>>;
  onDone: () => void;
  deleteMeeting: (id: string, confirmTitle: string) => Promise<void>;
  saveTplOpen: boolean;
  setSaveTplOpen: Dispatch<SetStateAction<boolean>>;
  templateName: string;
  setTemplateName: Dispatch<SetStateAction<string>>;
  savingTpl: boolean;
  setSavingTpl: Dispatch<SetStateAction<boolean>>;
  inviteOpen: boolean;
  setInviteOpen: Dispatch<SetStateAction<boolean>>;
  remindersOpen: boolean;
  setRemindersOpen: Dispatch<SetStateAction<boolean>>;
}) {
  return (
    <>
      {/* لغو با علت اختیاری + گزینهٔ اطلاع‌رسانی پیامکی لغو */}
      {confirmCancel && (
        <div className="absolute inset-0 z-50 flex items-end justify-center p-4 sm:items-center">
          <div className="absolute inset-0 bg-black/65 backdrop-blur-sm" onClick={() => setConfirmCancel(false)} />
          <div className="glass-card relative z-10 w-full max-w-[400px] p-5" style={{ animation: "screen-in .2s ease-out" }}>
            <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-cdanger/15 text-cdanger">
              <XCircle size={22} />
            </span>
            <h3 className="mt-3 text-center text-[16px] font-extrabold">لغو این رویداد؟</h3>
            <p className="mt-1 text-center text-[13px] leading-5 text-cmuted">
              «{meeting.title}» لغو می‌شود و رکورد آن با وضعیت لغوشده حفظ می‌شود (حذف فیزیکی جداگانه است).
            </p>
            <textarea
              value={cancelReason}
              onChange={(e) => setCancelReason(e.target.value)}
              rows={2}
              placeholder="علت لغو (اختیاری)"
              className="mt-3 w-full resize-none rounded-xl border border-cborder bg-ccard2 px-3 py-2.5 text-[14px] font-semibold outline-none focus:border-cdanger/50"
            />
            <label className="mt-2.5 flex items-center justify-between gap-2 rounded-xl border border-cborder bg-ccard2 px-3 py-2.5 text-[13.5px] font-bold">
              <span className="flex items-center gap-1.5">
                <MessageSquareText size={14} className="text-cprimary" aria-hidden />
                اطلاع‌رسانی پیامکی لغو به مدعوین
              </span>
              <input
                type="checkbox"
                checked={cancelNotify}
                onChange={(e) => setCancelNotify(e.target.checked)}
                className="h-4 w-4 accent-[var(--primary)]"
              />
            </label>
            {cancelNotify && (
              <div className="mt-2 rounded-lg border border-cborder bg-ccard px-3 py-2">
                <p className="mb-1 text-[10.5px] font-bold text-cmuted">پیش‌نمایش پیامک:</p>
                <p className="whitespace-pre-line text-[12px] leading-5 text-csoft">{cancelSmsPreview}</p>
              </div>
            )}
            <div className="mt-4 flex gap-2">
              <button
                onClick={() => setConfirmCancel(false)}
                className="flex-1 rounded-xl border border-cborder bg-ccard2 py-2.5 text-[14.5px] font-bold text-csoft"
              >
                انصراف
              </button>
              <button
                onClick={() => void submitCancel()}
                className="flex-1 rounded-xl bg-cdanger py-2.5 text-[14.5px] font-bold text-white"
              >
                تأیید لغو
              </button>
            </div>
          </div>
        </div>
      )}

      {/* حذف دائمی — با تأیید دوم (تایپ عنوان) */}
      {confirmPurge && (
        <div className="absolute inset-0 z-50 flex items-end justify-center p-4 sm:items-center">
          <div className="absolute inset-0 bg-black/65 backdrop-blur-sm" onClick={() => setConfirmPurge(false)} />
          <div className="glass-card relative z-10 w-full max-w-[400px] p-5" style={{ animation: "screen-in .2s ease-out" }}>
            <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-cdanger/15 text-cdanger">
              <Trash2 size={22} />
            </span>
            <h3 className="mt-3 text-center text-[16px] font-extrabold">حذف دائمی رویداد؟</h3>
            <p className="mt-1 text-center text-[13px] leading-5 text-cmuted">
              این عملیات غیرقابل‌بازگشت است — رویداد از پایگاه داده حذف و یادآوری‌های در صف متوقف می‌شوند. سوابق پیامک ارسال‌شده حفظ می‌شود.
            </p>
            <input
              value={purgeText}
              onChange={(e) => setPurgeText(e.target.value)}
              placeholder={`برای تأیید بنویسید: ${meeting.title}`}
              className="mt-3 w-full rounded-xl border border-cborder bg-ccard2 px-3 py-2.5 text-[14px] font-bold outline-none focus:border-cdanger/50"
            />
            <div className="mt-4 flex gap-2">
              <button
                onClick={() => setConfirmPurge(false)}
                className="flex-1 rounded-xl border border-cborder bg-ccard2 py-2.5 text-[14.5px] font-bold text-csoft"
              >
                انصراف
              </button>
              <button
                disabled={purgeText.trim() !== meeting.title.trim()}
                onClick={() => {
                  deleteMeeting(meeting.id, meeting.title.trim());
                  setConfirmPurge(false);
                  onDone();
                }}
                className={
                  "flex-1 rounded-xl py-2.5 text-[14.5px] font-bold text-white " +
                  (purgeText.trim() === meeting.title.trim() ? "bg-cdanger" : "bg-cmuted/40")
                }
              >
                حذف دائمی
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ذخیره به‌عنوان الگو — برای ثبت سریع رویدادهای پرتکرار */}
      <Sheet
        open={saveTplOpen}
        onClose={() => setSaveTplOpen(false)}
        title="ذخیره به‌عنوان الگو"
      >
        <div className="space-y-3 pb-4">
          <p className="text-[12.5px] leading-5 text-cmuted">
            عنوان، اعضا، مکان و تنظیمات این رویداد در کتابخانهٔ الگوها ذخیره می‌شود؛
            وضعیت برگزاری، وضعیت پاسخ حاضرین و یادداشت محرمانه در الگو ذخیره نمی‌شود.
          </p>
          <div>
            <label htmlFor="detail-tpl-name" className="mb-1 block text-[11.5px] font-bold text-cmuted">
              نام الگو
            </label>
            <input
              id="detail-tpl-name"
              value={templateName}
              onChange={(e) => setTemplateName(e.target.value)}
              placeholder="مثال: شورای مدیران"
              className="w-full rounded-xl border border-cborder bg-ccard2 px-3.5 py-3 text-right text-[15px] font-bold outline-none placeholder:font-medium placeholder:text-cmuted focus:border-cprimary/60"
            />
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setSaveTplOpen(false)}
              className="min-h-[48px] flex-1 rounded-xl border border-cborder bg-ccard2 text-[14.5px] font-extrabold text-csoft"
            >
              انصراف
            </button>
            <button
              type="button"
              disabled={savingTpl}
              onClick={async () => {
                if (!meeting) return;
                const name = templateName.trim() || meeting.title.trim();
                if (name.length < 2) {
                  toast.error("نام الگو را وارد کنید");
                  return;
                }
                setSavingTpl(true);
                try {
                  await createMeetingTemplate(meetingToTemplateInput(meeting, name));
                  toast.success(`الگوی «${name}» ذخیره شد`);
                  setSaveTplOpen(false);
                } catch (err) {
                  toast.error(errorMessage(err));
                } finally {
                  setSavingTpl(false);
                }
              }}
              className="flex min-h-[48px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-cprimary text-[14.5px] font-extrabold text-white disabled:opacity-60"
              aria-busy={savingTpl}
            >
              <Bookmark size={15} aria-hidden />
              {savingTpl ? "در حال ذخیره…" : "ذخیرهٔ الگو"}
            </button>
          </div>
        </div>
      </Sheet>

      <InviteSmsSheet open={inviteOpen} meeting={meeting} onClose={() => setInviteOpen(false)} />
      <RemindersSheet open={remindersOpen} meeting={meeting} onClose={() => setRemindersOpen(false)} />
    </>
  );
}
