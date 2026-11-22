"use client";

// پن نقش‌ها و مجوزها + دیالوگ ذخیرهٔ مجوزها — از AccessTab جدا شده (طرح تقسیم، ردیف ۲)
import { useCallback, useMemo, useState } from "react";
import {
  ChevronDown,
  Layers,
  Lock,
  Minus,
  Plus,
  RotateCcw,
  Search,
  SlidersHorizontal,
  UserRound,
  Users,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { errorMessage } from "@/lib/api";
import { toFaDigits as toFa } from "@/lib/digits";
import { patchRolePermissions, type AccessOverview } from "@/lib/admin-api";
import { AdminButton, AdminDialog, AdminInput, AdminTextarea, EmptyState } from "../ui";
import {
  GROUP_ICON,
  Metric,
  PermBadge,
  ROLE_EFFECT_HINT,
  ROLE_META,
  Switch,
  type PermState,
} from "./shared";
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

export function RolesPane({ overview, onChanged }: { overview: AccessOverview; onChanged: () => void }) {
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

