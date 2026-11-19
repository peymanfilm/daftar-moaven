"use client";

// ============================================================================
// تب «کنترل دسترسی» — مدیریت داینامیک نقش کاربران و مجوزهای نقش‌ها (فقط معاون)
//
// سه پانل: کاربران و نقش‌ها | نقش‌ها و مجوزها | تاریخچهٔ تغییرات
// منبع حقیقت: policy engine سرور (/api/access/*) — این رابط فقط نمایش و ارسال است؛
// هیچ تغییری بدون تأیید صریح و ثبت «دلیل» ذخیره نمی‌شود و مجوزهای قفل‌شده
// در UI هم غیرفعال با دلیل فارسی نمایش داده می‌شوند (سقف اختیارات قابل افزایش نیست).
// ============================================================================

import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import {
  ShieldCheck,
  Users,
  KeyRound,
  History,
  Search,
  X,
  RefreshCw,
  UserRound,
  Crown,
  Briefcase,
  Building2,
  CheckCircle2,
  Plus,
  Minus,
  Lock,
  CalendarDays,
  ClipboardList,
  MessageSquare,
  Clock,
  Settings2,
  Car,
  ChevronDown,
  SlidersHorizontal,
  RotateCcw,
  Layers,
} from "lucide-react";
import type { ServerUser } from "@/lib/endpoints";
import { errorMessage } from "@/lib/api";
import { fmtStamp } from "@/lib/format";
import { toFaDigits as toFa } from "@/lib/digits";
import {
  fetchAccessOverview,
  fetchAccessUsers,
  fetchAccessAudit,
  fetchEffective,
  patchRolePermissions,
  patchUserPermissions,
  assignUserRole,
  type AccessOverview,
  type AccessUserRow,
  type AccessAuditRow,
  type EffectiveAccess,
  type EffectivePermissionState,
} from "@/lib/admin-api";
import {
  AdminButton,
  AdminCard,
  AdminDialog,
  AdminInput,
  AdminSelect,
  AdminTextarea,
  Badge,
  EmptyState,
} from "../ui";
import { hasAnyPerm } from "@/lib/menu-registry";

type PaneKey = "users" | "roles" | "audit";

/** پان فعال از URL خوانده می‌شود — پیوند عمیق (قاعدهٔ deep-linking) */
function readPaneFromUrl(): PaneKey {
  try {
    const p = new URLSearchParams(window.location.search).get("pane");
    if (p === "users" || p === "roles" || p === "audit") return p;
  } catch {
    /* محیط بدون window */
  }
  return "users";
}

const ROLE_EFFECT_HINT: Record<string, string> = {
  boss: "دید سازمانی کامل؛ ثبت و مدیریت رویداد/تکلیف برای همه؛ تصمیم تمدید؛ مدیریت دسترسی.",
  secretary: "دید سازمانی کامل؛ ثبت و مدیریت رویداد/تکلیف برای همه؛ بدون اختیار تأیید/رد تمدید.",
  director: "فقط کار خودش: رویدادهای مرتبط با خود، تکالیف اختصاص‌یافته به خود و پاسخ خودش.",
};

/**
 * شناسنامهٔ هر نقش — آیکون + جفت‌رنگ اختصاصی (رنگ معنادار نقش، نه تزئینی).
 * قاعدهٔ اسکیل «Color Only»: رنگ هرگز به‌تنهایی معنا نمی‌دهد — آیکون و متن
 * همیشه همراه رنگ می‌آیند (Crown/Briefcase/Building2 + برچسب فارسی).
 */
const ROLE_META: Record<string, { label: string; icon: React.ElementType; color: string; soft: string }> = {
  boss: {
    label: "معاون (رئیس)",
    icon: Crown,
    color: "var(--primary)",
    soft: "var(--primary-soft)",
  },
  secretary: {
    label: "مسئول دفتر",
    icon: Briefcase,
    color: "var(--indigo)",
    soft: "color-mix(in srgb, var(--indigo) 14%, transparent)",
  },
  director: {
    label: "مدیرکل",
    icon: Building2,
    color: "var(--success)",
    soft: "color-mix(in srgb, var(--success) 14%, transparent)",
  },
};

/**
 * آیکون معنادار هر گروه مجوز — برای اسکن سریع.
 * آیکون همیشه همراه عنوان فارسی می‌آید (رنگ و شکل هرگز تنها حامل معنا نیست).
 */
const GROUP_ICON: Record<string, React.ElementType> = {
  meetings: CalendarDays,
  assignments: ClipboardList,
  responses: MessageSquare,
  extensions: Clock,
  users: Users,
  settings: Settings2,
  missions: Car,
  access: KeyRound,
};

type PermState = AccessOverview["matrix"][string][string];

/**
 * سوییچ تخت — هدف لمسی ۴۴×۴۴ و نام دسترس‌پذیری شامل عنوان مجوز.
 * حالت‌ها: روشن (primary)، خاموش (muted)، حفاظت‌شده (primary کم‌رنگ).
 */
function Switch({
  on,
  disabled,
  locked,
  onChange,
  label,
}: {
  on: boolean;
  disabled?: boolean;
  locked?: boolean;
  onChange: () => void;
  label?: string;
}) {
  const stateText = locked ? "حفاظت‌شده — قابل تغییر نیست" : on ? "فعال" : "غیرفعال";
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onChange}
      role="switch"
      aria-checked={on}
      aria-label={label ? `${label} — ${stateText}` : stateText}
      className={
        "relative flex h-11 w-11 shrink-0 items-center justify-center rounded-lg outline-none transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cprimary " +
        (disabled ? "cursor-not-allowed" : "cursor-pointer")
      }
    >
      <span
        className={
          "relative flex h-5 w-9 items-center rounded-full border transition-colors " +
          (on
            ? locked
              ? "border-cprimary/30 bg-cprimary/30"
              : "border-cprimary bg-cprimary"
            : "border-cborder bg-cmuted/20")
        }
      >
        <span
          className={
            "absolute top-1/2 h-3.5 w-3.5 -translate-y-1/2 rounded-full transition-all " +
            (on ? "right-4 bg-white" : "right-0.5 bg-cmuted")
          }
        />
      </span>
    </button>
  );
}

