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

import { useEffect, useState } from "react";
import {
  ClipboardList,
  Eye,
  FileSpreadsheet,
  FileText,
  Info,
  Megaphone,
  MessageSquareText,
  MoreHorizontal,
  Pencil,
  Plus,
  Search,
  Stamp,
} from "lucide-react";
import { toast } from "sonner";
import { hasPerm } from "@/lib/menu-registry";
import { fetchAllUsers } from "@/lib/admin-api";
import { errorMessage } from "@/lib/api";
import {
  ASSIGNMENT_STATUS_LABEL,
  DOC_TYPE_LABEL,
  IMPORTANCE_LABEL,
  type Assignment,
  type AssignmentStatus,
  type DocType,
  type Importance,
} from "@/lib/types";
import { addDaysKey, dateToKey, fmtJDate } from "@/lib/jalali";
import { deadlineInfo } from "@/lib/deadlines";
import { useNow } from "@/hooks/use-now";
import {
  fetchAssignmentsPage,
  fetchAssignmentDetail,
  type AssignmentListFacets,
  type AssignmentListFilter,
  type ServerUser,
} from "@/lib/endpoints";
import { toFa } from "@/lib/format";

import {
  AdminButton,
  AdminCard,

  AdminPagination,
  AdminSelect,
  Badge,
  CardHeader,
  EmptyState,
  TableWrap,
  Td,
  Th,
} from "../ui";

import {
  AssignmentDetailDialog,
  CreateAssignmentDialog,
  AssignmentActionDialog,
  ActionsMenuDialog,
  ImportAssignmentsDialog,
  type ActionKind,
} from "../assignments";

type StatusFilter = "" | AssignmentStatus;
type ImportanceFilter = "" | Importance;

/** دسته‌های تکالیف — برچسب جمع، هم‌راستا با صفحهٔ تکالیف در اپ موبایل */
const CAT_LABEL: Record<DocType, string> = {
  note: "مکاتبات",
  council: "مصوبات",
  memo: "ابلاغیه‌ها",
  verbal: "دستورات شفاهی",
};

const CAT_ORDER: DocType[] = ["note", "council", "memo", "verbal"];

/** آیکن نوع سند در ستون موضوع — هم‌آیکن با فرم «تکلیف جدید» */
const DOC_TYPE_ICON: Record<DocType, typeof FileText> = {
  note: FileText,
  council: Stamp,
  memo: Megaphone,
  verbal: MessageSquareText,
};

