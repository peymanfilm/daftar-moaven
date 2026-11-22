"use client";

// ردیف کاربر در جدول تب کاربران — استخراج‌شده به‌صورت مکانیکی از UsersTab
// (state و handlers در UsersTab می‌مانند).

import {
  Pencil,
  UserX,
  UserCheck,
  Trash2,
} from "lucide-react";
import type { ServerUser } from "@/lib/endpoints";
import {
  AdminButton,
  Badge,
  Td,
} from "../ui";
import { ROLE_LABEL } from "../AdminShell";
import { Avatar } from "@/components/app/Avatar";

export function UserRow({
  user,
  onEdit,
  onToggle,
  onDelete,
  onRestore,
}: {
  user: ServerUser;
  onEdit: (u: ServerUser) => void;
  onToggle: () => void;
  onDelete: () => void;
  onRestore: () => void;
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
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[13px] font-bold text-white"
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
        <span dir="ltr" className="num block text-left text-[13.5px] text-csoft">
          {user.username ?? "—"}
        </span>
      </Td>
      <Td>
        <span dir="ltr" className="num block text-left text-[13.5px] text-csoft">
          {user.phone ?? "—"}
        </span>
      </Td>
      <Td>
        {user.deleted ? (
          <Badge tone="danger">حذف‌شده</Badge>
        ) : user.isActive === false ? (
          <Badge tone="danger">غیرفعال</Badge>
        ) : (
          <Badge tone="success">فعال</Badge>
        )}
      </Td>
      <Td className="text-left">
        <div className="flex justify-end gap-1.5">
          {user.deleted ? (
            <AdminButton onClick={onRestore}>
              <UserCheck size={13} />
              بازیابی
            </AdminButton>
          ) : (
            <>
              <AdminButton onClick={() => onEdit(user)}>
                <Pencil size={13} />
                ویرایش
              </AdminButton>
              <AdminButton tone={user.isActive === false ? "ghost" : "danger"} onClick={onToggle}>
                {user.isActive === false ? <UserCheck size={13} /> : <UserX size={13} />}
                {user.isActive === false ? "فعال‌سازی" : "غیرفعال"}
              </AdminButton>
              <AdminButton tone="danger" onClick={onDelete}>
                <Trash2 size={13} />
                حذف
              </AdminButton>
            </>
          )}
        </div>
      </Td>
    </tr>
  );
}
