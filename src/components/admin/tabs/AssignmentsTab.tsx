"use client";

// تب مدیریت تکالیف و مصوبات — فهرست کامل، فیلتر وضعیت/اهمیت، ویرایش و تمام
// اقدام‌های چرخهٔ کارتابل (پیشرفت، تمدید، اختتام، تذکر، خاتمه و بازگشایی).
//
// پنل مستقیماً با همان API سرور موبایل کار می‌کند تا نگاشت UI و کنترل دسترسی
// هم‌روند بماند.
//
// صفحه‌بندی سمت سرور: فیلتر/جست‌وجو/مرتب‌سازی روی «کل مجموعهٔ مجاز» در سرور
// اجرا می‌شود (نه فقط ردیف‌های صفحهٔ جاری)؛ شمارنده‌های کاشی‌ها (facets) نیز از
// سرور می‌آید تا با صفحه‌بندی تغییر نکنند. متن‌های سنگین سند (زمینهٔ نامه، متن
// مصوبه، شرح ابلاغیه، ساعت دستور) از پاسخ فهرست حذف شده‌اند و هنگام ویرایش/
// جزئیات از مسیر جزئیات واکشی می‌شود.
//
// بخش‌های نمایشی به کامپوننت‌های خواهر در همین پوشه منتقل شده‌اند
// (AssignmentsTabTiles/Filters/Rows/Dialogs، AnalyticsTile و AssignmentsTabMeta)
//؛ وضعیت، واکشی و همهٔ کنش‌ها همین‌جا می‌مانند.

import { useEffect, useState } from "react";
import { FileSpreadsheet, Info, Plus } from "lucide-react";
import { toast } from "sonner";
import { hasPerm } from "@/lib/menu-registry";
import { fetchAllUsers } from "@/lib/admin-api";
import { errorMessage } from "@/lib/api";
import { type Assignment, type DocType } from "@/lib/types";
import { addDaysKey, dateToKey } from "@/lib/jalali";
import { useNow } from "@/hooks/use-now";
import {
  fetchAssignmentsPage,
  fetchAssignmentDetail,
  type AssignmentListFacets,
  type AssignmentListFilter,
  type ServerUser,
} from "@/lib/endpoints";
import { toFa } from "@/lib/format";
import { AdminButton, AdminCard, CardHeader } from "../ui";
import { type ActionKind } from "../assignments";
import { PAGE_SIZE, type ImportanceFilter, type StatusFilter } from "./AssignmentsTabMeta";
import { AssignmentsTabTiles } from "./AssignmentsTabTiles";
import { AssignmentsTabFilters } from "./AssignmentsTabFilters";
import { AssignmentsTabRows } from "./AssignmentsTabRows";
import { AssignmentsTabDialogs } from "./AssignmentsTabDialogs";

/** تأخیر ارسال جست‌وجو به سرور — تایپ سریع نباید طوفان درخواست بسازد */
const SEARCH_DEBOUNCE_MS = 300;

