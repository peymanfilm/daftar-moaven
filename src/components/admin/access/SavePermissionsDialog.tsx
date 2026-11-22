"use client";

// دیالوگ ذخیرهٔ تغییر مجوزهای نقش — جداشده از RolesPane (حرکت صرف کد؛ بدون تغییر رفتار)

import { useState } from "react";
import { toast } from "sonner";
import { errorMessage } from "@/lib/api";
import { toFaDigits as toFa } from "@/lib/digits";
import { patchRolePermissions, type AccessOverview } from "@/lib/admin-api";
import { AdminButton, AdminDialog, AdminTextarea } from "../ui";

export function SavePermissionsDialog({
  role,
  changes,
  overview,
  onClose,
  onDone,
}: {
  role: string;
  changes: { permissionId: string; enabled: boolean; title: string; before: boolean }[];
  overview: AccessOverview;
  onClose: () => void;
  onDone: () => void;
}) {
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const affected = overview.affectedCounts[role] ?? 0;

  const submit = async () => {
    if (reason.trim().length < 3) return toast.error("دلیل تغییر را بنویسید");
    setBusy(true);
    try {
      const r = await patchRolePermissions(
        role,
        changes.map((c) => ({ permissionId: c.permissionId, enabled: c.enabled })),
        overview.version,
        reason.trim(),
      );
      toast.success(
        `${toFa(r.applied)} تغییر مجوز برای ${overview.roles.find((x) => x.role === role)?.label} ذخیره شد` +
          ` — ${toFa(affected)} کاربر تحت تأثیر`,
      );
      onDone();
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <AdminDialog
      open
      onClose={onClose}
      title="ذخیرهٔ تغییر مجوزها"
      subtitle={overview.roles.find((x) => x.role === role)?.label}
      footer={
        <div className="flex w-full gap-2">
          <AdminButton tone="ghost" onClick={onClose} className="flex-1">
            انصراف
          </AdminButton>
          <AdminButton tone="primary" busy={busy} onClick={submit} className="flex-[2]">
            تأیید و ذخیره
          </AdminButton>
        </div>
      }
    >
      <div className="space-y-3">
        <div className="rounded-xl border border-cborder bg-ccard2 p-3">
          <p className="mb-2 text-[12.5px] font-black text-csoft">تفاوت تنظیمات قبلی و جدید</p>
          <ul className="space-y-1.5 text-[12.5px] font-bold text-ctext">
            {changes.map((c) => (
              <li key={c.permissionId}>
                {c.title}: <span className="text-cmuted">{c.before ? "فعال" : "غیرفعال"}</span> ←{" "}
                <span className={c.enabled ? "text-csuccess" : "text-cdanger"}>{c.enabled ? "فعال" : "غیرفعال"}</span>
              </li>
            ))}
          </ul>
          <p className="num mt-2 font-semibold text-cmuted">
            تعداد کاربران تحت تأثیر: {toFa(affected)} کاربر فعال با نقش «{overview.roles.find((x) => x.role === role)?.label}»
          </p>
        </div>
        <div>
          <p className="mb-1 text-[12.5px] font-bold text-csoft">دلیل تغییر (الزامی — در تاریخچه ثبت می‌شود)</p>
          <AdminTextarea
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            rows={2}
            placeholder="مثال: محدودسازی موقت ویرایش رویداد تا پایان ممیزی"
          />
        </div>
      </div>
    </AdminDialog>
  );
}
