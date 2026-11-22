"use client";

// تب «عملکرد واحدها» — جدول کامل بار کاری با نرخ تحقق به‌موقع و خروجی CSV
// (از DashboardTab جدا شده — انتقال صرف JSX، بدون تغییر منطق)

import type { Dispatch, SetStateAction } from "react";
import { CheckCircle2, Download, Hourglass, UserCheck, Users } from "lucide-react";
import { AdminButton, AdminCard, AdminPagination, AdminSelect, StatTile, TableWrap, Td, Th } from "../ui";
import { toFa } from "@/lib/format";
import { PERF_PAGE_SIZE } from "./DashboardTabMeta";
import type { PerfSortKey } from "./DashboardTabMeta";
import type { AdminStats } from "@/lib/admin-api";

export function DashboardTabPerformance({
  stats,
  perfRows,
  perfPaged,
  perfSort,
  setPerfSort,
  perfPage,
  setPerfPage,
  maxPerfLoad,
  exportWorkload,
}: {
  stats: AdminStats;
  perfRows: AdminStats["workload"];
  perfPaged: AdminStats["workload"];
  perfSort: PerfSortKey;
  setPerfSort: Dispatch<SetStateAction<PerfSortKey>>;
  perfPage: number;
  setPerfPage: Dispatch<SetStateAction<number>>;
  maxPerfLoad: number;
  exportWorkload: () => void;
}) {
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile
          label="نرخ تحقق به‌موقع کل"
          value={`${toFa(stats.assignments.onTimeRate)}٪`}
          hint="بر پایهٔ تکالیف خاتمه‌یافته"
          icon={<CheckCircle2 size={16} />}
          tone="success"
        />
        <StatTile
          label="میانگین روز تأخیر"
          value={stats.assignments.avgDelayDays}
          hint="تکالیف خاتمه‌یافتهٔ تأخیردار"
          icon={<Hourglass size={16} />}
          tone="warn"
        />
        <StatTile
          label="واحدهای فعال"
          value={perfRows.length}
          hint="مجریان با حداقل یک تکلیف"
          icon={<Users size={16} />}
          tone="info"
        />
        <StatTile
          label="واحد بدون تأخیر"
          value={perfRows.filter((r) => r.overdue === 0 && r.active > 0).length}
          hint="از واحدهای دارای تکلیف فعال"
          icon={<UserCheck size={16} />}
          tone="primary"
        />
      </div>

      <AdminCard>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-cborder px-4 py-3">
          <div>
            <h3 className="text-[15px] font-extrabold text-ctext">جدول کامل بار کاری و نرخ تحقق</h3>
            <p className="mt-0.5 text-[12.5px] text-cmuted">مرتب‌سازی بر اساس هر ستون — نرخ تحقق از تکالیف بایگانی‌شدهٔ هر مجری</p>
          </div>
          <div className="flex items-center gap-2">
            <AdminSelect
              value={perfSort}
              onChange={(e) => {
                setPerfSort(e.target.value as PerfSortKey);
                setPerfPage(1);
              }}
              className="max-w-[190px]"
              aria-label="مرتب‌سازی جدول عملکرد"
            >
              <option value="active">مرتب‌سازی: تکالیف فعال</option>
              <option value="overdue">مرتب‌سازی: تأخیردار</option>
              <option value="archived">مرتب‌سازی: بایگانی‌شده</option>
              <option value="onTime">مرتب‌سازی: نرخ تحقق</option>
            </AdminSelect>
            <AdminButton onClick={exportWorkload}>
              <Download size={14} />
              خروجی CSV
            </AdminButton>
          </div>
        </div>
        {perfRows.length === 0 ? (
          <p className="px-4 py-8 text-center text-[13.5px] font-bold text-cmuted">داده‌ای برای نمایش وجود ندارد</p>
        ) : (
          <>
            <TableWrap>
              <thead>
                <tr>
                  <Th>مجری / واحد</Th>
                  <Th>سمت سازمانی</Th>
                  <Th>فعال</Th>
                  <Th>تأخیردار</Th>
                  <Th>بایگانی</Th>
                  <Th>نرخ تحقق</Th>
                  <Th className="w-[170px]">سهم بار کاری</Th>
                </tr>
              </thead>
              <tbody>
                {perfPaged.map((r) => (
                  <tr key={r.userId} className="transition-colors hover:bg-ccard2/40">
                    <Td className="font-bold">{r.name}</Td>
                    <Td className="text-csoft">{r.roleTitle}</Td>
                    <Td className="num">{toFa(r.active)}</Td>
                    <Td className={"num" + (r.overdue > 0 ? " font-extrabold text-cdanger" : " text-cmuted")}>
                      {r.overdue > 0 ? toFa(r.overdue) : "—"}
                    </Td>
                    <Td className="num text-cmuted">{toFa(r.archived)}</Td>
                    <Td>
                      {r.onTime === null ? (
                        <span className="text-cmuted">—</span>
                      ) : (
                        <span className={"num font-extrabold " + (r.onTime >= 80 ? "text-csuccess" : r.onTime >= 50 ? "text-cwarn" : "text-cdanger")}>
                          {toFa(r.onTime)}٪
                        </span>
                      )}
                    </Td>
                    <Td>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-ccard2">
                        <div
                          className="h-full rounded-full bg-cprimary"
                          style={{ width: `${Math.round(((r.active + r.archived) / maxPerfLoad) * 100)}%` }}
                        />
                      </div>
                    </Td>
                  </tr>
                ))}
              </tbody>
            </TableWrap>
            <AdminPagination page={perfPage} pageSize={PERF_PAGE_SIZE} total={perfRows.length} onPageChange={setPerfPage} />
          </>
        )}
      </AdminCard>
    </div>
  );
}
