"use client";

// نوار عملیات دیالوگ جزئیات رویداد — جداشده از MeetingDetailDialog (حرکت صرف کد؛ بدون تغییر رفتار)

import type { Dispatch, SetStateAction } from "react";
import {
  AlarmClock,
  CheckCircle2,
  Copy,
  Pencil,
  RotateCcw,
  Send,
  Trash2,
  XCircle,
} from "lucide-react";
import { AdminButton } from "../ui";
import { startReached } from "@/lib/jalali";
import type { Meeting, MeetingStatus } from "@/lib/types";

export function MeetingActionsBar({
  meeting,
  st,
  busy,
  nowMs,
  onEdit,
  onDuplicate,
  doMarkDone,
  doRestore,
  setInviteOpen,
  setRemindersOpen,
  setConfirmCancel,
  setConfirmPurge,
}: {
  meeting: Meeting;
  st: MeetingStatus;
  busy: boolean;
  nowMs: number;
  onEdit: (m: Meeting) => void;
  onDuplicate?: (m: Meeting) => void;
  doMarkDone: () => Promise<void>;
  doRestore: () => Promise<void>;
  setInviteOpen: Dispatch<SetStateAction<boolean>>;
  setRemindersOpen: Dispatch<SetStateAction<boolean>>;
  setConfirmCancel: Dispatch<SetStateAction<boolean>>;
  setConfirmPurge: Dispatch<SetStateAction<boolean>>;
}) {
  return (
    <>
      {/* عملیات */}
      <div className="mt-4 flex flex-wrap justify-end gap-2">
        {st === "scheduled" && (
          <>
            {startReached(meeting.dateKey, meeting.start, nowMs) ? (
              <AdminButton tone="success" onClick={() => void doMarkDone()} busy={busy} title="رویداد برگزار و تمام شده است">
                <CheckCircle2 size={14} />
                ثبت «انجام شد»
              </AdminButton>
            ) : null}
            <AdminButton onClick={() => onEdit(meeting)}>
              <Pencil size={14} />
              ویرایش
            </AdminButton>
            {onDuplicate && (
              <AdminButton onClick={() => onDuplicate(meeting)} title="ثبت رویداد مشابه با دادهٔ قابل استفادهٔ مجدد">
                <Copy size={14} />
                ثبت دوباره
              </AdminButton>
            )}
            <AdminButton onClick={() => setInviteOpen(true)} title="ارسال دعوت‌نامهٔ پیامکی به مدعوین">
              <Send size={14} />
              دعوت پیامکی
            </AdminButton>
            <AdminButton onClick={() => setRemindersOpen(true)} title="تنظیم یادآوری پیامکی زمان‌بندی‌شده">
              <AlarmClock size={14} />
              یادآوری پیامکی
            </AdminButton>
            <AdminButton tone="danger" onClick={() => setConfirmCancel(true)} title="این رویداد برگزار نشد">
              <XCircle size={14} />
              لغو
            </AdminButton>
          </>
        )}
        {st !== "scheduled" && (
          <AdminButton onClick={() => void doRestore()} busy={busy} title="بازگردانی به حالت تنظیم‌شده">
            <RotateCcw size={14} />
            بازگردانی به تنظیم‌شده
          </AdminButton>
        )}
        {/* حذف فیزیکی — همیشه در دسترس دفتر (سرور هم محدود می‌کند)؛ حتی برای لغوشده‌ها */}
        <AdminButton tone="danger" onClick={() => setConfirmPurge(true)} title="حذف دائمی از پایگاه داده">
          <Trash2 size={14} />
          حذف دائمی
        </AdminButton>
      </div>
    </>
  );
}
