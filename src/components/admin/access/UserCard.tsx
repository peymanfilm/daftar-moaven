"use client";

// کارت کاربر در فهرست — استخراج‌شده به‌صورت مکانیکی از UsersPane.
import type { Dispatch, SetStateAction } from "react";
import { History, KeyRound, Lock, ShieldCheck, UserRound } from "lucide-react";
import { fmtStamp } from "@/lib/format";
import { toFaDigits as toFa } from "@/lib/digits";
import type { AccessUserRow } from "@/lib/admin-api";
import { AdminButton, Badge } from "../ui";
import { ROLE_META } from "./shared";

export function UserCard({
  u,
  canSetPermissions,
  setChangeTarget,
  setPermTarget,
  setEffectiveTarget,
}: {
  u: AccessUserRow;
  canSetPermissions: boolean;
  setChangeTarget: Dispatch<SetStateAction<AccessUserRow | null>>;
  setPermTarget: Dispatch<SetStateAction<AccessUserRow | null>>;
  setEffectiveTarget: Dispatch<SetStateAction<AccessUserRow | null>>;
}) {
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
}
