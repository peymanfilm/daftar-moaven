"use client";

// ============================================================================
// تب «کنترل دسترسی» — مدیریت داینامیک نقش کاربران و مجوزهای نقش‌ها (فقط معاون)
//
// سه پانل: کاربران و نقش‌ها | نقش‌ها و مجوزها | تاریخچهٔ تغییرات
// منبع حقیقت: policy engine سرور (/api/access/*) — این رابط فقط نمایش و ارسال است؛
// هیچ تغییری بدون تأیید صریح و ثبت «دلیل» ذخیره نمی‌شود و مجوزهای قفل‌شده
// در UI هم غیرفعال با دلیل فارسی نمایش داده می‌شوند (سقف اختیارات قابل افزایش نیست).
// ============================================================================

import { useCallback, useEffect, useState } from "react";
import { History, KeyRound, ShieldCheck, UserRound, Users } from "lucide-react";
import type { ServerUser } from "@/lib/endpoints";
import { errorMessage } from "@/lib/api";
import { toFaDigits as toFa } from "@/lib/digits";
import { fetchAccessOverview, type AccessOverview } from "@/lib/admin-api";
import { AdminButton, AdminCard } from "../ui";
import { hasAnyPerm } from "@/lib/menu-registry";
import { AuditPane } from "../access/AuditPane";
import { RolesPane } from "../access/RolesPane";
import { UsersPane } from "../access/UsersPane";

import { EffectiveDialog } from "../access/EffectiveDialog";

export { EffectiveDialog };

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
