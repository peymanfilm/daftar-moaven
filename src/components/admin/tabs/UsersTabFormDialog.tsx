"use client";

// دیالوگ فرم افزودن/ویرایش کاربر تب کاربران — استخراج‌شده به‌صورت مکانیکی از UsersTab
// (state و handlers داخلی همین دیالوگ عیناً باقی است؛ readImageAsAvatar نیز به همین فایل منتقل شد).

import { useRef, useState } from "react";
import {
  KeyRound,
  ImagePlus,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import {
  createUser,
  updateUser,
  type UserInput,
} from "@/lib/admin-api";
import { errorMessage } from "@/lib/api";
import type { ServerRole, ServerUser } from "@/lib/endpoints";
import {
  AdminButton,
  AdminDialog,
  AdminInput,
  AdminSelect,
  Field,
} from "../ui";
import { ROLE_LABEL } from "../AdminShell";
import { Avatar } from "@/components/app/Avatar";
import { COLORS, ROLES } from "./UsersTabMeta";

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
        {isEdit ? (
          // تغییر نقش از فرم عمومی ممنوع است — فقط از بخش «کنترل دسترسی» با ثبت دلیل
          <Field label="نقش سامانه" hint="تغییر نقش فقط از بخش «کنترل دسترسی» انجام می‌شود">
            <AdminInput value={ROLE_LABEL[userRole]} readOnly />
          </Field>
        ) : (
          <Field label="نقش سامانه">
            <AdminSelect value={userRole} onChange={(e) => setUserRole(e.target.value as ServerRole)}>
              {ROLES.map((r) => (
                <option key={r} value={r}>
                  {ROLE_LABEL[r]}
                </option>
              ))}
            </AdminSelect>
          </Field>
        )}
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
