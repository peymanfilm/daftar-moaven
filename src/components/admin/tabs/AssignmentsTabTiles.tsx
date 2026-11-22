"use client";

// کاشی‌های آمار تب تکالیف — کلیک روی هر کاشی همان فیلتر را اعمال/برداشته
// می‌کند؛ مقادیر از سرور (facets) می‌آید. از AssignmentsTab به‌صورت مکانیکی
// منتقل شده است (شناسه‌ها دست‌نخورده).

import type { Dispatch, SetStateAction } from "react";
import type { AssignmentListFacets } from "@/lib/endpoints";
import { AnalyticsTile } from "./AnalyticsTile";
import type { ImportanceFilter, StatusFilter } from "./AssignmentsTabMeta";

export function AssignmentsTabTiles({
  facets,
  status,
  importance,
  range,
  overdueCount,
  setStatus,
  setImportance,
  setRange,
}: {
  facets: AssignmentListFacets | null;
  status: StatusFilter;
  importance: ImportanceFilter;
  range: "" | "week" | "month" | "overdue" | "dueSoon";
  overdueCount: number;
  setStatus: Dispatch<SetStateAction<StatusFilter>>;
  setImportance: Dispatch<SetStateAction<ImportanceFilter>>;
  setRange: Dispatch<SetStateAction<"" | "week" | "month" | "overdue" | "dueSoon">>;
}) {
  return (
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        <AnalyticsTile label="در حال اقدام" value={facets?.byStatus.active ?? 0} tone="text-cprimary" active={status === "active"} onClick={() => setStatus((s) => (s === "active" ? "" : "active"))} />
        <AnalyticsTile label="در انتظار تمدید" value={facets?.byStatus.awaiting_ext ?? 0} tone="text-cwarn" active={status === "awaiting_ext"} onClick={() => setStatus((s) => (s === "awaiting_ext" ? "" : "awaiting_ext"))} />
        <AnalyticsTile label="در انتظار اختتام" value={facets?.byStatus.awaiting_closure ?? 0} tone="text-cwarn" active={status === "awaiting_closure"} onClick={() => setStatus((s) => (s === "awaiting_closure" ? "" : "awaiting_closure"))} />
        <AnalyticsTile label="بایگانی‌شده" value={facets?.byStatus.archived ?? 0} tone="text-csuccess" active={status === "archived"} onClick={() => setStatus((s) => (s === "archived" ? "" : "archived"))} />
        <AnalyticsTile label="تأخیردار" value={overdueCount} tone="text-cdanger" active={range === "overdue"} onClick={() => setRange((r) => (r === "overdue" ? "" : "overdue"))} />
        <AnalyticsTile label="نزدیک مهلت (۴۸ ساعت)" value={facets?.dueSoon ?? 0} tone="text-cwarn" active={range === "dueSoon"} onClick={() => setRange((r) => (r === "dueSoon" ? "" : "dueSoon"))} />
        <AnalyticsTile label="عادی" value={facets?.byImportance.normal ?? 0} tone="text-cprimary" active={importance === "normal"} onClick={() => setImportance((i) => (i === "normal" ? "" : "normal"))} />
        <AnalyticsTile
          label="فوری"
          value={facets?.byImportance.urgent ?? 0}
          tone="text-cdanger"
          active={importance === "urgent"}
          onClick={() => setImportance((i) => (i === "urgent" ? "" : "urgent"))}
        />
        <AnalyticsTile
          label="آنی و حائز اهمیت"
          value={facets?.byImportance.critical ?? 0}
          tone="text-cdanger"
          active={importance === "critical"}
          onClick={() => setImportance((i) => (i === "critical" ? "" : "critical"))}
        />
      </div>
  );
}
