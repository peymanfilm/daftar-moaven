"use client";

// تب «تکالیف» داشبورد موبایل — از OverviewScreen جدا شده (طرح تقسیم).
// فقط نمایش است؛ داده‌ها و کنش‌ها از مؤلفهٔ اصلی با همان نام‌های محلی قبلی می‌آیند.

import { BarChart3, CheckCircle2, ClipboardList } from "lucide-react";
import { toFa } from "@/lib/format";
import type { Assignment, DocType } from "@/lib/types";
import { C } from "./constants";
import type { StatusDistRow, TypeDistRow } from "./data";
import { BarRow, SectionHead } from "./parts";

type TasksTabProps = {
  live: Assignment[];
  byType: TypeDistRow[];
  maxType: number;
  byStatus: StatusDistRow[];
  maxStatus: number;
  avgDays: number | null;
  onOpenCat: (cat: DocType) => void;
};

export function TasksTab({
  live, byType, maxType, byStatus, maxStatus, avgDays, onOpenCat,
}: TasksTabProps) {
  return (
    <>
      <section className="rounded-2xl border border-cborder bg-ccard p-4">
        <SectionHead
          icon={BarChart3}
          color={C.indigo}
          title="توزیع تکالیف فعال بر اساس نوع"
          subtitle="با لمس هر ردیف، همان دسته در صفحهٔ تکالیف باز می‌شود"
        />
        {live.length === 0 ? (
          <p className="py-3 text-center text-[12.5px] text-cmuted">تکلیف فعالی ثبت نشده است.</p>
        ) : (
          <ul className="mt-2.5 space-y-1">
            {byType.map((row) => (
              <li key={row.key}>
                <BarRow label={row.label} value={row.count} total={maxType} color={C.indigo} onClick={() => onOpenCat(row.key)} />
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="rounded-2xl border border-cborder bg-ccard p-4">
        <SectionHead icon={ClipboardList} color={C.primary} title="وضعیت چرخهٔ کارتابل" subtitle="کل تکالیف در چهار مرحلهٔ چرخه" />
        <ul className="mt-2.5 space-y-1">
          {byStatus.map((row) => (
            <li key={row.key}>
              <BarRow
                label={row.label}
                value={row.count}
                total={maxStatus}
                color={
                  row.key === "active"
                    ? C.primary
                    : row.key === "archived"
                      ? C.success
                      : C.warn
                }
              />
            </li>
          ))}
        </ul>
      </section>

      <section className="space-y-2">
        <SectionHead icon={CheckCircle2} color={C.success} title="میانگین زمان رسیدگی" />
        {avgDays === null ? (
          <p className="text-[12px] leading-5 text-cmuted">
            تکلیف خاتمه‌یافته‌ای برای محاسبهٔ میانگین ثبت نشده است.
          </p>
        ) : (
          <div className="rounded-xl bg-ccard2 px-3.5 py-3">
            <div className="flex items-baseline gap-1.5">
              <span className="num text-[22px] font-extrabold leading-none text-ctext">{toFa(avgDays)}</span>
              <span className="text-[12.5px] font-bold text-cmuted">روز</span>
            </div>
            <p className="mt-1.5 text-[11.5px] leading-4 text-cmuted">
              مبنای محاسبه: فاصلهٔ تاریخ ثبت تا تاریخ خاتمه — فقط تکالیف بایگانی‌شده وارد میانگین می‌شوند.
            </p>
          </div>
        )}
      </section>
    </>
  );
}
