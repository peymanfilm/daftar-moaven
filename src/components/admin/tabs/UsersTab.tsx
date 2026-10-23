"use client";

// تب مدیریت کاربران — افزودن، ویرایش، تغییر نقش، تغییر رمز و غیرفعال‌سازی نرم
//
// نکتهٔ امنیتی: نام کاربری و شمارهٔ همراه فقط برای نقش‌های مدیریتی برگردانده
// می‌شود؛ این تب در دسترس همان نقش‌هاست.

import { useEffect, useMemo, useRef, useState } from "react";
import {
  Plus,
  Search,
  Pencil,
  UserX,
  UserCheck,
  KeyRound,
  ImagePlus,
  Trash2,
  Users as UsersIcon,
} from "lucide-react";
import { toast } from "sonner";
import {
  createUser,
  deactivateUser,
  fetchAllUsers,
  updateUser,
  type UserInput,
} from "@/lib/admin-api";
import { errorMessage } from "@/lib/api";
import type { ServerRole, ServerUser } from "@/lib/endpoints";
import { toFa } from "@/lib/format";
import {
  AdminButton,
  AdminCard,
  AdminDialog,
  AdminInput,
  AdminSelect,
  Badge,
  CardHeader,
  EmptyState,
  Field,
  TableWrap,
  Td,
  Th,
  AdminPagination,
} from "../ui";
import { ROLE_LABEL } from "../AdminShell";
import { Avatar } from "@/components/app/Avatar";

const ROLES: ServerRole[] = ["boss", "director", "expert", "secretary"];

/** رنگ‌های پیشنهادی آواتار — تخت و سازمانی (هم‌راستا با دادهٔ موجود) */
const COLORS = ["#2f7df6", "#0f766e", "#7c3aed", "#be185d", "#dc2626", "#4f46e5", "#d97706"];

export function UsersTab({ me }: { me: ServerUser }) {
  const [users, setUsers] = useState<ServerUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState<"" | ServerRole>("");
  const [editing, setEditing] = useState<ServerUser | null>(null);
  const [creating, setCreating] = useState(false);
  const [page, setPage] = useState(1);
  const PAGE_SIZE = 12;

  const load = async () => {
    setLoading(true);
    try {
      setUsers(await fetchAllUsers());
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return users.filter((u) => {
      if (roleFilter && u.userRole !== roleFilter) return false;
      if (!q) return true;
      return (
        u.name.toLowerCase().includes(q) ||
        u.roleTitle.toLowerCase().includes(q) ||
        (u.username ?? "").toLowerCase().includes(q)
      );
    });
  }, [users, query, roleFilter]);

  useEffect(() => {
    setPage(1);
  }, [query, roleFilter]);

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
        await deactivateUser(u.id);
        toast.success("کاربر غیرفعال شد (سابقه حفظ می‌شود)");
      }
      await load();
    } catch (error) {
      toast.error(errorMessage(error));
    }
  };

  return (
    <div className="mx-auto max-w-6xl space-y-4">
      <AdminCard>
        <CardHeader
          title="کاربران سامانه"
          subtitle={`${toFa(users.length)} کاربر ثبت‌شده — ${toFa(users.filter((u) => u.isActive !== false).length)} فعال`}
          action={
            <AdminButton tone="primary" onClick={() => setCreating(true)}>
              <Plus size={15} />
              کاربر جدید
            </AdminButton>
          }
        />

        <div className="flex flex-wrap gap-3 border-b border-cborder px-4 py-3">
          <div className="flex min-w-[200px] flex-1 items-center gap-2 rounded-xl border border-cborder bg-ccard2 px-3 py-2">
            <Search size={15} className="shrink-0 text-cmuted" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="جست‌وجوی نام، عنوان یا نام کاربری..."
              className="w-full bg-transparent text-[12px] font-semibold outline-none placeholder:text-cmuted/70"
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
        </div>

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
                <UserRow key={u.id} user={u} onEdit={setEditing} onToggle={() => void toggleActive(u)} />
              ))}
            </tbody>
          </TableWrap>
          <AdminPagination page={page} pageSize={PAGE_SIZE} total={filtered.length} onPageChange={setPage} />
        </>)}

      </AdminCard>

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

