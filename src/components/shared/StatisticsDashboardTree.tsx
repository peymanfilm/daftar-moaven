"use client";

// نمایش درختی تفکیک‌های داشبورد آمار — جدا شده از StatisticsDashboard.tsx (فقط انتقال کد)

import { toFa } from "@/lib/format";
import type { Category } from "./statistics-dashboard-core";

/** نمایش درختی تفکیک‌ها؛ عدد دقیق همیشه متنی است، نه فقط نمودار */
export function Tree({ nodes, unitLabel, total, depth = 0 }: { nodes: Category[]; unitLabel: string; total: number; depth?: number }) {
  if (nodes.length === 0) return null;
  return (
    <ul className={depth > 0 ? "mt-1 space-y-2 border-r border-cborder pr-3" : "mt-1 space-y-2"}>
      {nodes.map((node) => {
        const share = total > 0 && node.value !== null ? Math.round((node.value / total) * 100) : null;
        return (
          <li key={node.id}>
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <span className="text-sm leading-6">{node.name}</span>
              <span className="num text-sm font-bold">
                {node.value === null ? "ثبت نشده" : `${toFa(node.value)} ${unitLabel}`}
                {share !== null && <span className="ms-2 text-xs font-normal text-cmuted">{toFa(share)}٪</span>}
              </span>
            </div>
            {share !== null && (
              <div aria-hidden="true" className="my-1 h-1.5 overflow-hidden rounded-full border ca1-soft bg-ca1-soft">
                <div className="h-full rounded-full bg-cprimary" style={{ width: `${Math.min(100, share)}%` }} />
              </div>
            )}
            <Tree nodes={node.children} unitLabel={unitLabel} total={total} depth={depth + 1} />
          </li>
        );
      })}
    </ul>
  );
}
