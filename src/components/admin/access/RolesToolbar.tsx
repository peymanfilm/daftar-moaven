"use client";

// تولبار پن نقش‌ها: انتخاب نقش، شمار تغییرها و ذخیره — جداشده از RolesPane (حرکت صرف کد؛ بدون تغییر رفتار)

import type { Dispatch, SetStateAction } from "react";
import { RotateCcw, UserRound } from "lucide-react";
import { toFaDigits as toFa } from "@/lib/digits";
import type { AccessOverview } from "@/lib/admin-api";
import { ROLE_META } from "./shared";

export function RolesToolbar({
  overview,
  role,
  perms,
  changeList,
  setRole,
  setStaged,
  setSaveOpen,
}: {
  overview: AccessOverview;
  role: string;
  perms: AccessOverview["permissions"];
  changeList: { permissionId: string; enabled: boolean; title: string; before: boolean }[];
  setRole: Dispatch<SetStateAction<string>>;
  setStaged: Dispatch<SetStateAction<Map<string, boolean>>>;
  setSaveOpen: Dispatch<SetStateAction<boolean>>;
}) {
  return (
    <>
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
    </>
  );
}
