"use client";

// دیالوگ تأیید حذف کاربر تب کاربران — استخراج‌شده به‌صورت مکانیکی از UsersTab
// (state و handlers در UsersTab می‌مانند).

import type { Dispatch, SetStateAction } from "react";
import { Trash2 } from "lucide-react";
import type { ServerUser } from "@/lib/endpoints";
import { AdminButton, AdminDialog } from "../ui";

export function UsersTabDeleteDialog({
  pendingDelete,
  setPendingDelete,
  confirmDelete,
}: {
  pendingDelete: ServerUser;
  setPendingDelete: Dispatch<SetStateAction<ServerUser | null>>;
  confirmDelete: () => void;
}) {
  return (
    <AdminDialog open title="حذف کاربر" onClose={() => setPendingDelete(null)}>
      <div className="space-y-3 p-4">
        <p className="text-[14.5px] leading-6 text-csoft">
          آیا از حذف «<span className="font-extrabold text-ctext">{pendingDelete.name}</span>» مطمئن هستید؟
        </p>
        <p className="rounded-xl border border-cwarn/40 bg-cwarn/10 px-3 py-2.5 text-[13px] leading-5 text-cwarn">
          اگر این کاربر سابقهٔ سازمانی داشته باشد (رویداد، تکلیف، پیوست یا رویداد)، به‌جای حذف کامل
          <span className="font-bold"> بایگانی </span>
          می‌شود تا تاریخچه از بین نرود و بعداً قابل بازیابی باشد.
        </p>
        <div className="flex justify-end gap-2 pt-1">
          <AdminButton onClick={() => setPendingDelete(null)}>انصراف</AdminButton>
          <AdminButton tone="danger" onClick={() => void confirmDelete()}>
            <Trash2 size={14} />
            حذف کاربر
          </AdminButton>
        </div>
      </div>
    </AdminDialog>
  );
}
