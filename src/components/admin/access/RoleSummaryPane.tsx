"use client";

// ستون کنار پن نقش‌ها — شناسنامهٔ نقش و تغییرهای در انتظار — جداشده از RolesPane (حرکت صرف کد؛ بدون تغییر رفتار)

import type { Dispatch, SetStateAction } from "react";
import { Layers, Lock, Minus, Plus, Users, X } from "lucide-react";
import { toFaDigits as toFa } from "@/lib/digits";
import type { AccessOverview } from "@/lib/admin-api";
import { Metric, ROLE_EFFECT_HINT } from "./shared";

export function RoleSummaryPane({
  role,
  roleDefs,
  pct,
  roleColor,
  onCount,
  offCount,
  protCount,
  changeList,
  setStaged,
}: {
  role: string;
  roleDefs: AccessOverview["roles"][number] | undefined;
  pct: number;
  roleColor: string;
  onCount: number;
  offCount: number;
  protCount: number;
  changeList: { permissionId: string; enabled: boolean; title: string; before: boolean }[];
  setStaged: Dispatch<SetStateAction<Map<string, boolean>>>;
}) {
  return (
    <>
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
    </>
  );
}