/** خواندن و کوچک‌سازی عکس به حداکثر ۵۱۲ پیکسل (JPEG) — بدون کتابخانهٔ اضافه */
function readImageAsAvatar(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const MAX = 512;
      const scale = Math.min(1, MAX / Math.max(img.width, img.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(img.width * scale));
      canvas.height = Math.max(1, Math.round(img.height * scale));
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        URL.revokeObjectURL(url);
        reject(new Error("canvas-unavailable"));
        return;
      }
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      resolve(canvas.toDataURL("image/jpeg", 0.85));
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("image-load-failed"));
    };
    img.src = url;
  });
}

function UserRow({
  user,
  onEdit,
  onToggle,
}: {
  user: ServerUser;
  onEdit: (u: ServerUser) => void;
  onToggle: () => void;
}) {
  const initials = user.name
    .replace(/^دکتر|^مهندس/, "")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0])
    .join("");

  return (
    <tr className={user.isActive === false ? "opacity-60" : ""}>
      <Td>
        <div className="flex items-center gap-2.5">
          {user.photo ? (
            <Avatar name={user.name} color={user.color} src={user.photo} size={32} />
          ) : (
            <span
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[11px] font-bold text-white"
              style={{ background: user.color }}
              aria-hidden
            >
              {initials}
            </span>
          )}
          <span className="font-bold">{user.name}</span>
        </div>
      </Td>
      <Td>
        <Badge tone={user.userRole === "boss" ? "primary" : "neutral"}>
          {ROLE_LABEL[user.userRole]}
        </Badge>
      </Td>
      <Td className="text-csoft">{user.roleTitle}</Td>
      <Td>
        <span dir="ltr" className="num block text-left text-[11.5px] text-csoft">
          {user.username ?? "—"}
        </span>
      </Td>
      <Td>
        <span dir="ltr" className="num block text-left text-[11.5px] text-csoft">
          {user.phone ?? "—"}
        </span>
      </Td>
      <Td>
        {user.isActive === false ? <Badge tone="danger">غیرفعال</Badge> : <Badge tone="success">فعال</Badge>}
      </Td>
      <Td className="text-left">
        <div className="flex justify-end gap-1.5">
          <AdminButton onClick={() => onEdit(user)}>
            <Pencil size={13} />
            ویرایش
          </AdminButton>
          <AdminButton tone={user.isActive === false ? "ghost" : "danger"} onClick={onToggle}>
            {user.isActive === false ? <UserCheck size={13} /> : <UserX size={13} />}
            {user.isActive === false ? "فعال‌سازی" : "غیرفعال"}
          </AdminButton>
        </div>
      </Td>
    </tr>
  );
}

