"use client";

// دیالوگ حذف فیزیکی و دائمی رویداد — فقط دفتر؛ با تأیید دوم (تایپ عنوان)
//
// تفاوت ضروری: «لغو» رکورد را با وضعیت لغوشده حفظ می‌کند؛ «حذف دائمی» خود
// رکورد را از پایگاه داده پاک می‌کند و قابل بازگشت نیست. یادآوری‌های در صف
// متوقف و سوابق پیامک ارسال‌شده (سابقهٔ مالی) بدون پیوند حفظ می‌شوند.

import { useState } from "react";
import { Trash2, TriangleAlert } from "lucide-react";
import { toast } from "sonner";
import { purgeMeeting } from "@/lib/admin-api";
import { errorMessage } from "@/lib/api";
import type { Meeting } from "@/lib/types";
import { AdminButton, AdminDialog, AdminInput, Field } from "../ui";

export function PurgeMeetingDialog({
  meeting,
  onClose,
  onDone,
}: {
  meeting: Meeting;
  onClose: () => void;
  onDone: () => void;
}) {
  const [confirmText, setConfirmText] = useState("");
  const [busy, setBusy] = useState(false);
  const matched = confirmText.trim() === meeting.title.trim();

  const submit = async () => {
    if (!matched) return;
    setBusy(true);
    try {
      await purgeMeeting(meeting.id, meeting.title.trim());
      toast.success("رویداد برای همیشه حذف شد", {
        description: "یادآوری‌های در صف متوقف و رکورد رویداد از پایگاه داده پاک شد",
      });
      onDone();
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setBusy(false);
    }
  };

  return (
    <AdminDialog open onClose={onClose} title="حذف دائمی رویداد" subtitle={meeting.title}>
      <div className="mb-3 flex items-start gap-2 rounded-xl border border-cdanger/40 bg-cdanger/10 px-3 py-2.5">
        <TriangleAlert size={16} className="mt-0.5 shrink-0 text-cdanger" />
        <div className="text-[13px] font-semibold leading-5 text-cdanger">
          <p>این عملیات غیرقابل‌بازگشت است و خودِ رویداد از پایگاه داده حذف می‌شود.</p>
          <ul className="mt-1.5 list-disc space-y-0.5 pr-4 text-[12.5px] text-cdanger/90">
            <li>شرکت‌کنندگان و مهمانان این رویداد حذف می‌شوند</li>
            <li>یادآوری‌های پیامکی در صف متوقف می‌شوند</li>
            <li>سوابق پیامک ارسال‌شده به‌عنوان سابقهٔ مالی سازمان حفظ می‌شود</li>
            <li>اگر رویداد تکراری است، نمونه‌های آیندهٔ تنظیم‌شده هم حذف می‌شوند</li>
          </ul>
        </div>
      </div>

      <Field label={`برای تأیید، عنوان رویداد را تایپ کنید: «${meeting.title}»`}>
        <AdminInput
          value={confirmText}
          onChange={(e) => setConfirmText(e.target.value)}
          placeholder={meeting.title}
        />
      </Field>

      <div className="mt-5 flex justify-end gap-2">
        <AdminButton onClick={onClose}>انصراف</AdminButton>
        <AdminButton
          tone="danger"
          busy={busy}
          disabled={!matched}
          onClick={() => void submit()}
          title={matched ? "حذف دائمی" : "ابتدا عنوان را دقیقاً تایپ کنید"}
        >
          <Trash2 size={14} />
          حذف دائمی
        </AdminButton>
      </div>
    </AdminDialog>
  );
}
