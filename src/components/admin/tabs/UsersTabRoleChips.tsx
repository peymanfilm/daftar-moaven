"use client";

// چیپ‌های آمار نقش‌های تب کاربران — استخراج‌شده به‌صورت مکانیکی از UsersTab
// (state و handlers در UsersTab می‌مانند).

import type { Dispatch, SetStateAction } from "react";
import type { ServerRole, ServerUser } from "@/lib/endpoints";
import { toFa } from "@/lib/format";
import { ROLE_LABEL } from "../AdminShell";
import { ROLES } from "./UsersTabMeta";

export function UsersTabRoleChips({
  users,
  roleFilter,
  setRoleFilter,
}: {
  users: ServerUser[];
  roleFilter: "" | ServerRole;
  setRoleFilter: Dispatch<SetStateAction<"" | ServerRole>>;
}) {
  return (
    <>
      {/* چیپ‌های آمار نقش‌ها — کلیک = اعمال همان فیلتر نقش (قابلیت جدید) */}
      <div className="no-scrollbar flex gap-2 overflow-x-auto border-b border-cborder px-4 py-2.5">
        <button
          type="button"
          onClick={() => setRoleFilter("")}
          className={
            "flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-[13px] font-bold transition-colors " +
            (roleFilter === ""
              ? "border-cprimary bg-cprimary-soft text-cprimary"
              : "border-cborder bg-ccard2 text-csoft hover:border-cprimary/40")
          }
          aria-pressed={roleFilter === ""}
        >
          همهٔ نقش‌ها
          <span className="num rounded-full bg-cprimary/10 px-1.5 text-[12px] font-extrabold text-cprimary">
            {toFa(users.filter((u) => !u.deleted).length)}
          </span>
        </button>
        {ROLES.map((r) => {
          const n = users.filter((u) => u.userRole === r && !u.deleted).length;
          const sel = roleFilter === r;
          return (
            <button
              key={r}
              type="button"
              onClick={() => setRoleFilter(sel ? "" : r)}
              className={
                "flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-[13px] font-bold transition-colors " +
                (sel
                  ? "border-cprimary bg-cprimary-soft text-cprimary"
                  : "border-cborder bg-ccard2 text-csoft hover:border-cprimary/40")
              }
              aria-pressed={sel}
            >
              {ROLE_LABEL[r]}
              <span className={"num rounded-full px-1.5 text-[12px] font-extrabold " + (sel ? "bg-cprimary/10 text-cprimary" : "bg-ccard text-cmuted")}>
                {toFa(n)}
              </span>
            </button>
          );
        })}
      </div>
    </>
  );
}
