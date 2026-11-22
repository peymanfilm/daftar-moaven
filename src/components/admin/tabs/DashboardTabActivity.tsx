"use client";

// تب «فعالیت‌های اخیر» — فید رخدادهای چرخهٔ تکالیف در دامنهٔ دید کاربر
// (از DashboardTab جدا شده — انتقال صرف JSX، بدون تغییر منطق)

import { ClipboardList } from "lucide-react";
import { AdminCard } from "../ui";
import { toFa } from "@/lib/format";
import { ACTION_ICON, ACTION_LABEL, ACTION_TONE, timeAgo } from "../dashboard/meta";
import type { AdminStats } from "@/lib/admin-api";

export function DashboardTabActivity({ stats, now }: { stats: AdminStats; now: number }) {
  return (
    <AdminCard>
      <div className="border-b border-cborder px-4 py-3">
        <h3 className="text-[15px] font-extrabold text-ctext">فعالیت‌های اخیر</h3>
        <p className="mt-0.5 text-[12.5px] text-cmuted">آخرین {toFa(stats.activity.length)} رخداد چرخهٔ تکالیف در دامنهٔ دید شما</p>
      </div>
      {stats.activity.length === 0 ? (
        <p className="px-4 py-8 text-center text-[13.5px] font-bold text-cmuted">رخدادی ثبت نشده است</p>
      ) : (
        <ul className="divide-y divide-cborder">
          {stats.activity.map((e) => {
            const Icon = ACTION_ICON[e.action] ?? ClipboardList;
            const tone = ACTION_TONE[e.action] ?? "var(--primary)";
            return (
              <li key={e.id} className="flex items-start gap-3 px-4 py-3">
                <span
                  className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg"
                  style={{ background: `color-mix(in srgb, ${tone} 12%, transparent)`, color: tone }}
                  aria-hidden
                >
                  <Icon size={15} />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-[13.5px] leading-5">
                    <span className="font-extrabold text-ctext">{ACTION_LABEL[e.action] ?? e.action}</span>
                    {e.actorName && <span className="text-cmuted"> — {e.actorName}</span>}
                  </p>
                  <p className="mt-0.5 truncate text-[12.5px] text-cmuted" title={e.assignmentTitle}>
                    تکلیف: {e.assignmentTitle}
                    {e.detail ? ` · ${e.detail}` : ""}
                  </p>
                </div>
                <span className="num shrink-0 text-[11.5px] font-bold text-cmuted">{timeAgo(e.at, now)}</span>
              </li>
            );
          })}
        </ul>
      )}
    </AdminCard>
  );
}
