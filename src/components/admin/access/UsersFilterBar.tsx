"use client";

// نوار فیلتر و جست‌وجوی کاربران — استخراج‌شده به‌صورت مکانیکی از UsersPane.
import type { Dispatch, SetStateAction } from "react";
import { RefreshCw, Search, X } from "lucide-react";
import { toFaDigits as toFa } from "@/lib/digits";
import type { AccessUserRow } from "@/lib/admin-api";
import { AdminButton, AdminInput, AdminSelect } from "../ui";

export function UsersFilterBar({
  rows,
  q,
  setQ,
  roleFilter,
  setRoleFilter,
  activeFilter,
  setActiveFilter,
  load,
}: {
  rows: AccessUserRow[] | null;
  q: string;
  setQ: Dispatch<SetStateAction<string>>;
  roleFilter: string;
  setRoleFilter: Dispatch<SetStateAction<string>>;
  activeFilter: string;
  setActiveFilter: Dispatch<SetStateAction<string>>;
  load: () => Promise<void>;
}) {
  return (
      <div className="rounded-2xl border border-cborder bg-ccard p-4 sm:p-5">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
          <div><h2 className="text-base font-bold text-ctext">کاربران سازمان</h2><p className="mt-1 text-sm text-cmuted">کاربر موردنظر را پیدا کنید و دسترسی او را مدیریت کنید.</p></div>
          {rows !== null && <span className="num rounded-full bg-ccard2 px-3 py-1 text-xs font-bold text-csoft">{toFa(rows.length)} کاربر</span>}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-0 basis-full sm:basis-auto sm:min-w-[220px] sm:flex-1">
            <Search size={15} className="absolute right-3 top-1/2 -translate-y-1/2 text-cmuted" aria-hidden />
            <AdminInput
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="جست‌وجو در نام، نام کاربری یا عنوان سازمانی…"
              aria-label="جست‌وجوی کاربران"
              className="pr-9"
            />
          </div>
          <div className="min-w-[130px] flex-1 sm:max-w-44">
            <AdminSelect value={roleFilter} onChange={(e) => setRoleFilter(e.target.value)} aria-label="فیلتر نقش" className="w-full">
              <option value="">همهٔ نقش‌ها</option>
              <option value="boss">معاون (رئیس)</option>
              <option value="secretary">مسئول دفتر</option>
              <option value="director">مدیرکل</option>
            </AdminSelect>
          </div>
          <div className="min-w-[130px] flex-1 sm:max-w-40">
            <AdminSelect value={activeFilter} onChange={(e) => setActiveFilter(e.target.value)} aria-label="فیلتر وضعیت" className="w-full">
              <option value="">همهٔ وضعیت‌ها</option>
              <option value="true">فعال</option>
              <option value="false">غیرفعال</option>
            </AdminSelect>
          </div>
          <AdminButton tone="ghost" onClick={() => void load()} aria-label="نوسازی فهرست">
            <RefreshCw size={14} aria-hidden />
          </AdminButton>
          {(q || roleFilter || activeFilter) && (
            <AdminButton
              tone="ghost"
              onClick={() => {
                setQ("");
                setRoleFilter("");
                setActiveFilter("");
              }}
            >
              <X size={14} aria-hidden />
              پاک‌کردن فیلترها
            </AdminButton>
          )}
        </div>
        {/* ردیف وضعیت — شمار نتیجه + راهنمای رنگ نقش‌ها (آیکون و متن همراه رنگ) */}
      </div>
  );
}
