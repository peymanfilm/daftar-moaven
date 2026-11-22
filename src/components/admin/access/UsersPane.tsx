"use client";

// پن کاربران و نقش‌ها + دیالوگ‌های ویرایش کاربر/نقش — از AccessTab جدا شده (طرح تقسیم، ردیف ۲)
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  History,
  KeyRound,
  Lock,
  Minus,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  UserRound,
  Users,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { errorMessage } from "@/lib/api";
import { fmtStamp } from "@/lib/format";
import { toFaDigits as toFa } from "@/lib/digits";
import {
  assignUserRole,
  fetchAccessUsers,
  fetchEffective,
  patchUserPermissions,
  type AccessUserRow,
  type EffectiveAccess,
  type EffectivePermissionState,
} from "@/lib/admin-api";
import {
  AdminButton,
  AdminDialog,
  AdminInput,
  AdminSelect,
  AdminTextarea,
  Badge,
  EmptyState,
} from "../ui";
import { ROLE_EFFECT_HINT, ROLE_META, Switch } from "./shared";
import { EffectiveDialog } from "./EffectiveDialog";
function UserPermissionsDialog({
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

// ─────────────────────────── پانل کاربران و نقش‌ها ───────────────────────────

function RoleChangeDialog({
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

export function UsersPane({
  version,
  canSetPermissions,
}: {
  version: number;
  canSetPermissions: boolean;
}) {
  const [rows, setRows] = useState<AccessUserRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const [roleFilter, setRoleFilter] = useState("");
  const [activeFilter, setActiveFilter] = useState("");
  const [changeTarget, setChangeTarget] = useState<AccessUserRow | null>(null);
  const [effectiveTarget, setEffectiveTarget] = useState<AccessUserRow | null>(null);
  const [permTarget, setPermTarget] = useState<AccessUserRow | null>(null);

  const load = useCallback(async () => {
    try {
      const d = await fetchAccessUsers({
        q: q || undefined,
        userRole: roleFilter || undefined,
        active: activeFilter ? activeFilter === "true" : undefined,
      });
      setError(null);
      setRows(d.users);
    } catch (e) {
      setError(errorMessage(e));
    }
  }, [q, roleFilter, activeFilter]);

  // بارگذاری خارج از چرخهٔ رندر effect (قاعدهٔ set-state-in-effect) + فیلتر بی‌لرش
  useEffect(() => {
    const t = setTimeout(() => void load(), 0);
    return () => clearTimeout(t);
  }, [load]);

  return (
    <div className="space-y-4">
      {/* نوار فیلتر — پنل برچسب‌دار؛ فیلترها خودکار اعمال می‌شوند */}
      <div className="rounded-2xl border border-cborder bg-ccard p-4 sm:p-5">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
          <div><h2 className="text-base font-bold text-ctext">کاربران سازمان</h2><p className="mt-1 text-sm text-cmuted">کاربر موردنظر را پیدا کنید و دسترسی او را مدیریت کنید.</p></div>
          {rows !== null && <span className="num rounded-full bg-ccard2 px-3 py-1 text-xs font-bold text-csoft">{toFa(rows.length)} کاربر</span>}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-0 basis-full sm:basis-auto sm:min-w-[220px] sm:flex-1">
            <Search size={15} className="absolute right-3 top-1/2 -translate-y-1/2 text-cmuted" aria-hidden />
            <AdminInput
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="جست‌وجو در نام، نام کاربری یا عنوان سازمانی…"
              aria-label="جست‌وجوی کاربران"
              className="pr-9"
            />
          </div>
          <div className="min-w-[130px] flex-1 sm:max-w-44">
            <AdminSelect value={roleFilter} onChange={(e) => setRoleFilter(e.target.value)} aria-label="فیلتر نقش" className="w-full">
              <option value="">همهٔ نقش‌ها</option>
              <option value="boss">معاون (رئیس)</option>
              <option value="secretary">مسئول دفتر</option>
              <option value="director">مدیرکل</option>
            </AdminSelect>
          </div>
          <div className="min-w-[130px] flex-1 sm:max-w-40">
            <AdminSelect value={activeFilter} onChange={(e) => setActiveFilter(e.target.value)} aria-label="فیلتر وضعیت" className="w-full">
              <option value="">همهٔ وضعیت‌ها</option>
              <option value="true">فعال</option>
              <option value="false">غیرفعال</option>
            </AdminSelect>
          </div>
          <AdminButton tone="ghost" onClick={() => void load()} aria-label="نوسازی فهرست">
            <RefreshCw size={14} aria-hidden />
          </AdminButton>
          {(q || roleFilter || activeFilter) && (
            <AdminButton
              tone="ghost"
              onClick={() => {
                setQ("");
                setRoleFilter("");
                setActiveFilter("");
              }}
            >
              <X size={14} aria-hidden />
              پاک‌کردن فیلترها
            </AdminButton>
          )}
        </div>
        {/* ردیف وضعیت — شمار نتیجه + راهنمای رنگ نقش‌ها (آیکون و متن همراه رنگ) */}
      </div>

      {error ? (
        <p className="rounded-xl border border-cdanger/30 bg-cdanger/10 px-3 py-4 text-center text-[13px] font-bold text-cdanger">
          {error}
        </p>
      ) : rows === null ? (
        <p className="py-8 text-center text-[13px] font-bold text-cmuted">در حال بارگذاری…</p>
      ) : rows.length === 0 ? (
        <EmptyState
          icon={<Users size={22} />}
          title="کاربری یافت نشد"
          hint="با این فیلترها کاربری یافت نشد؛ عبارت دیگری بجویید یا فیلترها را پاک کنید."
        />
      ) : (
        /* کارت‌های کاربر — یک الگوی واحد برای همهٔ اندازه‌های صفحه؛ گرید تراکم‌دار از md */
        <ul className="grid gap-3 md:grid-cols-2 2xl:grid-cols-3">
          {rows.map((u) => {
            const meta = ROLE_META[u.role];
            const RIcon = meta?.icon ?? UserRound;
            const rc =
              meta ?? { color: "var(--text-soft)", soft: "color-mix(in srgb, var(--text-soft) 12%, transparent)" };
            return (
              <li
                key={u.id}
                className="flex flex-col rounded-2xl border border-cborder bg-ccard p-4 transition-colors hover:border-cprimary/40 sm:p-5"
              >
                <div className="flex items-start gap-3">
                  {/* کاشی حرف‌نخست با جفت‌رنگ نقش */}
                  <span
                    className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl text-lg font-bold"
                    style={{ background: rc.soft, color: rc.color }}
                    aria-hidden
                  >
                    {u.name.trim().charAt(0)}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex min-w-0 items-center gap-1.5">
                      <span className="truncate text-[14.5px] font-extrabold text-ctext">{u.name}</span>
                      {u.deleted && <Badge tone="danger">بایگانی</Badge>}
                    </div>
                    <p className="mt-0.5 truncate text-[12px] font-semibold text-cmuted">
                      {u.roleTitle}
                      {u.username && <span className="num ms-1.5 ltr">({u.username})</span>}
                    </p>
                    {/* نشان نقش + وضعیت — رنگ + آیکون + متن (قاعدهٔ Color Only) */}
                    <div className="mt-2 flex flex-wrap items-center gap-1.5">
                      <span
                        className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11.5px] font-bold"
                        style={{ background: rc.soft, color: rc.color }}
                      >
                        <RIcon size={11} aria-hidden />
                        {meta?.label ?? u.role}
                      </span>
                      <span
                        className={
                          "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11.5px] font-bold " +
                          (u.isActive ? "bg-csuccess/12 text-csuccess" : "bg-cwarn/12 text-cwarn")
                        }
                      >
                        <span
                          className={"h-1.5 w-1.5 rounded-full " + (u.isActive ? "bg-csuccess" : "bg-cwarn")}
                          aria-hidden
                        />
                        {u.isActive ? "فعال" : "غیرفعال"}
                      </span>
                      {u.overrideCount > 0 && (
                        <span className="num inline-flex items-center gap-1 rounded-full bg-cwarn/12 px-2 py-0.5 text-[11.5px] font-bold text-cwarn">
                          <Lock size={11} aria-hidden />
                          اورراید ×{toFa(u.overrideCount)}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
                {/* سابقهٔ نقش — جداشده با خط ظریف */}
                <p className="num mt-4 flex items-center gap-1.5 border-t border-cborder pt-3 text-xs text-cmuted">
                  <History size={12} className="shrink-0" aria-hidden />
                  {u.lastRoleChange
                    ? `${fmtStamp(u.lastRoleChange.at)} — ${u.lastRoleChange.actorName ?? "—"}`
                    : "سابقهٔ تغییر نقش ثبت نشده است"}
                </p>
                {/* عملیات */}
                <div className="mt-4 flex flex-wrap gap-2">
                  <AdminButton onClick={() => setChangeTarget(u)} className="min-h-11 flex-1">
                    <KeyRound size={13} aria-hidden />
                    تغییر نقش
                  </AdminButton>
                  {canSetPermissions && (
                    <AdminButton onClick={() => setPermTarget(u)} className="min-h-11 flex-1">
                      <ShieldCheck size={13} aria-hidden />
                      مجوزها
                    </AdminButton>
                  )}
                  <AdminButton tone="ghost" onClick={() => setEffectiveTarget(u)} className="min-h-11 flex-1 whitespace-nowrap">
                    <UserRound size={13} aria-hidden />
                    دسترسی مؤثر
                  </AdminButton>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {changeTarget && (
        <RoleChangeDialog
          user={changeTarget}
          version={version}
          onClose={() => setChangeTarget(null)}
          onDone={() => {
            setChangeTarget(null);
            void load();
          }}
        />
      )}
      {effectiveTarget && (
        <EffectiveDialog userId={effectiveTarget.id} name={effectiveTarget.name} onClose={() => setEffectiveTarget(null)} />
      )}
      {permTarget && (
        <UserPermissionsDialog
          user={permTarget}
          version={version}
          onClose={() => setPermTarget(null)}
          onDone={() => {
            setPermTarget(null);
            void load();
          }}
        />
      )}
    </div>
  );
}

// ─────────────────────────── پانل نقش‌ها و مجوزها ───────────────────────────