const STATUS_TONE: Record<AssignmentStatus, "primary" | "warn" | "success" | "neutral"> = {
  active: "primary",
  awaiting_ext: "warn",
  awaiting_closure: "warn",
  archived: "neutral",
};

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
  const [page, setPage] = useState(1);
  const [createOpen, setCreateOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<Assignment | null>(null);
  const [detail, setDetail] = useState<Assignment | null>(null);
  const [detailId, setDetailId] = useState<string | null>(null);
  const [menuTarget, setMenuTarget] = useState<Assignment | null>(null);
  const [action, setAction] = useState<{ a: Assignment; kind: ActionKind } | null>(null);
  const [users, setUsers] = useState<ServerUser[]>([]);
  const PAGE_SIZE = 12;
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
    // eslint-disable-next-line react-hooks/exhaustive-deps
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

        <div className="flex flex-wrap gap-3 border-b border-cborder px-4 py-3">
          <div className="flex min-w-[200px] flex-1 items-center gap-2 rounded-xl border border-cborder bg-ccard2 px-3 py-2">
            <Search size={15} className="shrink-0 text-cmuted" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="جست‌وجوی موضوع، شماره، زمینه یا نام مجری..."
              className="w-full bg-transparent text-[14px] font-semibold outline-none placeholder:text-cmuted/70"
            />
          </div>
          <AdminSelect
            value={status}
            onChange={(e) => setStatus(e.target.value as StatusFilter)}
            className="max-w-[190px]"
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
            onChange={(e) => setImportance(e.target.value as ImportanceFilter)}
            className="max-w-[170px]"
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
            className="max-w-[200px]"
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
            className="max-w-[170px]"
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
            className="max-w-[160px]"
            aria-label="مرتب‌سازی"
          >
            <option value="deadline">مرتب‌سازی: مهلت</option>
            <option value="created">مرتب‌سازی: جدیدترین</option>
            <option value="priority">مرتب‌سازی: اولویت</option>
          </AdminSelect>
        </div>

        {/* دسته‌های تکالیف — چهار docType واقعی مدل داده */}
        <div
          className="flex flex-wrap gap-2 border-b border-cborder px-4 py-2.5"
          role="tablist"
          aria-label="دسته‌های تکالیف"
        >
          <button
            role="tab"
            aria-selected={docType === ""}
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
              role="tab"
              aria-selected={docType === t}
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

        {loading ? (
          <EmptyState icon={<ClipboardList size={20} />} title="در حال بارگذاری تکالیف..." />
        ) : rows.length === 0 ? (
          <EmptyState icon={<ClipboardList size={20} />} title="تکلیفی یافت نشد" />
        ) : (
          <>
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
                  <tr key={a.id} className="transition-colors hover:bg-ccard2/40">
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
                        <span className="block min-w-0 flex-1 truncate font-bold">{a.title}</span>
                      </span>
                      {/* شرح اقدام مورد انتظار — تا دو خط زیر موضوع */}
                      {a.expectedAction && (
                        <span
                          className="mt-1.5 block line-clamp-2 text-[12.5px] leading-5 text-cmuted"
                          title={a.expectedAction}
                        >
                          <span className="font-bold text-cprimary/90">اقدام مورد انتظار: </span>
                          {a.expectedAction}
                        </span>
                      )}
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
                      <div className="flex items-center gap-2">
                        <div className="h-1.5 w-16 overflow-hidden rounded-full bg-ccard2">
                          <div
                            className="h-full rounded-full bg-cprimary"
                            style={{ width: `${a.progress}%` }}
                          />
                        </div>
                        <span className="num text-[13px] text-csoft">{toFa(a.progress)}٪</span>
                      </div>
                    </Td>
                    <Td>
                      <Badge tone={STATUS_TONE[a.status]}>{ASSIGNMENT_STATUS_LABEL[a.status]}</Badge>
                    </Td>
                    <Td>
                      <div className="flex items-center justify-end gap-1.5">
                        <AdminButton
                          tone="ghost"
                          className="px-2 py-1 text-[13px]"
                          onClick={() => void openDetail(a)}
                        >
                          <Eye size={13} />
                          جزئیات
                        </AdminButton>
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
                          onClick={() => setMenuTarget(menuTarget?.id === a.id ? null : a)}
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
          {/* صفحه‌بندی سمت سرور — total از شمارش کل مجموعهٔ فیلترشده */}
          <AdminPagination page={meta.page} pageSize={PAGE_SIZE} total={meta.total} onPageChange={setPage} />
        </>)}

      </AdminCard>

      {createOpen && (
        <CreateAssignmentDialog
          users={users}
          onClose={() => setCreateOpen(false)}
          onDone={() => {
            setCreateOpen(false);
            void reload();
          }}
        />
      )}

      {importOpen && (
        <ImportAssignmentsDialog
          users={users}
          onClose={() => setImportOpen(false)}
          onDone={() => {
            setImportOpen(false);
            void reload();
          }}
        />
      )}

      {menuTarget && (
        <ActionsMenuDialog
          a={menuTarget}
          actions={menuTarget.actions}
          onClose={() => setMenuTarget(null)}
          onPick={(kind) => {
            setMenuTarget(null);
            setAction({ a: menuTarget, kind });
          }}
        />
      )}

      {action && (
        <AssignmentActionDialog
          action={action}
          onClose={() => setAction(null)}
          onDone={() => {
            setAction(null);
            void reload();
          }}
        />
      )}

      {editTarget && (
        <CreateAssignmentDialog
          users={users}
          editing={editTarget}
          onClose={() => setEditTarget(null)}
          onDone={() => {
            setEditTarget(null);
            void reload();
          }}
        />
      )}

      {detailId && detail && (
        <AssignmentDetailDialog
          a={detail}
          users={users}
          onClose={closeDetail}
          onEdit={(a) => {
            closeDetail();
            void openEdit(a);
          }}
          onOpenActions={(a) => {
            closeDetail();
            setMenuTarget(a);
          }}
        />
      )}

      <p className="flex items-center gap-1.5 px-1 text-[13px] text-cmuted">
        <Info size={13} />
        ویرایش و اقدام‌های چرخهٔ کارتابل (پیشرفت، تمدید، اختتام، تذکر، خاتمه، بازگشایی و حذف) از همین صفحه قابل انجام است.
      </p>
    </div>
  );
}

function AnalyticsTile({
  label,
  value,
  tone,
  onClick,
  active,
}: {
  label: string;
  value: number;
  tone: string;
  /** اگر داده شود، کاشی کلیک‌پذیر است و همان فیلتر را اعمال/برداشته می‌کند */
  onClick?: () => void;
  /** حالت فعال — فیلتر متناظر همین کاشی در حال اعمال است */
  active?: boolean;
}) {
  const cls =
    "rounded-2xl border bg-ccard px-4 py-3 text-right transition-colors " +
    (active
      ? "border-cprimary bg-cprimary-soft/50 "
      : onClick
        ? "border-cborder cursor-pointer hover:border-cprimary/50 "
        : "border-cborder ");
  const body = (
    <>
      <p className={`num text-[23px] font-extrabold leading-7 ${tone}`}>{toFa(value)}</p>
      <p className="mt-0.5 text-[12.5px] text-cmuted">
        {label}
        {onClick && <span className="mr-1 text-[11px] font-bold text-cprimary/70">{active ? " — فعال" : " — کلیک"}</span>}
      </p>
    </>
  );
  if (!onClick) return <div className={cls}>{body}</div>;
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active || undefined}
      aria-label={`${label}: ${toFa(value)} — ${active ? "برای حذف فیلتر بزنید" : "برای اعمال فیلتر بزنید"}`}
      className={cls}
    >
      {body}
    </button>
  );
}
