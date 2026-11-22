"use client";

// فهرست موضوع‌های آماری داشبورد — جدا شده از StatisticsDashboard.tsx (فقط انتقال کد)
// وضعیت و هندلرها در کامپوننت اصلی می‌مانند؛ این بخش فقط نمایش است.

import { ArrowLeft, RefreshCw } from "lucide-react";
import { toFa } from "@/lib/format";
import { card, jalali } from "./statistics-dashboard-core";
import type { Response } from "./statistics-dashboard-core";

export function StatisticsDashboardTopicList({
  data,
  unitId,
  openTopic,
  busy,
  load,
  activeFilter,
}: {
  data: Response;
  unitId: string;
  openTopic: (topicId: string, asOf?: string) => Promise<void>;
  busy: boolean;
  load: (selectedUnit?: string, asOf?: string) => Promise<void>;
  activeFilter: string;
}) {
  return (
    <div className={card}>
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <p className="text-xs font-bold text-cprimary">فهرست گزارش‌ها</p>
          <h3 className="mt-0.5 text-lg font-extrabold">موضوع‌های آماری</h3>
        </div>
        <span className="rounded-lg border ca1-soft bg-ca1-soft px-3 py-1.5 text-xs text-ca1">{toFa(data.topics?.length ?? 0)} موضوع</span>
      </div>
      {(data.topics?.length ?? 0) === 0 ? (
        <p className="rounded-xl border border-cborder ca1-soft bg-ca1-soft p-4 text-sm leading-6 text-cmuted">برای این اداره هنوز موضوعی ثبت نشده است.</p>
      ) : (
        <div className="grid gap-2 sm:grid-cols-2">
          {(data.topics ?? []).map((item) => (
            <button
              type="button"
              key={item.id}
              className="group flex min-h-21 items-center justify-between gap-3 rounded-xl border border-cborder bg-ccard px-4 py-3 text-right transition-colors hover:border-cprimary hover:bg-cprimary-soft"
              onClick={() => void openTopic(item.id)}
            >
              <span className="min-w-0">
                <span className="block truncate text-sm font-bold text-ctext">{item.title}</span>
                <span className="mt-1 block text-xs text-cmuted">
                {item.reports[0]
                  ? `${jalali(item.reports[0].referenceDate)} · ${toFa(item.reports[0].total)} ${item.unitLabel}`
                  : "بدون گزارش در بازهٔ انتخابی"}
                </span>
              </span>
              <ArrowLeft size={17} className="shrink-0 text-cmuted transition-colors group-hover:text-cprimary" aria-hidden />
            </button>
          ))}
        </div>
      )}
      <button
        type="button"
        className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-cborder px-4 text-sm font-bold text-csoft transition-colors hover:bg-ccard2"
        disabled={busy}
        onClick={() => void load(unitId, activeFilter)}
      >
        <span className="inline-flex items-center gap-2"><RefreshCw size={14} aria-hidden />تازه‌سازی فهرست</span>
      </button>
    </div>
  );
}
