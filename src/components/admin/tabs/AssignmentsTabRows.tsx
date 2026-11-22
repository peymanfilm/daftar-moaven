"use client";

// فهرست تکالیف تب تکالیف — حالت بارگذاری/خالی، کارت‌های موبایل، جدول دسکتاپ
// و صفحه‌بندی سمت سرور. از AssignmentsTab به‌صورت مکانیکی منتقل شده است
// (شناسه‌ها دست‌نخورده).

import { ClipboardList, MoreHorizontal, Pencil } from "lucide-react";
import type { Dispatch, SetStateAction } from "react";
import {
  ASSIGNMENT_STATUS_LABEL,
  DOC_TYPE_LABEL,
  IMPORTANCE_LABEL,
  type Assignment,
} from "@/lib/types";
import { deadlineInfo } from "@/lib/deadlines";
import { fmtJDate } from "@/lib/jalali";
import { ProgressRing } from "@/components/shared/ProgressRing";
import { AdminButton, AdminPagination, Badge, EmptyState, TableWrap, Td, Th } from "../ui";
import { DOC_TYPE_ICON, PAGE_SIZE, STATUS_TONE } from "./AssignmentsTabMeta";

export function AssignmentsTabRows({
  loading,
  rows,
  filterCount,
  query,
  clearFilters,
  now,
  meta,
  setPage,
  menuTarget,
  setMenuTarget,
  openDetail,
  openEdit,
}: {
  loading: boolean;
  rows: Assignment[];
  filterCount: number;
  query: string;
  clearFilters: () => void;
  now: number;
  meta: { page: number; pageSize: number; total: number; hasMore: boolean };
  setPage: Dispatch<SetStateAction<number>>;
  menuTarget: Assignment | null;
  setMenuTarget: Dispatch<SetStateAction<Assignment | null>>;
  openDetail: (a: Assignment) => Promise<void>;
  openEdit: (a: Assignment) => Promise<void>;
}) {
  return (
        loading ? (
          <EmptyState icon={<ClipboardList size={20} />} title="در حال بارگذاری تکالیف..." />
        ) : rows.length === 0 ? (
          <div className="text-center"><EmptyState icon={<ClipboardList size={20} />} title="تکلیفی یافت نشد" />{(filterCount > 0 || query) && <button type="button" onClick={clearFilters} className="mb-5 text-sm font-bold text-cprimary">پاک‌کردن فیلترها و نمایش همه</button>}</div>
        ) : (
          <>
          <div className="space-y-2 p-3 md:hidden">
            {rows.map((a) => {
              const TypeIcon = DOC_TYPE_ICON[a.docType];
              const dl = deadlineInfo(a, new Date(now));
              return (
                <div key={a.id} className="rounded-2xl border border-cborder bg-ccard2/40">
                  <button type="button" onClick={() => void openDetail(a)} className="w-full p-4 text-right focus-visible:outline-2 focus-visible:outline-cprimary">
                    <div className="flex items-start gap-3">
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-cprimary-soft text-cprimary"><TypeIcon size={18} /></span>
                      <span className="min-w-0 flex-1"><span className="block font-bold text-ctext">{a.title}</span><span className="mt-1 block text-xs text-cmuted">{DOC_TYPE_LABEL[a.docType]} {a.letterNo && <span className="num"> · {a.letterNo}</span>}</span></span>
                      <ProgressRing value={a.progress} size={48} stroke={4} />
                    </div>
                    <div className="mt-4 flex flex-wrap items-center gap-2">
                      <Badge tone={STATUS_TONE[a.status]}>{ASSIGNMENT_STATUS_LABEL[a.status]}</Badge>
                      <Badge tone={a.importance === "critical" ? "danger" : a.importance === "urgent" ? "warn" : "neutral"}>{IMPORTANCE_LABEL[a.importance]}</Badge>
                      <span className="num mr-auto text-xs text-csoft">{fmtJDate(a.deadlineDateKey)}{a.status !== "archived" && ` · ${dl.text}`}</span>
                    </div>
                  </button>
                  <div className="flex justify-end gap-2 border-t border-cborder px-3 py-2">
                    <AdminButton tone="ghost" onClick={() => void openEdit(a)}><Pencil size={14} /> ویرایش</AdminButton>
                    <AdminButton tone="ghost" onClick={() => setMenuTarget(a)}><MoreHorizontal size={16} /> اقدامات</AdminButton>
                  </div>
                </div>
              );
            })}
          </div>
          <div className="hidden md:block">
          <TableWrap>
            <thead>
              <tr>
                <Th>موضوع</Th>
                <Th>نوع سند</Th>
                <Th>شماره</Th>
                <Th>اهمیت</Th>
                <Th>مهلت</Th>
                <Th>پیشرفت</Th>
                <Th>وضعیت</Th>
                <Th>عملیات</Th>
              </tr>
            </thead>
            <tbody>
              {rows.map((a) => {
                const dl = deadlineInfo(a, new Date(now));
                return (
                  <tr key={a.id} onClick={() => void openDetail(a)} className="cursor-pointer transition-colors hover:bg-ccard2/40">
                    <Td className="max-w-[340px]">
                      <span className="flex items-center gap-2">
                        <span
                          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-cprimary-soft text-cprimary"
                          aria-hidden
                        >
                          {(() => {
                            const TypeIcon = DOC_TYPE_ICON[a.docType];
                            return <TypeIcon size={14} />;
                          })()}
                        </span>
                        <button type="button" onClick={(event) => { event.stopPropagation(); void openDetail(a); }} className="block min-w-0 flex-1 truncate text-right font-bold focus-visible:outline-2 focus-visible:outline-cprimary">{a.title}</button>
                      </span>
                    </Td>
                    <Td className="text-csoft">{DOC_TYPE_LABEL[a.docType]}</Td>
                    <Td>
                      <span dir="ltr" className="num block text-left text-[13.5px] text-csoft">
                        {a.letterNo}
                      </span>
                    </Td>
                    <Td>
                      <Badge
                        tone={a.importance === "critical" ? "danger" : a.importance === "urgent" ? "warn" : "neutral"}
                      >
                        {IMPORTANCE_LABEL[a.importance]}
                      </Badge>
                    </Td>
                    <Td>
                      <span className="num block text-[13.5px] text-csoft">{fmtJDate(a.deadlineDateKey)}</span>
                      {a.status !== "archived" && (
                        <span
                          className={
                            "num text-[12px] font-bold " +
                            (dl.tone === "late"
                              ? "text-cdanger"
                              : dl.tone === "soon"
                                ? "text-cwarn"
                                : "text-csuccess")
                          }
                        >
                          {dl.text}
                        </span>
                      )}
                    </Td>
                    <Td>
                      <ProgressRing value={a.progress} size={46} stroke={4} />
                    </Td>
                    <Td>
                      <Badge tone={STATUS_TONE[a.status]}>{ASSIGNMENT_STATUS_LABEL[a.status]}</Badge>
                    </Td>
                    <Td>
                      <div className="flex items-center justify-end gap-1.5" onClick={(event) => event.stopPropagation()}>
                        <AdminButton
                          tone="ghost"
                          className="px-2 py-1 text-[13px]"
                          onClick={() => void openEdit(a)}
                        >
                          <Pencil size={13} />
                          ویرایش
                        </AdminButton>
                        <button
                          type="button"
                          onClick={(event) => { event.stopPropagation(); setMenuTarget(menuTarget?.id === a.id ? null : a); }}
                          className="flex h-7 w-7 items-center justify-center rounded-lg border border-cborder bg-ccard2 text-csoft transition-colors hover:border-cprimary/50 hover:text-cprimary"
                          aria-label="اقدام‌های تکلیف"
                        >
                          <MoreHorizontal size={14} />
                        </button>
                      </div>
                    </Td>
                  </tr>
                );
              })}
            </tbody>
          </TableWrap>
          </div>
          {/* صفحه‌بندی سمت سرور — total از شمارش کل مجموعهٔ فیلترشده */}
          <AdminPagination page={meta.page} pageSize={PAGE_SIZE} total={meta.total} onPageChange={setPage} />
        </>
        )
  );
}
