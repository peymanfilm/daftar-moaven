"use client";

import { ArrowDown, ArrowUp, ArrowUpDown, CalendarDays, ChevronLeft, ClipboardList, Copy, MoreHorizontal, Pencil } from "lucide-react";
import type { Dispatch, SetStateAction } from "react";
import { toast } from "sonner";
import { ASSIGNMENT_STATUS_LABEL, DOC_TYPE_LABEL, type Assignment } from "@/lib/types";
import { deadlineInfo } from "@/lib/deadlines";
import { fmtJDate } from "@/lib/jalali";
import { toFa } from "@/lib/format";
import { AdminPagination, Badge, EmptyState } from "../ui";
import { STATUS_TONE, type AssignmentSort } from "./AssignmentsTabMeta";

/** شناسهٔ کوتاه خوانا برای نمایش — ۶ نویسهٔ پایانی شناسهٔ سامانه */
const shortId = (id: string) => id.slice(-6).toUpperCase();

/** کپی شناسهٔ کامل تکلیف در کلیپ‌بورد */
const copyId = (id: string) => {
  void navigator.clipboard
    ?.writeText(id)
    .then(() => toast.success("شناسه تکلیف کپی شد", { description: id }))
    .catch(() => toast.error("کپی شناسه ممکن نشد"));
};

