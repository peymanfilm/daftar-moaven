"use client";

// پن کاربران و نقش‌ها + دیالوگ‌های ویرایش کاربر/نقش — از AccessTab جدا شده (طرح تقسیم، ردیف ۲)

import { useCallback, useEffect, useState } from "react";
import { Users } from "lucide-react";
import { errorMessage } from "@/lib/api";
import { fetchAccessUsers, type AccessUserRow } from "@/lib/admin-api";
import { EmptyState } from "../ui";
import { EffectiveDialog } from "./EffectiveDialog";
import { RoleChangeDialog } from "./RoleChangeDialog";
import { UserCard } from "./UserCard";
import { UserPermissionsDialog } from "./UserPermissionsDialog";
import { UsersFilterBar } from "./UsersFilterBar";

// ─────────────────────────── پانل کاربران و نقش‌ها ───────────────────────────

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
      <UsersFilterBar
        rows={rows}
        q={q}
        setQ={setQ}
        roleFilter={roleFilter}
        setRoleFilter={setRoleFilter}
        activeFilter={activeFilter}
        setActiveFilter={setActiveFilter}
        load={load}
      />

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
          {rows.map((u) => (
            <UserCard
              key={u.id}
              u={u}
              canSetPermissions={canSetPermissions}
              setChangeTarget={setChangeTarget}
              setPermTarget={setPermTarget}
              setEffectiveTarget={setEffectiveTarget}
            />
          ))}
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