export function AssignmentsTab({ me }: { me: ServerUser }) {
  // ردیف‌های صفحهٔ جاری — از سرور با فیلترهای کامل می‌آید
  const [rows, setRows] = useState<Assignment[]>([]);
  const [meta, setMeta] = useState<{ page: number; pageSize: number; total: number; hasMore: boolean }>({
    page: 1,
    pageSize: 12,
    total: 0,
    hasMore: false,
  });
  // شمارنده‌های کلی — همان کاشی‌های قبلی، اکنون از سرور (مستقل از صفحهٔ جاری)
  const [facets, setFacets] = useState<AssignmentListFacets | null>(null);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  // متن تأخیرشده که واقعاً به سرور می‌رود
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [status, setStatus] = useState<StatusFilter>("");
  const [importance, setImportance] = useState<ImportanceFilter>("");
  const [docType, setDocType] = useState<DocType | "">("");
  // فیلترهای سمت سرور (مسئول / بازهٔ مهلت / مرتب‌سازی)
  const [assignee, setAssignee] = useState("");
  const [range, setRange] = useState<"" | "week" | "month" | "overdue" | "dueSoon">("");
  const [sort, setSort] = useState<"deadline" | "created" | "priority">("deadline");
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [page, setPage] = useState(1);
  const [createOpen, setCreateOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<Assignment | null>(null);
  const [detail, setDetail] = useState<Assignment | null>(null);
  const [detailId, setDetailId] = useState<string | null>(null);
  const [menuTarget, setMenuTarget] = useState<Assignment | null>(null);
  const [action, setAction] = useState<{ a: Assignment; kind: ActionKind } | null>(null);
  const [users, setUsers] = useState<ServerUser[]>([]);
  const now = useNow(30_000);

  // تأخیر جست‌وجو — تغییر متن بلافاصله درخواست نمی‌زند
  useEffect(() => {
    const t = setTimeout(() => setDebouncedQuery(query.trim()), SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(t);
  }, [query]);

  // کاربران فقط یک‌بار بارگذاری می‌شوند — کاربران بایگانی‌شده هم برای
  // فیلتر مسئول و جست‌وجوی نام مدیرکلِ زمان ثبت لازم‌اند (سابقهٔ تکالیف قدیمی)
  useEffect(() => {
    void (async () => {
      try {
        setUsers(await fetchAllUsers(true));
      } catch (error) {
        toast.error(errorMessage(error));
      }
    })();
  }, []);

  // فیلترهای سمت سرور — هر تغییر فیلتر/جست‌وجو صفحه به ۱ بازنشانی می‌شود
  const buildFilter = (): AssignmentListFilter => {
    const todayKey = dateToKey(new Date());
    const rangeFilter: Partial<AssignmentListFilter> =
      range === "week"
        ? { from: todayKey, to: addDaysKey(todayKey, 7) }
        : range === "month"
          ? { from: todayKey, to: addDaysKey(todayKey, 30) }
          : range === "overdue"
            ? { overdue: true }
            : range === "dueSoon"
              ? { dueSoon: true }
              : {};
    return {
      ...(status ? { status } : {}),
      ...(importance ? { importance } : {}),
      ...(docType ? { docType } : {}),
      ...(debouncedQuery ? { q: debouncedQuery } : {}),
      ...(assignee ? { mainDgId: assignee } : {}),
      sort,
      ...rangeFilter,
      includeArchived: true,
    };
  };

  // واکشی صفحهٔ جاری + شمارنده‌ها؛ فیلتر/جست‌وجو/مرتب‌سازی روی کل مجموعهٔ مجاز
  // در سرور اعمال می‌شود — نه صرفاً رکوردهای همین صفحه
  useEffect(() => {
    let alive = true;
    void (async () => {
      try {
        const res = await fetchAssignmentsPage(buildFilter(), page, {
          pageSize: PAGE_SIZE,
          includeFacets: true,
        });
        if (!alive) return;
        setRows(res.items);
        setMeta({ page: res.meta.page, pageSize: res.meta.pageSize, total: res.meta.total, hasMore: res.meta.hasMore });
        if (res.meta.facets) setFacets(res.meta.facets);
      } catch (error) {
        toast.error(errorMessage(error));
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => {
      alive = false;
    };
    // buildFilter هر رندر نو ساخته می‌شود — وابستگی‌ها صریح نگه داشته می‌شوند
  }, [page, status, importance, docType, debouncedQuery, assignee, range, sort]);

  // تغییر هر فیلتر → صفحهٔ اول (سرور با همان فیلتر جدید پاسخ می‌دهد)
  useEffect(() => {
    setPage(1);
  }, [status, importance, docType, debouncedQuery, assignee, range, sort]);

  const reload = async () => {
    try {
      const res = await fetchAssignmentsPage(buildFilter(), page, {
        pageSize: PAGE_SIZE,
        includeFacets: true,
      });
      setRows(res.items);
      setMeta({ page: res.meta.page, pageSize: res.meta.pageSize, total: res.meta.total, hasMore: res.meta.hasMore });
      if (res.meta.facets) setFacets(res.meta.facets);
    } catch (error) {
      toast.error(errorMessage(error));
    }
  };

  // شمارنده‌ها از facets سرور — همان فرمول دقیقه‌ای قبلی، مستقل از صفحهٔ جاری
  const overdueCount = facets?.overdue ?? 0;
  const filterCount = [status, importance, assignee, range, docType].filter(Boolean).length;
  const clearFilters = () => {
    setQuery("");
    setStatus("");
    setImportance("");
    setAssignee("");
    setRange("");
    setDocType("");
    setSort("deadline");
  };

  // ویرایش/جزئیات: متن‌های سنگین سند از مسیر جزئیات واکشی می‌شود
  const openEdit = async (a: Assignment) => {
    try {
      const full = await fetchAssignmentDetail(a.id);
      setEditTarget(full.assignment);
    } catch (error) {
      toast.error(errorMessage(error));
    }
  };
  const openDetail = async (a: Assignment) => {
    setDetailId(a.id);
    try {
      const full = await fetchAssignmentDetail(a.id);
      setDetail(full.assignment);
    } catch (error) {
      toast.error(errorMessage(error));
      setDetail(null);
      setDetailId(null);
    }
  };
  const closeDetail = () => {
    setDetailId(null);
    setDetail(null);
  };

  return (
    <div className="space-y-4">
      {/* کاشی‌های آمار — کلیک روی هر کاشی همان فیلتر را اعمال می‌کند؛ مقادیر از سرور */}
      <AssignmentsTabTiles
        facets={facets}
        status={status}
        importance={importance}
        range={range}
        overdueCount={overdueCount}
        setStatus={setStatus}
        setImportance={setImportance}
        setRange={setRange}
      />
      <AdminCard>
        <CardHeader
          title="تکالیف و مصوبات"
          subtitle={`${toFa(meta.total)} مورد — صفحهٔ ${toFa(meta.page)} از ${toFa(Math.max(1, Math.ceil(meta.total / PAGE_SIZE)))} — ${toFa(overdueCount)} تأخیردار`}
          // دکمهٔ ایجاد — فقط با مجوز assignments.create (مدیرکل ایجاد تکلیف ندارد)
          action={
            hasPerm(me.permissions, "assignments.create") ? (
              <div className="flex items-center gap-2">
                {/* ورود انبوه مصوبات از قالب اکسل — کنار ثبت دستی */}
                <AdminButton onClick={() => setImportOpen(true)}>
                  <FileSpreadsheet size={13} />
                  ورود از اکسل
                </AdminButton>
                <AdminButton tone="primary" onClick={() => setCreateOpen(true)}>
                  <Plus size={13} />
                  تکلیف جدید
                </AdminButton>
              </div>
            ) : undefined
          }
        />

        <AssignmentsTabFilters
          query={query}
          setQuery={setQuery}
          filtersOpen={filtersOpen}
          setFiltersOpen={setFiltersOpen}
          filterCount={filterCount}
          clearFilters={clearFilters}
          status={status}
          setStatus={setStatus}
          importance={importance}
          setImportance={setImportance}
          assignee={assignee}
          setAssignee={setAssignee}
          range={range}
          setRange={setRange}
          sort={sort}
          setSort={setSort}
          users={users}
          docType={docType}
          setDocType={setDocType}
        />

        <AssignmentsTabRows
          loading={loading}
          rows={rows}
          filterCount={filterCount}
          query={query}
          clearFilters={clearFilters}
          now={now}
          meta={meta}
          setPage={setPage}
          menuTarget={menuTarget}
          setMenuTarget={setMenuTarget}
          openDetail={openDetail}
          openEdit={openEdit}
        />

      </AdminCard>

      <AssignmentsTabDialogs
        me={me}
        users={users}
        docType={docType}
        createOpen={createOpen}
        setCreateOpen={setCreateOpen}
        importOpen={importOpen}
        setImportOpen={setImportOpen}
        menuTarget={menuTarget}
        setMenuTarget={setMenuTarget}
        action={action}
        setAction={setAction}
        editTarget={editTarget}
        setEditTarget={setEditTarget}
        detailId={detailId}
        detail={detail}
        closeDetail={closeDetail}
        reload={reload}
        openEdit={openEdit}
      />

      <p className="flex items-center gap-1.5 px-1 text-[13px] text-cmuted">
        <Info size={13} />
        ویرایش و اقدام‌های چرخهٔ کارتابل (پیشرفت، تمدید، اختتام، تذکر، خاتمه، بازگشایی و حذف) از همین صفحه قابل انجام است.
      </p>
    </div>
  );
}
