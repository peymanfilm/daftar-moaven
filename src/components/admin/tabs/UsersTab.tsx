"use client";

// تب مدیریت کاربران — افزودن، ویرایش، تغییر نقش، تغییر رمز و غیرفعال‌سازی نرم
//
// نکتهٔ امنیتی: نام کاربری و شمارهٔ همراه فقط برای نقش‌های مدیریتی برگردانده
// می‌شود؛ این تب در دسترس همان نقش‌هاست.

import { useEffect, useMemo, useState } from "react";
import {
  Plus,
  Search,
  Trash2,
  Users as UsersIcon,
} from "lucide-react";
import { toast } from "sonner";
import {
  deleteUser,
  fetchAllUsers,
  restoreUser,
  updateUser,
} from "@/lib/admin-api";
import { errorMessage } from "@/lib/api";
import type { ServerRole, ServerUser } from "@/lib/endpoints";
import { toFa } from "@/lib/format";
import {
  AdminButton,
  AdminCard,
  AdminSelect,
  CardHeader,
  EmptyState,
  TableWrap,
  Th,
  AdminPagination,
} from "../ui";
import { ROLE_LABEL } from "../AdminShell";
import { ROLES } from "./UsersTabMeta";
import { UserFormDialog } from "./UsersTabFormDialog";
import { UserRow } from "./UsersTabRows";
import { UsersTabDeleteDialog } from "./UsersTabDeleteDialog";
import { UsersTabRoleChips } from "./UsersTabRoleChips";

