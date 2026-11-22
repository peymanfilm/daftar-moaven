"use client";

// دیالوگ ویرایش مجوزهای کاربر — استخراج‌شده به‌صورت مکانیکی از UsersPane.
import { useEffect, useMemo, useState } from "react";
import { Minus, Plus } from "lucide-react";
import { toast } from "sonner";
import { errorMessage } from "@/lib/api";
import { toFaDigits as toFa } from "@/lib/digits";
import {
  fetchEffective,
  patchUserPermissions,
  type AccessUserRow,
  type EffectiveAccess,
  type EffectivePermissionState,
} from "@/lib/admin-api";
import { AdminButton, AdminDialog, AdminTextarea, Badge } from "../ui";
import { Switch } from "./shared";

export function UserPermissionsDialog({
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
  const [data, setData] = useState<EffectiveAccess | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [staged, setStaged] = useState<Map<string, boolean>>(new Map());
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let alive = true;
    void (async () => {
      try {
        const d = await fetchEffective(user.id);
        if (alive) setData(d);
      } catch (e) {
        if (alive) setError(errorMessage(e));
      }
    })();
    return () => {
      alive = false;
    };
  }, [user.id]);

  const grouped = useMemo(() => {
    const m = new Map<string, EffectivePermissionState[]>();
    for (const st of data?.states ?? []) {
      if (!m.has(st.groupTitle)) m.set(st.groupTitle, []);
      m.get(st.groupTitle)!.push(st);
    }
    return [...m.entries()];
  }, [data]);

  const changeList = (data?.states ?? [])
    .filter((st) => staged.has(st.id) && staged.get(st.id) !== st.effective)
    .map((st) => ({ st, enabled: staged.get(st.id)! }));

  const toggle = (st: EffectivePermissionState) => {
    const next = new Map(staged);
    const cur = staged.has(st.id) ? staged.get(st.id)! : st.effective;
    const nextVal = !cur;
    // بازگشت به مقدار مؤثر فعلی = حذف از تغییرهای در انتظار
    if (nextVal === st.effective) next.delete(st.id);
    else next.set(st.id, nextVal);
    setStaged(next);
  };

  const submit = async () => {
    if (!changeList.length) return toast.error("تغییری برای ذخیره وجود ندارد");
    if (reason.trim().length < 3) return toast.error("دلیل تغییر را بنویسید");
    setBusy(true);
    try {
      const r = await patchUserPermissions(
        user.id,
        changeList.map((c) => ({ permissionId: c.st.id, enabled: c.enabled })),
        version,
        reason.trim(),
      );
      toast.success(
        `مجوزهای «${r.target.name}» ذخیره شد — ${toFa(r.applied)} اورراید جدید، ${toFa(r.cleared)} بازگشت به نقش` +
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
      title={`مجوزهای کاربر — ${user.name}`}
      subtitle="اورراید روی مجوز نقش؛ بازگشت به نقش با بردن سوییچ به مقدار نقش"
      wide
      footer={
        <div className="flex w-full gap-2">
          <AdminButton tone="ghost" onClick={onClose} className="flex-1">
            انصراف
          </AdminButton>
          <AdminButton tone="primary" busy={busy} disabled={!changeList.length} onClick={submit} className="flex-[2]">
            ذخیرهٔ اوررایدها
          </AdminButton>
        </div>
      }
    >
      {error ? (
        <p className="rounded-xl border border-cdanger/30 bg-cdanger/10 px-3 py-4 text-center text-[13px] font-bold text-cdanger">
          {error}
        </p>
      ) : !data ? (
        <p className="py-8 text-center text-[13px] font-bold text-cmuted">در حال بارگذاری…</p>
      ) : (
        <div className="space-y-3">
          {/* نوار وضعیت کاربر */}
          <div className="flex flex-wrap items-center gap-2 rounded-xl border border-cborder bg-ccard2 px-3 py-2.5">
            <Badge tone="primary">{data.roleLabel ?? "بدون نقش فعال"}</Badge>
            <span className="text-[12px] font-semibold text-cmuted">{data.user.roleTitle}</span>
            <span className="num ms-auto rounded-full bg-cmuted/12 px-2 py-0.5 text-[11.5px] font-bold text-cmuted">
              اوررایدهای فعال: {toFa(data.overrideCount)}
            </span>
          </div>

          {/* تغییرهای در انتظار */}
          {changeList.length > 0 && (
            <div className="rounded-xl border border-cwarn/45 bg-cwarn/8 px-3 py-2.5">
              <p className="num text-[12.5px] font-extrabold text-cwarn">
                {toFa(changeList.length)} تغییر در انتظار ذخیره
              </p>
              <ul className="mt-1.5 flex flex-wrap gap-1.5">
                {changeList.map(({ st, enabled }) => (
                  <li
                    key={st.id}
                    className={
                      "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11.5px] font-bold " +
                      (enabled
                        ? "border-csuccess/30 bg-csuccess/10 text-csuccess"
                        : "border-cdanger/30 bg-cdanger/10 text-cdanger")
                    }
                  >
                    {enabled ? <Plus size={11} aria-hidden /> : <Minus size={11} aria-hidden />}
                    <span className="max-w-[180px] truncate">{st.title}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* گروه‌های مجوز */}
          <div className="grid gap-3 md:grid-cols-2 md:items-start">
            {grouped.map(([groupTitle, states]) => (
              <div key={groupTitle} className="rounded-xl border border-cborder bg-ccard2 p-3">
                <p className="mb-1 text-[12.5px] font-black text-csoft">{groupTitle}</p>
                <ul className="divide-y divide-cborder/60">
                  {states.map((st) => {
                    const cur = staged.has(st.id) ? staged.get(st.id)! : st.effective;
                    const stagedNow = staged.has(st.id) && staged.get(st.id) !== st.effective;
                    const granting = cur;
                    return (
                      <li key={st.id} className="flex items-start gap-3 py-2">
                        <div className="min-w-0 flex-1">
                          <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
                            <span className="text-[13px] font-extrabold text-ctext">{st.title}</span>
                            {st.lockedOn ? (
                              <Badge tone="primary">حفاظت‌شده</Badge>
                            ) : st.override ? (
                              <Badge tone={st.override.enabled ? "success" : "danger"}>
                                {st.override.enabled ? "اورراید: اعطا" : "اورراید: سلب"}
                              </Badge>
                            ) : (
                              <Badge tone={st.baseEffective ? "success" : "neutral"}>
                                {st.baseEffective ? "از نقش" : "خاموش در نقش"}
                              </Badge>
                            )}
                            {stagedNow && (
                              <span
                                className={
                                  "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-black " +
                                  (granting ? "bg-csuccess/12 text-csuccess" : "bg-cdanger/12 text-cdanger")
                                }
                              >
                                {granting ? <Plus size={10} aria-hidden /> : <Minus size={10} aria-hidden />}
                                {granting ? "اعطا در انتظار" : "سلب در انتظار"}
                              </span>
                            )}
                          </div>
                          {st.override && (
                            <p className="mt-0.5 text-[11px] font-semibold text-cmuted">
                              دلیل اورراید: {st.override.reason}
                            </p>
                          )}
                          <p className="num mt-0.5 text-[11.5px] font-semibold text-csoft">
                            دامنه: {st.domainLabel ?? "—"}
                          </p>
                        </div>
                        <Switch
                          on={cur}
                          disabled={st.lockedOn}
                          onChange={() => toggle(st)}
                          label={st.title}
                        />
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </div>

          <p className="text-[11.5px] font-semibold leading-5 text-cmuted">
            با ذخیره، اوررایدها برای همین کاربر ثبت و همهٔ نشست‌های باز او باطل می‌شود؛ مجوزهای
            حفاظت‌شدهٔ کنسول برای نقش معاون خاموش‌نشدنی‌اند.
          </p>

          <div>
            <p className="mb-1 text-[12.5px] font-bold text-csoft">دلیل تغییر (الزامی — در تاریخچه ثبت می‌شود)</p>
            <AdminTextarea
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              rows={2}
              placeholder="مثال: اعطای ثبت تکلیف به مدیرکل برنامه‌ریزی برای دورهٔ ممیزی"
            />
          </div>
        </div>
      )}
    </AdminDialog>
  );
}
