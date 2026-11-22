"use client";

// پن نقش‌ها و مجوزها + دیالوگ ذخیرهٔ مجوزها — از AccessTab جدا شده (طرح تقسیم، ردیف ۲)

import { useCallback, useMemo, useState } from "react";
import type { AccessOverview } from "@/lib/admin-api";
import { ROLE_META, type PermState } from "./shared";
import { PermissionsMatrix } from "./PermissionsMatrix";
import { RoleSummaryPane } from "./RoleSummaryPane";
import { RolesToolbar } from "./RolesToolbar";
import { SavePermissionsDialog } from "./SavePermissionsDialog";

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
  const roleColor = meta?.color ?? "var(--text-soft)";

  /** پرش نرم به گروه مجوز */
  const jumpToGroup = (key: string) => {
    const el = document.getElementById(`perm-group-${key}`);
    if (!el) return;
    if (collapsed.has(key) && !isSearching) toggleGroupOpen(key);
    requestAnimationFrame(() => el.scrollIntoView({ behavior: "smooth", block: "start" }));
  };

  return (
    <div className="space-y-3">
      <RolesToolbar
        overview={overview}
        role={role}
        perms={perms}
        changeList={changeList}
        setRole={setRole}
        setStaged={setStaged}
        setSaveOpen={setSaveOpen}
      />

      {/* ─── بدنهٔ دو ستونی: شناسنامه (چسبان) + مجوزها ─── */}
      <div className="flex flex-col gap-3 xl:grid xl:grid-cols-[300px_minmax(0,1fr)] xl:items-start">
        <RoleSummaryPane
          role={role}
          roleDefs={roleDefs}
          pct={pct}
          roleColor={roleColor}
          onCount={onCount}
          offCount={offCount}
          protCount={protCount}
          changeList={changeList}
          setStaged={setStaged}
        />
        <PermissionsMatrix
          permQuery={permQuery}
          setPermQuery={setPermQuery}
          collapsed={collapsed}
          setCollapsed={setCollapsed}
          isSearching={isSearching}
          grouped={grouped}
          filteredGrouped={filteredGrouped}
          stateOf={stateOf}
          toggle={toggle}
          setGroupAll={setGroupAll}
          toggleGroupOpen={toggleGroupOpen}
          staged={staged}
          jumpToGroup={jumpToGroup}
        />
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