export function AssignmentsTabRows({
  loading, rows, filterCount, query, clearFilters, now, meta, setPage,
  menuTarget, setMenuTarget, openDetail, openEdit, pageSize, setPageSize, sort, sortDir, onSort,
}: {
  loading: boolean;
  rows: Assignment[];
  filterCount: number;
  query: string;
  clearFilters: () => void;
  now: number;
  meta: { page: number; pageSize: number; total: number; hasMore: boolean };
  setPage: Dispatch<SetStateAction<number>>;
  pageSize: number;
  setPageSize: Dispatch<SetStateAction<number>>;
  sort: AssignmentSort;
  sortDir: "asc" | "desc";
  onSort: (key: AssignmentSort) => void;
  menuTarget: Assignment | null;
  setMenuTarget: Dispatch<SetStateAction<Assignment | null>>;
  openDetail: (assignment: Assignment) => Promise<void>;
  openEdit: (assignment: Assignment) => Promise<void>;
}) {
  if (loading) return <EmptyState icon={<ClipboardList size={20} />} title="در حال بارگذاری تکالیف..." />;
  if (rows.length === 0) return (
    <div className="text-center">
      <EmptyState icon={<ClipboardList size={20} />} title="تکلیفی یافت نشد" />
      {(filterCount > 0 || query) && <button type="button" onClick={clearFilters} className="mb-5 text-sm font-bold text-cprimary">پاک‌کردن فیلترها و نمایش همه</button>}
    </div>
  );

  return (
    <>
      <div className="space-y-3 p-4 lg:hidden">
        {rows.map((assignment, index) => {
          const deadline = deadlineInfo(assignment, new Date(now));
          return (
            <article key={assignment.id} className="overflow-hidden rounded-2xl border border-cborder bg-ccard">
              <button type="button" onClick={() => void openDetail(assignment)} className="block w-full p-4 text-right transition-colors hover:bg-cprimary-soft/30">
                <span className="flex items-start gap-3">
                  <span className="num flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-cprimary-soft font-bold text-cprimary">{toFa((meta.page - 1) * meta.pageSize + index + 1)}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[15px] font-extrabold leading-6 text-ctext">{assignment.title}</span>
                    <span className="mt-1 block text-xs text-cmuted">{DOC_TYPE_LABEL[assignment.docType]} <span className="num">· {assignment.letterNo}</span><span className="num"> · شناسه <span dir="ltr">{shortId(assignment.id)}</span></span></span>
                  </span>
                  <ChevronLeft size={18} className="mt-1 shrink-0 text-cmuted" aria-hidden />
                </span>
                <span className="mt-4 flex flex-wrap items-center gap-2">
                  <Badge tone={STATUS_TONE[assignment.status]}>{ASSIGNMENT_STATUS_LABEL[assignment.status]}</Badge>
                  <span className="num mr-auto flex items-center gap-1 text-xs text-csoft"><CalendarDays size={14} aria-hidden />{fmtJDate(assignment.deadlineDateKey)}</span>
                </span>
                <span className="mt-4 flex items-center gap-3 text-xs text-cmuted">
                  <span>پیشرفت</span><span className="h-1.5 flex-1 overflow-hidden rounded-full bg-ccard2"><span className="block h-full rounded-full bg-cprimary" style={{ width: `${Math.max(0, Math.min(100, assignment.progress))}%` }} /></span>
                  <span className="num font-bold text-csoft">{toFa(assignment.progress)}٪</span>
                </span>
                {assignment.status !== "archived" && <span className="mt-2 block text-xs text-cmuted">{deadline.text}</span>}
              </button>
              <div className="flex justify-end gap-2 border-t border-cborder px-4 py-2">
                <button type="button" onClick={() => void openEdit(assignment)} className="inline-flex min-h-10 items-center gap-1.5 rounded-lg px-3 text-xs font-bold text-csoft hover:bg-ccard2"><Pencil size={15} aria-hidden /> ویرایش</button>
                <button type="button" onClick={() => setMenuTarget(assignment)} className="inline-flex min-h-10 items-center gap-1.5 rounded-lg px-3 text-xs font-bold text-cprimary hover:bg-cprimary-soft"><MoreHorizontal size={17} aria-hidden /> اقدامات</button>
              </div>
            </article>
          );
        })}
      </div>

      <div className="hidden overflow-x-auto px-4 pb-4 lg:block">
        <table className="w-full min-w-[950px] border-separate border-spacing-y-2 text-right">
          <thead>
            <tr className="text-center text-[14px] font-bold text-csoft">
              <th scope="col" className="px-4 py-3">ردیف</th>
              <th scope="col" className="px-3 py-3">شناسه</th>
              {([
                ["title", "تکلیف / سند"], ["status", "وضعیت"],
                ["deadline", "مهلت اقدام"], ["progress", "پیشرفت"],
              ] as const).map(([key, label]) => (
                <th key={key} scope="col" className="px-3 py-3" aria-sort={sort === key ? (sortDir === "asc" ? "ascending" : "descending") : undefined}>
                  <button type="button" onClick={() => onSort(key)} className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-lg px-2 transition-colors hover:bg-cprimary-soft hover:text-cprimary">
                    {label}
                    {sort === key ? (sortDir === "asc" ? <ArrowUp size={15} aria-hidden /> : <ArrowDown size={15} aria-hidden />) : <ArrowUpDown size={15} className="text-cmuted" aria-hidden />}
                  </button>
                </th>
              ))}
              <th scope="col" className="px-4 py-3">عملیات</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((assignment, index) => {
              const deadline = deadlineInfo(assignment, new Date(now));
              const progress = Math.max(0, Math.min(100, assignment.progress));
              return (
                <tr key={assignment.id} onClick={() => void openDetail(assignment)} className="cursor-pointer bg-ccard2/50 transition-colors hover:bg-cprimary-soft/40">
                  <td className="num rounded-r-xl border-y border-r border-cborder px-4 py-4 text-sm font-bold text-cmuted">{toFa((meta.page - 1) * meta.pageSize + index + 1)}</td>
                  <td className="border-y border-cborder px-3 py-4">
                    <button
                      type="button"
                      onClick={(event) => { event.stopPropagation(); copyId(assignment.id); }}
                      title={`کپی شناسهٔ کامل: ${assignment.id}`}
                      aria-label={`کپی شناسهٔ تکلیف ${shortId(assignment.id)}`}
                      className="num inline-flex cursor-pointer items-center gap-1 rounded-lg border border-cborder bg-ccard px-2 py-1 text-[12px] font-bold text-cmuted transition-colors duration-200 hover:border-cprimary/50 hover:text-cprimary motion-reduce:transition-none"
                      dir="ltr"
                    >
                      <Copy size={12} aria-hidden />
                      {shortId(assignment.id)}
                    </button>
                  </td>
                  <td className="border-y border-cborder px-4 py-4">
                    <div className="flex min-w-[240px] items-center gap-3">
                      <span className="min-w-0">
                        <button type="button" onClick={(event) => { event.stopPropagation(); void openDetail(assignment); }} className="block max-w-[440px] whitespace-normal break-words text-right text-sm font-extrabold leading-6 text-ctext hover:text-cprimary">{assignment.title}</button>
                        <span className="mt-1.5 block text-xs font-medium text-cmuted">{DOC_TYPE_LABEL[assignment.docType]} <span className="num">· {assignment.letterNo}</span></span>
                      </span>
                    </div>
                  </td>
                  <td className="border-y border-cborder px-4 py-4"><Badge tone={STATUS_TONE[assignment.status]}>{ASSIGNMENT_STATUS_LABEL[assignment.status]}</Badge></td>
                  <td className="border-y border-cborder px-4 py-4"><span className="num block whitespace-nowrap text-sm font-bold text-csoft">{fmtJDate(assignment.deadlineDateKey)}</span>{assignment.status !== "archived" && <span className={"mt-1.5 block whitespace-nowrap text-xs font-bold " + (deadline.tone === "late" ? "text-cdanger" : deadline.tone === "soon" ? "text-cwarn" : "text-cmuted")}>{deadline.text}</span>}</td>
                  <td className="border-y border-cborder px-4 py-4"><div className="min-w-[100px]"><span className="num block text-xs font-bold text-csoft">{toFa(assignment.progress)}٪</span><span className="mt-2 block h-1.5 overflow-hidden rounded-full bg-cborder"><span className="block h-full rounded-full bg-cprimary" style={{ width: `${progress}%` }} /></span></div></td>
                  <td className="rounded-l-xl border-y border-l border-cborder px-4 py-4"><div className="flex justify-end gap-2" onClick={(event) => event.stopPropagation()}><button type="button" onClick={() => void openEdit(assignment)} className="flex h-10 w-10 items-center justify-center rounded-xl border border-cborder bg-ccard text-csoft hover:border-cprimary hover:text-cprimary" aria-label={`ویرایش ${assignment.title}`}><Pencil size={16} aria-hidden /></button><button type="button" onClick={() => setMenuTarget(menuTarget?.id === assignment.id ? null : assignment)} className="flex h-10 w-10 items-center justify-center rounded-xl border border-cborder bg-ccard text-csoft hover:border-cprimary hover:text-cprimary" aria-label={`اقدام‌های ${assignment.title}`}><MoreHorizontal size={18} aria-hidden /></button></div></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-cborder px-4 pt-4">
        <label className="flex items-center gap-2 text-sm font-bold text-csoft">
          تعداد در هر صفحه
          <select value={pageSize} onChange={(event) => { setPage(1); setPageSize(Number(event.target.value)); }} className="num rounded-xl border border-cborder bg-ccard2 px-3 py-2 text-ctext" aria-label="تعداد تکالیف در هر صفحه">
            {[10, 25, 50, 100].map((size) => <option key={size} value={size}>{toFa(size)}</option>)}
          </select>
        </label>
        <span className="num text-sm text-cmuted">نمایش {toFa((meta.page - 1) * meta.pageSize + 1)} تا {toFa((meta.page - 1) * meta.pageSize + rows.length)} از {toFa(meta.total)} مورد</span>
      </div>
      <AdminPagination page={meta.page} pageSize={meta.pageSize} total={meta.total} onPageChange={setPage} />
    </>
  );
}
