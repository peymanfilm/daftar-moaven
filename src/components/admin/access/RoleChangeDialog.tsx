"use client";

// دیالوگ تغییر نقش کاربر — استخراج‌شده به‌صورت مکانیکی از UsersPane.
import { useState } from "react";
import { toast } from "sonner";
import { errorMessage } from "@/lib/api";
import { toFaDigits as toFa } from "@/lib/digits";
import { assignUserRole, type AccessUserRow } from "@/lib/admin-api";
import { AdminButton, AdminDialog, AdminTextarea, Badge } from "../ui";
import { ROLE_EFFECT_HINT } from "./shared";

export function RoleChangeDialog({
  user,
  version,
  onClose,
  onDone,
}: {
  user: AccessUserRow;
  version: number;
  onClose: () => void;
  onDone: () => void;
}) {
  const [role, setRole] = useState(user.role);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const changed = role !== user.role;

  const submit = async () => {
    if (!changed) return toast.error("نقش جدید را انتخاب کنید");
    if (reason.trim().length < 3) return toast.error("دلیل تغییر را بنویسید");
    setBusy(true);
    try {
      const r = await assignUserRole(user.id, role, reason.trim());
      toast.success(
        `نقش «${user.name}» از «${r.before}» به «${r.after}» تغییر کرد` +
          (r.sessionsRevoked > 0 ? ` — ${toFa(r.sessionsRevoked)} نشست فعال او باطل شد` : ""),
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
      title={`تغییر نقش — ${user.name}`}
      subtitle={`شناسه: ${user.id}`}
      footer={
        <div className="flex w-full gap-2">
          <AdminButton tone="ghost" onClick={onClose} className="flex-1">
            انصراف
          </AdminButton>
          <AdminButton tone="primary" busy={busy} disabled={!changed} onClick={submit} className="flex-[2]">
            تأیید و ثبت تغییر
          </AdminButton>
        </div>
      }
    >
      <div className="space-y-3">
        {/* سه نقش با وضعیت دارد/ندارد */}
        <div className="rounded-xl border border-cborder bg-ccard2 p-3">
          <p className="mb-2 text-[12.5px] font-black text-csoft">وضعیت نقش‌ها</p>
          <div className="space-y-1.5">
            {(["boss", "secretary", "director"] as const).map((r) => {
              const labels = { boss: "معاون (رئیس)", secretary: "مسئول دفتر", director: "مدیرکل" };
              return (
                <label
                  key={r}
                  className="flex cursor-pointer items-center justify-between gap-2 rounded-lg border border-cborder bg-ccard px-3 py-2 text-[13px] font-bold text-ctext has-[:checked]:border-cprimary/50"
                >
                  <span className="flex items-center gap-2">
                    <input
                      type="radio"
                      name={`role-${user.id}`}
                      checked={role === r}
                      onChange={() => setRole(r)}
                      className="h-3.5 w-3.5 accent-[var(--primary)]"
                    />
                    {labels[r]}
                  </span>
                  {user.role === r ? (
                    <Badge tone="primary">نقش فعلی — دارد</Badge>
                  ) : (
                    <span className="text-[11.5px] font-semibold text-cmuted">ندارد</span>
                  )}
                </label>
              );
            })}
          </div>
          <p className="mt-2 text-[11px] font-semibold text-cmuted">
            نقش کارشناس فعلاً فعال نیست و قابل تخصیص نیست.
          </p>
        </div>

        {/* خلاصه اثر تغییر — پیش از ذخیره */}
        <div className="rounded-xl border border-cborder bg-ccard2 p-3 text-[12.5px]">
          <p className="font-black text-csoft">خلاصهٔ اثر تغییر</p>
          <p className="mt-1 font-bold text-ctext">
            نقش قبلی: <span className="text-cmuted">{user.role}</span> ← نقش جدید:{" "}
            <span className="text-cprimary">{role}</span>
          </p>
          <p className="mt-1 font-semibold leading-5 text-cmuted">
            {changed ? `اثر: ${ROLE_EFFECT_HINT[role]}` : "برای دیدن اثر، نقش جدید را انتخاب کنید."}
          </p>
          {user.role === "boss" && changed && (
            <p className="mt-1.5 font-bold text-cwarn">
              توجه: اگر این کاربر تنها معاون فعال سامانه باشد، سرور این تغییر را رد می‌کند.
            </p>
          )}
          <p className="mt-1.5 font-semibold text-cmuted">
            پس از تأیید، همهٔ نشست‌های باز این کاربر باطل و از دفعهٔ بعد با نقش تازه وارد می‌شود.
          </p>
        </div>

        <div>
          <p className="mb-1 text-[12.5px] font-bold text-csoft">دلیل تغییر (الزامی — در تاریخچه ثبت می‌شود)</p>
          <AdminTextarea
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            rows={2}
            placeholder="مثال: انتقال مسئولیت دبیرخانه به همکار جدید"
          />
        </div>
      </div>
    </AdminDialog>
  );
}