/** برچسب وضعیت مجوز — متن + آیکون همیشه همراه رنگ */
function PermBadge({ state }: { state: PermState }) {
  if (state.kind === "locked_on") {
    return (
      <span className="inline-flex items-center gap-1 rounded-md bg-cprimary-soft px-1.5 py-0.5 text-[11px] font-black text-cprimary">
        <Lock size={10} aria-hidden />
        حفاظت‌شده
      </span>
    );
  }
  if (state.kind === "locked_off") {
    return (
      <span className="inline-flex items-center gap-1 rounded-md bg-cdanger/12 px-1.5 py-0.5 text-[11px] font-black text-cdanger">
        <Lock size={10} aria-hidden />
        غیرمجاز
      </span>
    );
  }
  if (state.effective) {
    return (
      <span className="inline-flex items-center gap-1 rounded-md bg-csuccess/12 px-1.5 py-0.5 text-[11px] font-black text-csuccess">
        <CheckCircle2 size={10} aria-hidden />
        فعال
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-md bg-cmuted/15 px-1.5 py-0.5 text-[11px] font-bold text-cmuted">
      <Minus size={10} aria-hidden />
      خاموش
    </span>
  );
}

/** کاشی متریک کوچک در شناسنامهٔ نقش */
function Metric({
  label,
  value,
  tone,
}: {
  label: string;
  value: string;
  tone: "success" | "muted" | "primary";
}) {
  const tones = {
    success: "text-csuccess",
    muted: "text-cmuted",
    primary: "text-cprimary",
  } as const;
  return (
    <div className="rounded-xl border border-cborder bg-ccard px-2.5 py-2">
      <p className={"num text-[16px] font-black leading-tight " + tones[tone]}>{value}</p>
      <p className="mt-0.5 text-[10.5px] font-bold text-cmuted">{label}</p>
    </div>
  );
}

// ─────────────────────────── دسترسی مؤثر (مشترک) ───────────────────────────

function EffectiveView({ data }: { data: EffectiveAccess }) {
  const groups = useMemo(() => {
    const m = new Map<string, typeof data.permissions>();
    for (const p of data.permissions) {
      if (!m.has(p.group)) m.set(p.group, []);
      m.get(p.group)!.push(p);
    }
    return [...m.entries()];
  }, [data]);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-cborder bg-ccard2 px-3 py-2.5">
        <span className="text-[13px] font-bold text-csoft">نقش فعال:</span>
        {data.roleLabel ? (
          <Badge tone="primary">{data.roleLabel}</Badge>
        ) : (
          <Badge tone="warn">بدون نقش فعال</Badge>
        )}
        <span className="text-[12px] font-semibold text-cmuted">({data.user.roleTitle})</span>
      </div>

      {data.permissions.length === 0 ? (
        <p className="rounded-xl border border-cborder bg-ccard2 px-3 py-4 text-center text-[13px] font-semibold text-cmuted">
          این کاربر مجوز سازمانی فعالی ندارد.
        </p>
      ) : (
        <div className="grid gap-3 md:grid-cols-2 md:items-start">
          {groups.map(([group, perms]) => (
            <div key={group} className="rounded-xl border border-cborder bg-ccard2 p-3">
              <p className="mb-2 text-[12.5px] font-black text-csoft">{group}</p>
              <ul className="space-y-1.5">
                {perms.map((p) => (
                  <li key={p.id} className="flex flex-wrap items-baseline gap-x-2 text-[12.5px]">
                    <span className="font-bold text-ctext">{p.title}</span>
                    <span className="font-semibold text-cmuted">— دامنه: {p.domainLabel}</span>
                    {p.lockedOn && <Badge tone="primary">حفاظت‌شده</Badge>}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}

      {data.constraints.length > 0 && (
        <div className="rounded-xl border border-cwarn/30 bg-cwarn/8 p-3">
          <p className="mb-1.5 text-[12.5px] font-black text-cwarn">محدودیت‌های مهم</p>
          <ul className="list-inside list-disc space-y-1 text-[12px] font-semibold leading-5 text-csoft">
            {data.constraints.map((c, i) => (
              <li key={i}>{c}</li>
            ))}
          </ul>
        </div>
      )}

      <div className="rounded-xl border border-cborder bg-ccard2 p-3">
        <p className="mb-1.5 text-[12.5px] font-black text-cmuted">قابلیت‌های هنوز پیاده‌سازی‌نشده</p>
        <ul className="list-inside list-disc space-y-1 text-[11.5px] font-semibold leading-5 text-cmuted">
          {data.pending.map((c, i) => (
            <li key={i}>{c}</li>
          ))}
        </ul>
      </div>
    </div>
  );
}

/** دیالوگ دسترسی مؤثر — در تب کنترل دسترسی و در «دسترسی‌های من» AdminShell استفاده می‌شود */
export function EffectiveDialog({ userId, name, onClose }: { userId?: string; name: string; onClose: () => void }) {
  const [data, setData] = useState<EffectiveAccess | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    void (async () => {
      try {
        const d = await fetchEffective(userId);
        if (alive) setData(d);
      } catch (e) {
        if (alive) setError(errorMessage(e));
      }
    })();
    return () => {
      alive = false;
    };
  }, [userId]);

  return (
    <AdminDialog open onClose={onClose} title={`دسترسی مؤثر — ${name}`} subtitle="خروجی مستقیم policy engine سرور" wide>
      {error ? (
        <p className="rounded-xl border border-cdanger/30 bg-cdanger/10 px-3 py-4 text-center text-[13px] font-bold text-cdanger">
          {error}
        </p>
      ) : data ? (
        <EffectiveView data={data} />
      ) : (
        <p className="py-8 text-center text-[13px] font-bold text-cmuted">در حال بارگذاری…</p>
      )}
    </AdminDialog>
  );
}

// ─────────────────────────── ویرایشگر اورراید کاربر ───────────────────────────

/**
 * دیالوگ اعطا/سلب مجوز برای «کاربر خاص» — اورراید مقدم بر مجوز نقش ثبت می‌شود.
 * هر سوییچ: مؤثر فعلی (اورراید اگر هست، وگرنه نقش)؛ بازگشت به مجوز نقش با
 * بردن سوییچ به همان مقدارِ نقش انجام می‌شود (اورراید حذف می‌شود). ذخیره با
 * دلیل الزامی + نسخهٔ انتظاری و ابطال نشست‌های کاربر هدف.
 */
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

function UsersPane({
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

function SavePermissionsDialog({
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

function RolesPane({ overview, onChanged }: { overview: AccessOverview; onChanged: () => void }) {
  const [role, setRole] = useState(overview.roles[0]?.role ?? "boss");
  const [staged, setStaged] = useState<Map<string, boolean>>(new Map());
  const [saveOpen, setSaveOpen] = useState(false);
  const [permQuery, setPermQuery] = useState("");
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());

  const roleDefs = overview.roles.find((x) => x.role === role);

  /** گروه‌ها به ترتیب کاتالوگ سیاست */
  const grouped = useMemo(() => {
    const order = new Map(overview.groups.map((g) => [g.key, g.order]));
    const m = new Map<string, typeof overview.permissions>();
    for (const p of overview.permissions) {
      if (!m.has(p.group)) m.set(p.group, []);
      m.get(p.group)!.push(p);
    }
    return [...m.entries()]
      .map(([key, perms]) => ({
        key,
        title: overview.groups.find((g) => g.key === key)?.title ?? perms[0]?.groupTitle ?? key,
        order: order.get(key) ?? 99,
        perms,
      }))
      .sort((a, b) => a.order - b.order);
  }, [overview]);

  // فیلتر متنی مجوزها روی عنوان و شرح — سمت کلاینت، کاتالوگ کوچک است
  const filteredGrouped = useMemo(() => {
    const q = permQuery.trim();
    if (!q) return grouped;
    return grouped
      .map((g) => ({
        ...g,
        perms: g.perms.filter((p) => p.title.includes(q) || p.description.includes(q)),
      }))
      .filter((g) => g.perms.length > 0);
  }, [grouped, permQuery]);

  /** با جست‌وجوی فعال، همهٔ گروه‌های دارای نتیجه باز نمایش داده می‌شوند */
  const isSearching = permQuery.trim().length > 0;

  const stateOf = useCallback(
    (permissionId: string): PermState | null => {
      const base = overview.matrix[role]?.[permissionId];
      if (!base) return null;
      if (staged.has(permissionId)) return { ...base, effective: staged.get(permissionId)! };
      return base;
    },
    [overview, role, staged],
  );

  const toggle = (permissionId: string, current: boolean) => {
    const next = new Map(staged);
    const base = overview.matrix[role]?.[permissionId];
    // بازگشت به وضعیت ذخیره‌شده = حذف از تغییرهای در انتظار
    if (base && base.effective === !current) next.delete(permissionId);
    else next.set(permissionId, !current);
    setStaged(next);
  };

  /** عملیات دسته‌ای گروه — فقط مجوزهای قابل‌تغییر */
  const setGroupAll = (perms: typeof overview.permissions, enabled: boolean) => {
    const next = new Map(staged);
    for (const p of perms) {
      const base = overview.matrix[role]?.[p.id];
      if (!base) continue;
      if (base.kind === "locked_on" || base.kind === "locked_off") continue;
      if (base.effective === enabled) next.delete(p.id);
      else next.set(p.id, enabled);
    }
    setStaged(next);
  };

  const toggleGroupOpen = (key: string) => {
    const next = new Set(collapsed);
    if (next.has(key)) next.delete(key);
    else next.add(key);
    setCollapsed(next);
  };

  const changeList = [...staged.entries()].map(([permissionId, enabled]) => ({
    permissionId,
    enabled,
    title: overview.permissions.find((p) => p.id === permissionId)?.title ?? permissionId,
    before: overview.matrix[role]?.[permissionId]?.effective ?? false,
  }));

  // ── سنجه‌های نقش فعال ──
  const perms = overview.permissions;
  const onCount = perms.filter((p) => stateOf(p.id)?.effective).length;
  const offCount = perms.length - onCount;
  const protCount = perms.filter((p) => {
    const st = stateOf(p.id);
    return st?.kind === "locked_on" || st?.kind === "locked_off";
  }).length;
  const pct = perms.length ? Math.round((onCount / perms.length) * 100) : 0;
  const meta = ROLE_META[role];
  const RoleIcon = meta?.icon ?? UserRound;
  const roleColor = meta?.color ?? "var(--text-soft)";
  const roleSoft = meta?.soft ?? "color-mix(in srgb, var(--text-soft) 12%, transparent)";

  /** پرش نرم به گروه مجوز */
  const jumpToGroup = (key: string) => {
    const el = document.getElementById(`perm-group-${key}`);
    if (!el) return;
    if (collapsed.has(key) && !isSearching) toggleGroupOpen(key);
    requestAnimationFrame(() => el.scrollIntoView({ behavior: "smooth", block: "start" }));
  };

  return (
    <div className="space-y-3">
      {/* ─── تولبار: انتخاب نقش + شمار تغییرها + ذخیره (یک ردیف، بدون تکرار سربرگ) ─── */}
      <div className="flex flex-col gap-3 rounded-2xl border border-cborder bg-ccard p-4 sm:flex-row sm:items-center">
        <div className="flex flex-1 flex-wrap gap-1 rounded-xl bg-ccard2 p-1" role="group" aria-label="انتخاب نقش">
          {overview.roles.map((r) => {
            const on = role === r.role;
            const rm = ROLE_META[r.role];
            const Icon = rm?.icon ?? UserRound;
            const cnt = perms.filter((p) => overview.matrix[r.role]?.[p.id]?.effective).length;
            return (
              <button
                key={r.role}
                type="button"
                aria-pressed={on}
                onClick={() => {
                  setRole(r.role);
                  setStaged(new Map());
                }}
                className={
                  "flex min-h-11 flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-lg px-3 text-sm font-bold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-cprimary " +
                  (on ? "bg-ccard text-cprimary" : "text-csoft hover:text-ctext")
                }
              >
                <Icon size={14} aria-hidden />
                {r.label}
                <span
                  className={
                    "num rounded px-1 text-[10.5px] font-black " +
                    (on ? "bg-cprimary-soft text-cprimary" : "bg-ccard text-cmuted")
                  }
                >
                  {toFa(cnt)}
                </span>
              </button>
            );
          })}
        </div>
        <div className="flex items-center gap-1.5">
          {changeList.length > 0 && (
            <button
              type="button"
              onClick={() => setStaged(new Map())}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl px-2.5 text-[12px] font-bold text-csoft transition-colors hover:text-cdanger focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cprimary"
            >
              <RotateCcw size={13} aria-hidden />
              بازگرداندن
            </button>
          )}
          <button
            type="button"
            disabled={changeList.length === 0}
            onClick={() => setSaveOpen(true)}
            className={
              "inline-flex min-h-[40px] items-center gap-1.5 rounded-xl px-3 text-[12.5px] font-black transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cprimary " +
              (changeList.length > 0
                ? "bg-cprimary text-white hover:opacity-90"
                : "cursor-not-allowed bg-ccard2 text-cmuted")
            }
          >
            ذخیره
            <span className="num rounded bg-white/20 px-1.5 text-[11px] font-black">
              {toFa(changeList.length)}
            </span>
          </button>
        </div>
      </div>


      {/* ─── بدنهٔ دو ستونی: شناسنامه (چسبان) + مجوزها ─── */}
      <div className="flex flex-col gap-3 xl:grid xl:grid-cols-[300px_minmax(0,1fr)] xl:items-start">
        {/* ستون کنار (چسبان) — شناسنامهٔ نقش + تغییرهای در انتظار */}
        <div className="order-2 space-y-2.5 xl:sticky xl:top-3 xl:col-start-1 xl:row-start-1">
          <section className="rounded-2xl border border-cborder bg-ccard p-5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[12px] font-black text-csoft">شناسنامهٔ نقش</p>
              <span className="num inline-flex items-center gap-1 rounded-md bg-ccard2 px-1.5 py-0.5 text-[10.5px] font-bold text-cmuted">
                <Users size={10} aria-hidden />
                {toFa(roleDefs?.userCount ?? 0)} کاربر
              </span>
            </div>

            <div className="mt-2 flex items-center gap-2">
              <div className="h-1.5 flex-1 rounded-full bg-cmuted/15">
                <div
                  className="h-full rounded-full transition-all"
                  style={{ width: `${Math.max(pct, 1)}%`, background: roleColor }}
                />
              </div>
              <span className="num shrink-0 text-[11px] font-black text-csoft">{toFa(pct)}٪ پوشش</span>
            </div>

            <div className="mt-2 grid grid-cols-3 gap-1.5">
              <Metric label="فعال" value={toFa(onCount)} tone="success" />
              <Metric label="خاموش" value={toFa(offCount)} tone="muted" />
              <Metric label="حفاظت‌شده" value={toFa(protCount)} tone="primary" />
            </div>

            {ROLE_EFFECT_HINT[role] && (
              <p className="mt-2 rounded-xl bg-ccard2 px-2.5 py-2 text-[11px] font-semibold leading-5 text-csoft">
                {ROLE_EFFECT_HINT[role]}
              </p>
            )}

            <p className="mt-2 flex items-start gap-1.5 text-[10.5px] font-semibold leading-5 text-cmuted">
              <Lock size={10} className="mt-1 shrink-0" aria-hidden />
              مجوزهای قفل‌دار حفاظت کنسول معاون‌اند و خاموش‌نشدنی؛ سقف اختیارات مصوب افزایش نمی‌یابد.
            </p>
          </section>

          {changeList.length > 0 ? (
            <section className="rounded-2xl border border-cwarn/45 bg-cwarn/8 p-3">
              <div className="flex items-center justify-between gap-2">
                <p className="flex items-center gap-1.5 text-[12px] font-black text-cwarn">
                  <Layers size={13} aria-hidden />
                  <span className="num">{toFa(changeList.length)}</span> تغییر ذخیره‌نشده
                </p>
                <button
                  type="button"
                  onClick={() => setStaged(new Map())}
                  className="inline-flex items-center gap-1 rounded-lg px-1.5 py-1 text-[11px] font-bold text-cwarn transition-colors hover:bg-cwarn/15 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cprimary"
                >
                  <X size={11} aria-hidden />
                  لغو همه
                </button>
              </div>
              <ul className="slim-scroll mt-2 max-h-[36dvh] space-y-1 overflow-y-auto">
                {changeList.map((c) => (
                  <li
                    key={c.permissionId}
                    className="flex items-start gap-1.5 rounded-lg bg-ccard px-2 py-1.5 text-[11.5px]"
                  >
                    {c.enabled ? (
                      <Plus size={11} className="mt-0.5 shrink-0 text-csuccess" aria-hidden />
                    ) : (
                      <Minus size={11} className="mt-0.5 shrink-0 text-cdanger" aria-hidden />
                    )}
                    <span className="min-w-0 flex-1 font-bold text-ctext" title={c.title}>
                      {c.title}
                    </span>
                    <span
                      className={
                        "shrink-0 text-[10.5px] font-black " + (c.enabled ? "text-csuccess" : "text-cdanger")
                      }
                    >
                      {c.enabled ? "اعطا" : "سلب"}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          ) : (
            <p className="rounded-2xl border border-dashed border-cborder px-3 py-3 text-center text-[11px] font-semibold leading-5 text-cmuted">
              هیچ تغییری در انتظار ذخیره نیست.
            </p>
          )}
        </div>

        {/* ستون اصلی — جست‌وجو، پرش گروهی و آکاردئون مجوزها */}
        <div className="order-1 min-w-0 space-y-3 xl:col-start-2 xl:row-start-1">
          <div className="relative">
            <Search
              size={14}
              className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-cmuted"
              aria-hidden
            />
            <AdminInput
              value={permQuery}
              onChange={(e) => {
                const v = e.target.value;
                setPermQuery(v);
                // آغاز جست‌وجو، همهٔ گروه‌ها را باز می‌کند تا نتیجه همان‌جا دیده شود
                if (v.trim()) setCollapsed(new Set());
              }}
              placeholder="جست‌وجوی مجوز — عنوان یا شرح…"
              aria-label="جست‌وجو در مجوزها"
              className="pr-9"
            />
            {permQuery && (
              <button
                type="button"
                onClick={() => setPermQuery("")}
                aria-label="پاک‌کردن جست‌وجو"
                className="absolute left-2 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-lg text-cmuted transition-colors hover:bg-ccard2 hover:text-ctext focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cprimary"
              >
                <X size={13} aria-hidden />
              </button>
            )}
          </div>

          {!isSearching && (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="inline-flex items-center gap-1 text-[11px] font-bold text-cmuted">
                <SlidersHorizontal size={11} aria-hidden />
                پرش:
              </span>
              {grouped.map((g) => {
                const Icon = GROUP_ICON[g.key];
                const gOn = g.perms.filter((p) => stateOf(p.id)?.effective).length;
                return (
                  <button
                    key={g.key}
                    type="button"
                    onClick={() => jumpToGroup(g.key)}
                    className="inline-flex min-h-[30px] items-center gap-1 rounded-lg border border-cborder bg-ccard px-2 text-[11.5px] font-bold text-csoft transition-colors hover:border-cprimary/40 hover:text-cprimary focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cprimary"
                  >
                    {Icon && <Icon size={11} aria-hidden />}
                    {g.title}
                    <span className="num text-[10px] font-black text-cmuted">
                      {toFa(gOn)}/{toFa(g.perms.length)}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {filteredGrouped.length === 0 ? (
            <EmptyState
              icon={<Search size={22} />}
              title="موردی یافت نشد"
              hint="هیچ مجوزی با این عبارت یافت نشد؛ عبارت کوتاه‌تری را امتحان کنید."
            />
          ) : (
            <div className="space-y-2">
              {filteredGrouped.map((g) => {
                const open = !collapsed.has(g.key);
                const gOn = g.perms.filter((p) => stateOf(p.id)?.effective).length;
                const gPct = g.perms.length ? Math.round((gOn / g.perms.length) * 100) : 0;
                const GroupIcon = GROUP_ICON[g.key] ?? SlidersHorizontal;
                const allOn = gOn === g.perms.length;
                return (
                  <section
                    key={g.key}
                    id={`perm-group-${g.key}`}
                    className="scroll-mt-3 overflow-hidden rounded-2xl border border-cborder bg-ccard"
                  >
                    <header className="flex flex-wrap items-center gap-2 border-b border-cborder bg-ccard2/60 px-4 py-3">
                      <button
                        type="button"
                        onClick={() => toggleGroupOpen(g.key)}
                        aria-expanded={open}
                        className="flex min-h-11 min-w-[150px] flex-1 items-center gap-3 rounded-lg px-1 text-right focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-cprimary"
                      >
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-ccard text-cprimary">
                          <GroupIcon size={17} aria-hidden />
                        </span>
                        <span className="min-w-0 flex-1 text-sm font-bold text-ctext">
                          {g.title}
                        </span>
                        <span className="num inline-flex shrink-0 items-center rounded bg-ccard px-1.5 py-0.5 text-[10px] font-black text-csoft">
                          {toFa(gOn)}/{toFa(g.perms.length)}
                        </span>
                        <ChevronDown
                          size={13}
                          className={"shrink-0 text-cmuted transition-transform " + (open ? "rotate-180" : "")}
                          aria-hidden
                        />
                      </button>
                      <div className="flex shrink-0 items-center gap-1">
                        <button
                          type="button"
                          onClick={() => setGroupAll(g.perms, true)}
                          disabled={allOn}
                          aria-label={`فعال‌کردن همهٔ مجوزهای ${g.title}`}
                          className="inline-flex h-7 min-w-[42px] shrink-0 items-center justify-center gap-0.5 rounded-md border border-cborder bg-ccard text-[10.5px] font-black text-csuccess transition-colors hover:border-csuccess/40 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cprimary disabled:cursor-not-allowed disabled:opacity-40"
                        >
                          <Plus size={9} aria-hidden />
                          همه
                        </button>
                        <button
                          type="button"
                          onClick={() => setGroupAll(g.perms, false)}
                          disabled={gOn === 0}
                          aria-label={`غیرفعال‌کردن همهٔ مجوزهای ${g.title}`}
                          className="inline-flex h-7 min-w-[42px] shrink-0 items-center justify-center gap-0.5 rounded-md border border-cborder bg-ccard text-[10.5px] font-black text-cdanger transition-colors hover:border-cdanger/40 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cprimary disabled:cursor-not-allowed disabled:opacity-40"
                        >
                          <Minus size={9} aria-hidden />
                          هیچ
                        </button>
                      </div>
                    </header>

                    {open && (
                      <>
                        <div className="flex items-center gap-2 px-2.5 py-1">
                          <div className="h-1 flex-1 rounded-full bg-cmuted/15">
                            <div
                              className="h-full rounded-full bg-cprimary transition-all"
                              style={{ width: `${Math.max(gPct, 1)}%` }}
                            />
                          </div>
                          <span className="num shrink-0 text-[10px] font-black text-cmuted">{toFa(gPct)}٪</span>
                        </div>
                        <ul className="divide-y divide-cborder/60">
                          {g.perms.map((p) => {
                            const st = stateOf(p.id);
                            if (!st) return null;
                            const editable = st.kind === "on" || st.kind === "off";
                            const granting = staged.get(p.id) === true;
                            const stagedNow = staged.has(p.id);
                            return (
                              <li
                                key={p.id}
                                className={
                                  "flex items-center gap-3 px-4 py-3 transition-colors " +
                                  (stagedNow
                                    ? granting
                                      ? "bg-csuccess/6"
                                      : "bg-cdanger/6"
                                    : "hover:bg-ccard2/40")
                                }
                              >
                                <div className="min-w-0 flex-1">
                                  <div className="flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-0.5">
                                    <span
                                      className="text-sm font-bold text-ctext"
                                      title={p.title}
                                    >
                                      {p.title}
                                    </span>
                                    {/* برچسب فقط برای حالت‌های قفل — در ردیف‌های عادی خود سوییچ گویاست */}
                                    {!editable && <PermBadge state={st} />}
                                    {stagedNow && (
                                      <span
                                        className={
                                          "inline-flex items-center gap-0.5 rounded px-1 py-0 text-[9.5px] font-black " +
                                          (granting
                                            ? "bg-csuccess/15 text-csuccess"
                                            : "bg-cdanger/15 text-cdanger")
                                        }
                                      >
                                        {granting ? <Plus size={8} aria-hidden /> : <Minus size={8} aria-hidden />}
                                        {granting ? "در انتظار اعطا" : "در انتظار سلب"}
                                      </span>
                                    )}
                                  </div>
                                  <p className="mt-1 flex min-w-0 flex-wrap items-center gap-1 text-xs leading-5 text-cmuted">
                                    <span title={p.description}>
                                      {p.description}
                                    </span>
                                    <span className="num shrink-0 text-cmuted/70">
                                      · {st.domainLabel ?? "—"}
                                    </span>
                                    {st.kind === "locked_on" && st.reason && (
                                      <span className="inline-flex shrink-0 items-center gap-0.5 text-cprimary">
                                        <Lock size={8} aria-hidden />
                                        ثابت
                                      </span>
                                    )}
                                  </p>
                                </div>
                                <Switch
                                  on={st.effective}
                                  disabled={!editable}
                                  locked={st.kind === "locked_on"}
                                  onChange={() => toggle(p.id, st.effective)}
                                  label={p.title}
                                />
                              </li>
                            );
                          })}
                        </ul>
                      </>
                    )}
                  </section>
                );
              })}
            </div>
          )}

          <p className="rounded-2xl border border-cborder bg-ccard2 px-3.5 py-2.5 text-[11px] font-semibold leading-5 text-cmuted">
            هر تغییر پس از ذخیره با دلیل در تاریخچهٔ ممیزی ثبت می‌شود و فوراً روی همهٔ کاربران آن نقش اثر
            می‌گذارد. اعطا یا سلب برای «یک کاربر خاص» از تب «کاربران و نقش‌ها» با دکمهٔ مجوزها انجام می‌شود.
          </p>
        </div>
      </div>

      {saveOpen && (
        <SavePermissionsDialog
          role={role}
          changes={changeList}
          overview={overview}
          onClose={() => setSaveOpen(false)}
          onDone={() => {
            setSaveOpen(false);
            setStaged(new Map());
            onChanged();
          }}
        />
      )}
    </div>
  );
}

// ─────────────────────────── پانل تاریخچه ───────────────────────────

function AuditPane() {
  const [rows, setRows] = useState<AccessAuditRow[] | null>(null);
  const [total, setTotal] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [skip, setSkip] = useState(0);
  const [kind, setKind] = useState<"all" | "role_changed" | "perm">("all");

  const load = useCallback(async (s: number) => {
    try {
      const d = await fetchAccessAudit(30, s);
      setError(null);
      setRows((prev) => (s === 0 ? d.rows : [...(prev ?? []), ...d.rows]));
      setTotal(d.total);
    } catch (e) {
      setError(errorMessage(e));
    }
  }, []);

  useEffect(() => {
    const t = setTimeout(() => void load(0), 0);
    return () => clearTimeout(t);
  }, [load]);

  const actionLabel = (a: string) => (a === "role_changed" ? "تغییر نقش" : "تغییر مجوز");

  // فیلتر نوع اقدام — روی رکوردهای بارگذاری‌شده اعمال می‌شود
  const visibleRows = useMemo(
    () =>
      (rows ?? []).filter((r) =>
        kind === "all" ? true : kind === "role_changed" ? r.action === "role_changed" : r.action !== "role_changed",
      ),
    [rows, kind],
  );

  return (
    <div className="space-y-2">
      {error ? (
        <p className="rounded-xl border border-cdanger/30 bg-cdanger/10 px-3 py-4 text-center text-[13px] font-bold text-cdanger">
          {error}
        </p>
      ) : rows === null ? (
        <p className="py-8 text-center text-[13px] font-bold text-cmuted">در حال بارگذاری…</p>
      ) : rows.length === 0 ? (
        <EmptyState
          icon={<History size={22} />}
          title="هنوز تغییری ثبت نشده است"
          hint="هر تغییر نقش یا مجوز با ثبت دلیل، در همین تاریخچه ظاهر می‌شود."
        />
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="num text-[11.5px] font-semibold text-cmuted">
              {toFa(kind === "all" ? total : visibleRows.length)} رکورد ثبت‌شده — فقط‌خواندنی
            </p>
            <div
              className="flex flex-wrap gap-1.5 rounded-xl border border-cborder bg-ccard p-1"
              role="group"
              aria-label="فیلتر نوع تغییر"
            >
              {(
                [
                  ["all", "همه"],
                  ["role_changed", "تغییر نقش"],
                  ["perm", "تغییر مجوز"],
                ] as const
              ).map(([v, lbl]) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => setKind(v)}
                  aria-pressed={kind === v}
                  className={
                    "rounded-lg px-2.5 py-1.5 text-[12px] font-bold transition-colors " +
                    (kind === v ? "bg-cprimary-soft text-cprimary" : "text-csoft hover:bg-ccard2")
                  }
                >
                  {lbl}
                </button>
              ))}
            </div>
          </div>
          {visibleRows.length === 0 ? (
            <EmptyState
              icon={<History size={22} />}
              title="رکوردی با این فیلتر نیست"
              hint="از فیلتر «همه» استفاده کنید یا رکوردهای بیشتری بارگذاری کنید."
            />
          ) : (
            <ul className="grid gap-2 xl:grid-cols-2 xl:items-start">
              {visibleRows.map((r) => {
                const isRole = r.action === "role_changed";
                return (
                  <li key={r.id} className="relative overflow-hidden rounded-2xl border border-cborder bg-ccard2 px-3 py-2.5">
                    {/* نوار رنگ نوع اقدام — تمایز تغییر نقش از تغییر مجوز در یک نگاه */}
                    <span
                      aria-hidden
                      className="absolute inset-y-0 start-0 w-[3px]"
                      style={{ background: isRole ? "var(--primary)" : "color-mix(in srgb, var(--muted) 45%, transparent)" }}
                    />
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 ps-2">
                      <Badge tone={isRole ? "primary" : "neutral"}>{actionLabel(r.action)}</Badge>
                      <span className="num font-bold text-ctext">{fmtStamp(r.at)}</span>
                      <span className="text-[12px] font-semibold text-csoft">
                        توسط {r.actorName ?? "—"}
                        {r.actorRole ? ` (${r.actorRole})` : ""}
                      </span>
                    </div>
                    {/* مقدار پیشین ← مقدار جدید — چیپ‌های مقایسه‌ای با فلش جهت‌دار */}
                    <p className="mt-1.5 flex flex-wrap items-center gap-x-1.5 gap-y-1 ps-2 text-[12.5px] font-semibold text-cmuted">
                      {isRole ? (
                        <>
                          <span>کاربر:</span>
                          <span className="font-extrabold text-ctext">{r.targetUserName ?? "—"}</span>
                          <span>·</span>
                          <span className="rounded-md bg-cmuted/10 px-1.5 py-0.5 line-through decoration-cmuted/50">
                            {r.before?.role ?? "—"}
                          </span>
                          <span aria-hidden>←</span>
                          <span className="rounded-md bg-cprimary-soft px-1.5 py-0.5 font-extrabold text-cprimary">
                            {r.after?.role ?? r.targetRole ?? "—"}
                          </span>
                        </>
                      ) : (
                        <>
                          <span>نقش:</span>
                          <span className="font-extrabold text-ctext">{r.targetRole ?? "—"}</span>
                          <span>·</span>
                          <span className="font-bold text-ctext">{r.permissionTitle ?? r.permissionId ?? "—"}</span>
                          <span className="rounded-md bg-cmuted/10 px-1.5 py-0.5">
                            {r.before?.enabled ? "فعال" : "غیرفعال"}
                          </span>
                          <span aria-hidden>←</span>
                          <span
                            className={
                              "rounded-md px-1.5 py-0.5 font-extrabold " +
                              (r.after?.enabled ? "bg-csuccess/12 text-csuccess" : "bg-cdanger/10 text-cdanger")
                            }
                          >
                            {r.after?.enabled ? "فعال" : "غیرفعال"}
                          </span>
                        </>
                      )}
                    </p>
                    {r.reason && (
                      <p className="mt-1.5 ps-2 text-[11.5px] font-semibold leading-5 text-csoft">
                        <span className="rounded-md bg-ccard px-1.5 py-0.5 text-[11px] font-bold text-cmuted">دلیل</span>{" "}
                        <span className="text-cmuted">{r.reason}</span>
                      </p>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
          {rows.length < total && (
            <div className="pt-1 text-center">
              <AdminButton tone="ghost" onClick={() => {
                const next = skip + 30;
                setSkip(next);
                void load(next);
              }}>
                نمایش بیشتر
              </AdminButton>
            </div>
          )}
        </>
      )}
    </div>
  );
}

// ─────────────────────────── تب اصلی ───────────────────────────

export function AccessTab({ me }: { me: ServerUser }) {
  const [pane, setPane] = useState<PaneKey>(() => readPaneFromUrl());
  const [overview, setOverview] = useState<AccessOverview | null>(null);
  const [overviewError, setOverviewError] = useState<string | null>(null);
  const [myAccessOpen, setMyAccessOpen] = useState(false);

  // پیوند عمیق پان — وضعیت در URL بازتاب می‌یابد (بدون ورودی تاریخچه)
  const selectPane = (next: PaneKey) => {
    setPane(next);
    try {
      window.history.replaceState(null, "", `/admin?tab=access&pane=${next}`);
    } catch {
      /* محیط بدون history */
    }
  };

  const loadOverview = useCallback(async () => {
    try {
      const d = await fetchAccessOverview();
      setOverviewError(null);
      setOverview(d);
    } catch (e) {
      setOverviewError(errorMessage(e));
    }
  }, []);

  useEffect(() => {
    const t = setTimeout(() => void loadOverview(), 0);
    return () => clearTimeout(t);
  }, [loadOverview]);

  // گیت پانل — مجوزمحور (نه نقش‌محور): هر پان با مجوز خودش باز می‌شود
  const canUsers = hasAnyPerm(me.permissions, ["access.users.read"]);
  const canSetPerms = hasAnyPerm(me.permissions, ["access.users.set_permissions"]);
  const canRoles = hasAnyPerm(me.permissions, ["access.roles.read"]);
  const canAudit = hasAnyPerm(me.permissions, ["access.audit.read"]);
  if (!canUsers && !canRoles && !canAudit) {
    return (
      <AdminCard>
        <div className="p-8 text-center">
          <ShieldCheck size={28} className="mx-auto text-cmuted" />
          <p className="mt-2 text-[14px] font-extrabold text-ctext">دسترسی ندارید</p>
          <p className="mt-1 text-[12.5px] font-semibold text-cmuted">
            مدیریت نقش‌ها و مجوزها فقط برای معاون (رئیس) مجاز است.
          </p>
        </div>
      </AdminCard>
    );
  }

  const panes: { key: PaneKey; label: string; icon: React.ElementType; allowed: boolean }[] = [
    { key: "users", label: "کاربران و نقش‌ها", icon: Users, allowed: canUsers },
    { key: "roles", label: "نقش‌ها و مجوزها", icon: KeyRound, allowed: canRoles },
    { key: "audit", label: "تاریخچهٔ تغییرات", icon: History, allowed: canAudit },
  ];

  // پان فعال — اگر پان جاری دیگر مجاز نبود، اولین پان مجاز نمایش داده می‌شود
  const effectivePane: PaneKey =
    (pane === "users" && canUsers) || (pane === "roles" && canRoles) || (pane === "audit" && canAudit)
      ? pane
      : canUsers
        ? "users"
        : canRoles
          ? "roles"
          : "audit";

  return (
    <div className="space-y-4">
      {/* سربرگ امنیتی — پنل شناسنامه‌ای با سنجه‌های کلیدی سیاست */}
      <div className="overflow-hidden rounded-2xl border border-cborder bg-ccard">
        <div className="flex flex-col gap-5 p-5 sm:p-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-start gap-4">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-cprimary-soft text-cprimary">
              <ShieldCheck size={23} aria-hidden />
            </span>
            <div className="min-w-0">
              <p className="text-xs font-bold text-cprimary">مدیریت امنیت</p>
              <h1 className="mt-1 text-xl font-bold text-ctext">کنترل دسترسی</h1>
              <p className="mt-1.5 max-w-xl text-sm leading-6 text-cmuted">
                نقش‌ها و مجوزهای کاربران را مدیریت کنید و تغییرات را در تاریخچه ببینید.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 sm:ps-16 lg:ps-0">
            {overview && (
              <span className="num flex items-center gap-1.5 rounded-full border border-cborder bg-ccard2 px-2.5 py-1 text-[11.5px] font-bold text-cmuted">
                <KeyRound size={12} aria-hidden />
                سیاست نسخهٔ {toFa(overview.version)}
              </span>
            )}
            {overview && (
              <span className="num flex items-center gap-1.5 rounded-full border border-cborder bg-ccard2 px-2.5 py-1 text-[11.5px] font-bold text-cmuted">
                <Users size={12} aria-hidden />
                {toFa(overview.roles.length)} نقش ·{" "}
                {toFa(overview.roles.reduce((n, r) => n + r.userCount, 0))} کاربر
              </span>
            )}
            <AdminButton onClick={() => setMyAccessOpen(true)} className="min-h-11">
              <UserRound size={14} aria-hidden />
              دسترسی‌های من
            </AdminButton>
          </div>
        </div>
      </div>

      <div
        className="grid grid-cols-1 gap-2 sm:grid-cols-3"
        role="group"
        aria-label="بخش‌های کنترل دسترسی"
      >
        {panes.filter((p) => p.allowed).map((p) => (
          <button
            key={p.key}
            type="button"
            aria-pressed={effectivePane === p.key}
            onClick={() => selectPane(p.key)}
            className={
              "flex min-h-12 items-center gap-2 rounded-xl border px-4 text-sm font-bold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-cprimary " +
              (effectivePane === p.key
                ? "border-cprimary bg-cprimary-soft text-cprimary"
                : "border-cborder bg-ccard text-csoft hover:border-cprimary/40")
            }
          >
            <p.icon size={15} aria-hidden />
            {p.label}
          </button>
        ))}
      </div>

      {effectivePane === "users" && canUsers && (
        <UsersPane version={overview?.version ?? 1} canSetPermissions={canSetPerms} />
      )}

      {effectivePane === "roles" &&
        canRoles &&
        (overviewError ? (
          <p className="rounded-xl border border-cdanger/30 bg-cdanger/10 px-3 py-4 text-center text-[13px] font-bold text-cdanger">
            {overviewError}
          </p>
        ) : overview ? (
          <RolesPane overview={overview} onChanged={() => void loadOverview()} />
        ) : (
          <p className="py-8 text-center text-[13px] font-bold text-cmuted">در حال بارگذاری…</p>
        ))}

      {effectivePane === "audit" && canAudit && <AuditPane />}

      {myAccessOpen && <EffectiveDialog name={me.name} onClose={() => setMyAccessOpen(false)} />}
    </div>
  );
}
