"use client";

// نوار ابزار فیلتر تب تکالیف — جست‌وجو، دکمهٔ فیلترها، پنج انتخابگر سمت سرور
// (وضعیت/اهمیت/مسئول/بازهٔ مهلت/مرتب‌سازی) و تراشه‌های دسته‌های تکالیف.
// از AssignmentsTab به‌صورت مکانیکی منتقل شده است (شناسه‌ها دست‌نخورده).

import { Search, SlidersHorizontal } from "lucide-react";
import type { Dispatch, SetStateAction } from "react";
import {
  ASSIGNMENT_STATUS_LABEL,
  IMPORTANCE_LABEL,
  type AssignmentStatus,
  type DocType,
  type Importance,
} from "@/lib/types";
import type { ServerUser } from "@/lib/endpoints";
import { toFa } from "@/lib/format";
import { AdminSelect } from "../ui";
import { CAT_LABEL, CAT_ORDER, type ImportanceFilter, type StatusFilter } from "./AssignmentsTabMeta";

export function AssignmentsTabFilters({
  query,
  setQuery,
  filtersOpen,
  setFiltersOpen,
  filterCount,
  clearFilters,
  status,
  setStatus,
  importance,
  setImportance,
  assignee,
  setAssignee,
  range,
  setRange,
  sort,
  setSort,
  users,
  docType,
  setDocType,
}: {
  query: string;
  setQuery: Dispatch<SetStateAction<string>>;
  filtersOpen: boolean;
  setFiltersOpen: Dispatch<SetStateAction<boolean>>;
  filterCount: number;
  clearFilters: () => void;
  status: StatusFilter;
  setStatus: Dispatch<SetStateAction<StatusFilter>>;
  importance: ImportanceFilter;
  setImportance: Dispatch<SetStateAction<ImportanceFilter>>;
  assignee: string;
  setAssignee: Dispatch<SetStateAction<string>>;
  range: "" | "week" | "month" | "overdue" | "dueSoon";
  setRange: Dispatch<SetStateAction<"" | "week" | "month" | "overdue" | "dueSoon">>;
  sort: "deadline" | "created" | "priority";
  setSort: Dispatch<SetStateAction<"deadline" | "created" | "priority">>;
  users: ServerUser[];
  docType: DocType | "";
  setDocType: Dispatch<SetStateAction<DocType | "">>;
}) {
  return (
    <>
        <div className="space-y-3 border-b border-cborder px-4 py-3">
          <div className="flex flex-wrap items-center gap-2">
          <div className="flex min-w-[180px] flex-1 items-center gap-2 rounded-xl border border-cborder bg-ccard2 px-3 py-2">
            <Search size={15} className="shrink-0 text-cmuted" />
            <input
              value={query}
              aria-label="جست‌وجو در تکالیف"
              onChange={(e) => setQuery(e.target.value)}
              placeholder="جست‌وجوی موضوع، شماره، زمینه یا نام مجری..."
              className="w-full bg-transparent text-[14px] font-semibold outline-none placeholder:text-cmuted/70"
            />
          </div>
          <button type="button" onClick={() => setFiltersOpen(!filtersOpen)} aria-expanded={filtersOpen} aria-controls="assignment-filters" className="flex min-h-11 items-center gap-2 rounded-xl border border-cborder bg-ccard2 px-3 text-sm font-bold text-ctext hover:border-cprimary">
            <SlidersHorizontal size={16} /> فیلترها {filterCount > 0 && <span className="num rounded-full bg-cprimary-soft px-2 text-cprimary">{toFa(filterCount)}</span>}
          </button>
          {(filterCount > 0 || query || sort !== "deadline") && <button type="button" onClick={clearFilters} className="min-h-11 px-2 text-sm font-bold text-cprimary">پاک‌کردن فیلترها</button>}
          </div>
          <div id="assignment-filters" className={filtersOpen ? "grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-5" : "hidden"}>
          <AdminSelect
            value={status}
            aria-label="فیلتر وضعیت"
            onChange={(e) => setStatus(e.target.value as StatusFilter)}
            className="w-full"
          >
            <option value="">همهٔ وضعیت‌ها</option>
            {(Object.keys(ASSIGNMENT_STATUS_LABEL) as AssignmentStatus[]).map((s) => (
              <option key={s} value={s}>
                {ASSIGNMENT_STATUS_LABEL[s]}
              </option>
            ))}
          </AdminSelect>
          <AdminSelect
            value={importance}
            aria-label="فیلتر اهمیت"
            onChange={(e) => setImportance(e.target.value as ImportanceFilter)}
            className="w-full"
          >
            <option value="">همهٔ اهمیت‌ها</option>
            {(Object.keys(IMPORTANCE_LABEL) as Importance[]).map((i) => (
              <option key={i} value={i}>
                {IMPORTANCE_LABEL[i]}
              </option>
            ))}
          </AdminSelect>

          <AdminSelect
            value={assignee}
            onChange={(e) => setAssignee(e.target.value)}
            className="w-full"
            aria-label="فیلتر مسئول اصلی"
          >
            <option value="">همهٔ مسئولان</option>
            {users.map((u) => (
              <option key={u.id} value={u.id}>
                {u.name}
                {u.deleted ? " (بایگانی‌شده)" : ""}
              </option>
            ))}
          </AdminSelect>

          <AdminSelect
            value={range}
            onChange={(e) => setRange(e.target.value as typeof range)}
            className="w-full"
            aria-label="بازهٔ مهلت"
          >
            <option value="">همهٔ بازه‌ها</option>
            <option value="week">مهلت ۷ روز آینده</option>
            <option value="month">مهلت ۳۰ روز آینده</option>
            <option value="overdue">دارای تأخیر</option>
            <option value="dueSoon">نزدیک موعد</option>
          </AdminSelect>

          <AdminSelect
            value={sort}
            onChange={(e) => setSort(e.target.value as typeof sort)}
            className="w-full"
            aria-label="مرتب‌سازی"
          >
            <option value="deadline">مرتب‌سازی: مهلت</option>
            <option value="created">مرتب‌سازی: جدیدترین</option>
            <option value="priority">مرتب‌سازی: اولویت</option>
          </AdminSelect>
          </div>
        </div>

        {/* دسته‌های تکالیف — چهار docType واقعی مدل داده */}
        <div
          className="flex flex-wrap gap-2 border-b border-cborder px-4 py-2.5"
          role="group"
          aria-label="دسته‌های تکالیف"
        >
          <button
            aria-pressed={docType === ""}
            onClick={() => setDocType("")}
            className={
              "rounded-full border px-3 py-1.5 text-[13.5px] font-bold transition-colors " +
              (docType === ""
                ? "border-cprimary bg-cprimary text-white"
                : "border-cborder bg-ccard2 text-csoft hover:text-cprimary")
            }
          >
            همه
          </button>
          {CAT_ORDER.map((t) => (
            <button
              key={t}
              aria-pressed={docType === t}
              onClick={() => setDocType(t)}
              className={
                "rounded-full border px-3 py-1.5 text-[13.5px] font-bold transition-colors " +
                (docType === t
                  ? "border-cprimary bg-cprimary text-white"
                  : "border-cborder bg-ccard2 text-csoft hover:text-cprimary")
              }
            >
              {CAT_LABEL[t]}
            </button>
          ))}
        </div>
    </>
  );
}