export function UsersTab({ me }: { me: ServerUser }) {
  const [users, setUsers] = useState<ServerUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState<"" | ServerRole>("");
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "inactive" | "deleted">("all");
  const [editing, setEditing] = useState<ServerUser | null>(null);
  const [creating, setCreating] = useState(false);
  const [showDeleted, setShowDeleted] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<ServerUser | null>(null);
  const [page, setPage] = useState(1);
  const PAGE_SIZE = 12;

  const load = async (withDeleted = showDeleted) => {
    setLoading(true);
    try {
      setUsers(await fetchAllUsers(withDeleted));
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load(showDeleted);
  }, [showDeleted]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return users.filter((u) => {
      if (roleFilter && u.userRole !== roleFilter) return false;
      if (statusFilter === "active" && (u.isActive === false || u.deleted)) return false;
      if (statusFilter === "inactive" && (u.isActive !== false || u.deleted)) return false;
      if (statusFilter === "deleted" && !u.deleted) return false;
      if (!q) return true;
      return (
        u.name.toLowerCase().includes(q) ||
        u.roleTitle.toLowerCase().includes(q) ||
        (u.username ?? "").toLowerCase().includes(q)
      );
    });
  }, [users, query, roleFilter, statusFilter]);

  useEffect(() => {
    setPage(1);
  }, [query, roleFilter, statusFilter]);

  // اگر فیلتر «حذف‌شده» انتخاب شد، بارگذاری بایگانی‌ها الزامی است؛ و اگر
  // دکمهٔ «نمایش حذف‌شده‌ها» خاموش شود، فیلتر به «همه» برمی‌گردد تا فهرست خالی نماند.
  useEffect(() => {
    if (statusFilter === "deleted") setShowDeleted(true);
  }, [statusFilter]);

  useEffect(() => {
    if (!showDeleted && statusFilter === "deleted") setStatusFilter("all");
  }, [showDeleted, statusFilter]);

  const paginated = useMemo(() => {
    const start = (page - 1) * PAGE_SIZE;
    return filtered.slice(start, start + PAGE_SIZE);
  }, [filtered, page]);

  const toggleActive = async (u: ServerUser) => {
    try {
      if (u.isActive === false) {
        await updateUser(u.id, { isActive: true });
        toast.success("کاربر فعال شد");
      } else {
        if (u.id === me.id) {
          toast.error("نمی‌توانید حساب خودتان را غیرفعال کنید");
          return;
        }
        await updateUser(u.id, { isActive: false });
        toast.success("کاربر غیرفعال شد (فعال‌سازی دوباره ممکن است)");
      }
      await load();
    } catch (error) {
      toast.error(errorMessage(error));
    }
  };

  const confirmDelete = async () => {
    if (!pendingDelete) return;
    try {
      const res = await deleteUser(pendingDelete.id);
      toast.success(
        res.mode === "deleted"
          ? "کاربر کاملاً حذف شد"
          : `کاربر سابقه دارد؛ بایگانی شد (قابل بازیابی) — ${toFa(res.references)} مورد مرتبط`,
      );
      setPendingDelete(null);
      await load(showDeleted);
    } catch (error) {
      toast.error(errorMessage(error));
    }
  };

  const restore = async (u: ServerUser) => {
    try {
      await restoreUser(u.id);
      toast.success("کاربر بازیابی شد");
      await load(showDeleted);
    } catch (error) {
      toast.error(errorMessage(error));
    }
  };

  const activeCount = users.filter((u) => u.isActive !== false && !u.deleted).length;
  const inactiveCount = users.filter((u) => u.isActive === false && !u.deleted).length;
  const deletedCount = users.filter((u) => u.deleted).length;

  return (
    <div className="space-y-4">
      <AdminCard>
        <CardHeader
          title="کاربران سامانه"
          subtitle={`${toFa(users.length)} کاربر ثبت‌شده — ${toFa(activeCount)} فعال · ${toFa(inactiveCount)} غیرفعال${deletedCount ? ` · ${toFa(deletedCount)} حذف‌شده` : ""}`}
          action={
            <div className="flex items-center gap-2">
            <AdminButton onClick={() => setShowDeleted((v) => !v)} tone={showDeleted ? "primary" : "ghost"}>
              <Trash2 size={14} />
              {showDeleted ? "پنهان‌کردن حذف‌شده‌ها" : "نمایش حذف‌شده‌ها"}
            </AdminButton>
            <AdminButton tone="primary" onClick={() => setCreating(true)}>
              <Plus size={15} />
              کاربر جدید
            </AdminButton>
            </div>
          }
        />

        <div className="flex flex-wrap gap-3 border-b border-cborder px-4 py-3">
          <div className="flex min-w-[200px] flex-1 items-center gap-2 rounded-xl border border-cborder bg-ccard2 px-3 py-2">
            <Search size={15} className="shrink-0 text-cmuted" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="جست‌وجوی نام، عنوان یا نام کاربری..."
              className="w-full bg-transparent text-[14px] font-semibold outline-none placeholder:text-cmuted/70"
            />
          </div>
          <AdminSelect
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value as "" | ServerRole)}
            className="max-w-[180px]"
          >
            <option value="">همهٔ نقش‌ها</option>
            {ROLES.map((r) => (
              <option key={r} value={r}>
                {ROLE_LABEL[r]}
              </option>
            ))}
          </AdminSelect>
          <AdminSelect
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)}
            className="max-w-[150px]"
          >
            <option value="all">همهٔ وضعیت‌ها</option>
            <option value="active">فعال</option>
            <option value="inactive">غیرفعال</option>
            <option value="deleted">حذف‌شده</option>
          </AdminSelect>
        </div>

        <UsersTabRoleChips
          users={users}
          roleFilter={roleFilter}
          setRoleFilter={setRoleFilter}
        />

        {loading ? (
          <EmptyState icon={<UsersIcon size={20} />} title="در حال بارگذاری کاربران..." />
        ) : filtered.length === 0 ? (
          <EmptyState icon={<UsersIcon size={20} />} title="کاربری یافت نشد" hint="فیلترها را تغییر دهید" />
        ) : (
          <>
          <TableWrap>
            <thead>
              <tr>
                <Th>نام</Th>
                <Th>نقش</Th>
                <Th>عنوان سازمانی</Th>
                <Th>نام کاربری</Th>
                <Th>شماره همراه</Th>
                <Th>وضعیت</Th>
                <Th className="text-left">عملیات</Th>
              </tr>
            </thead>
            <tbody>
              {paginated.map((u) => (
                <UserRow
                  key={u.id}
                  user={u}
                  onEdit={setEditing}
                  onToggle={() => void toggleActive(u)}
                  onDelete={() => setPendingDelete(u)}
                  onRestore={() => void restore(u)}
                />
              ))}
            </tbody>
          </TableWrap>
          <AdminPagination page={page} pageSize={PAGE_SIZE} total={filtered.length} onPageChange={setPage} />
        </>)}

      </AdminCard>

      {pendingDelete && (
        <UsersTabDeleteDialog
          pendingDelete={pendingDelete}
          setPendingDelete={setPendingDelete}
          confirmDelete={confirmDelete}
        />
      )}

      {(creating || editing) && (
        <UserFormDialog
          user={editing}
          onClose={() => {
            setCreating(false);
            setEditing(null);
          }}
          onSaved={() => {
            setCreating(false);
            setEditing(null);
            void load();
          }}
        />
      )}
    </div>
  );
}