export function UserFormDialog({
  user,
  onClose,
  onSaved,
}: {
  user: ServerUser | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const isEdit = Boolean(user);
  const [name, setName] = useState(user?.name ?? "");
  const [roleTitle, setRoleTitle] = useState(user?.roleTitle ?? "");
  const [userRole, setUserRole] = useState<ServerRole>(user?.userRole ?? "expert");
  const [username, setUsername] = useState(user?.username ?? "");
  const [phone, setPhone] = useState(user?.phone ?? "");
  const [color, setColor] = useState(user?.color ?? COLORS[0]);
  const [password, setPassword] = useState("");
  const [photo, setPhoto] = useState(user?.photo ?? "");
  const [photoBusy, setPhotoBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    if (name.trim().length < 2) return toast.error("نام را وارد کنید");
    if (roleTitle.trim().length < 2) return toast.error("عنوان سازمانی را وارد کنید");
    if (!/^[a-z0-9][a-z0-9._-]{2,31}$/.test(username.trim().toLowerCase())) {
      return toast.error("نام کاربری باید ۳ تا ۳۲ نویسهٔ لاتین/رقم باشد");
    }
    if (!/^09\d{9}$/.test(phone.trim())) {
      return toast.error("شماره همراه معتبر نیست (۰۹xxxxxxxxx)");
    }
    if (!isEdit && password.length < 4) return toast.error("رمز عبور حداقل ۴ کاراکتر است");
    if (isEdit && password && password.length < 4) return toast.error("رمز جدید حداقل ۴ کاراکتر است");

    setBusy(true);
    try {
      if (isEdit && user) {
        const patch: Partial<UserInput> = {
          name: name.trim(),
          roleTitle: roleTitle.trim(),
          userRole,
          username: username.trim().toLowerCase(),
          phone: phone.trim(),
          color,
          photo: photo || null,
        };
        if (password) patch.password = password;
        await updateUser(user.id, patch);
        toast.success("کاربر به‌روزرسانی شد");
      } else {
        await createUser({
          name: name.trim(),
          roleTitle: roleTitle.trim(),
          userRole,
          username: username.trim().toLowerCase(),
          phone: phone.trim(),
          color,
          photo: photo || null,
          password,
        });
        toast.success("کاربر جدید ثبت شد");
      }
      onSaved();
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setBusy(false);
    }
  };

  const onPickPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) return void toast.error("فقط فایل تصویر مجاز است");
    if (file.size > 3 * 1024 * 1024) return void toast.error("حجم عکس باید کمتر از ۳ مگابایت باشد");
    setPhotoBusy(true);
    try {
      setPhoto(await readImageAsAvatar(file));
    } catch {
      toast.error("خواندن عکس ممکن نشد؛ فایل دیگری انتخاب کنید");
    } finally {
      setPhotoBusy(false);
    }
  };

  return (
    <AdminDialog
      open
      onClose={onClose}
      title={isEdit ? "ویرایش کاربر" : "افزودن کاربر جدید"}
      subtitle={isEdit ? (user?.name ?? "") : "نام کاربری و رمز عبور، شناسهٔ ورود کاربر است"}
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="نام و نام خانوادگی">
          <AdminInput value={name} onChange={(e) => setName(e.target.value)} placeholder="مثال: مهندس رحیمی" />
        </Field>
        <Field label="عنوان سازمانی">
          <AdminInput
            value={roleTitle}
            onChange={(e) => setRoleTitle(e.target.value)}
            placeholder="مثال: مدیرکل برنامه‌ریزی"
          />
        </Field>
        <Field label="نقش سامانه">
          <AdminSelect value={userRole} onChange={(e) => setUserRole(e.target.value as ServerRole)}>
            {ROLES.map((r) => (
              <option key={r} value={r}>
                {ROLE_LABEL[r]}
              </option>
            ))}
          </AdminSelect>
        </Field>
        <Field label="نام کاربری" hint="لاتین/رقم، ۳ تا ۳۲ نویسه">
          <AdminInput
            dir="ltr"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            placeholder="username"
            className="text-left"
          />
        </Field>
        <Field label="شماره همراه" hint="۱۱ رقم با ۰۹">
          <AdminInput
            dir="ltr"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="09123456789"
            className="num text-left"
          />
        </Field>
        <Field label={isEdit ? "رمز عبور جدید (اختیاری)" : "رمز عبور"}>
          <div className="flex items-center gap-2">
            <KeyRound size={15} className="shrink-0 text-cmuted" />
            <AdminInput
              type="text"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={isEdit ? "خالی = بدون تغییر" : "حداقل ۴ کاراکتر"}
            />
          </div>
        </Field>
      </div>

      <div className="mt-4">
        <Field label="عکس کاربر (اختیاری)">
          <div className="flex items-center gap-3">
            <Avatar name={name.trim() || "؟"} color={color} src={photo || undefined} size={64} />
            <div className="flex flex-col gap-2">
              <AdminButton tone="ghost" onClick={() => fileRef.current?.click()} disabled={photoBusy}>
                <ImagePlus size={14} />
                {photo ? "تغییر عکس" : "انتخاب عکس"}
              </AdminButton>
              {photo && (
                <AdminButton tone="danger" onClick={() => setPhoto("")}>
                  <Trash2 size={13} />
                  حذف عکس
                </AdminButton>
              )}
              <input
                ref={fileRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={(e) => void onPickPhoto(e)}
              />
            </div>
          </div>
        </Field>
      </div>

      <div className="mt-3">
        <Field label="رنگ آواتار">
          <div className="flex flex-wrap gap-2">
            {COLORS.map((c) => (
              <button
                key={c}
                onClick={() => setColor(c)}
                aria-label={`رنگ ${c}`}
                aria-pressed={color === c}
                className={
                  "h-8 w-8 rounded-full transition-transform " +
                  (color === c ? "ring-2 ring-cprimary ring-offset-2 ring-offset-ccard" : "")
                }
                style={{ background: c }}
              />
            ))}
          </div>
        </Field>
      </div>

      <div className="mt-5 flex justify-end gap-2">
        <AdminButton onClick={onClose}>انصراف</AdminButton>
        <AdminButton tone="primary" busy={busy} onClick={() => void submit()}>
          {isEdit ? "ذخیرهٔ تغییرات" : "ثبت کاربر"}
        </AdminButton>
      </div>
    </AdminDialog>
  );
}
