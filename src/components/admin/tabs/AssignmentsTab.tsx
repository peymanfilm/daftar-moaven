"use client";

// تب مدیریت تکالیف و مصوبات — فهرست کامل، فیلتر وضعیت/اهمیت، ویرایش و تمام
// اقدام‌های چرخهٔ کارتابل (پیشرفت، تمدید، اختتام، تذکر، خاتمه و بازگشایی).
//
// پنل مستقیماً با همان API سرور موبایل کار می‌کند تا نگاشت UI و کنترل دسترسی
// هم‌روند بماند.

import { useEffect, useMemo, useState } from "react";
import {
  ClipboardList,
  Eye,
  Info,
  MoreHorizontal,
  Pencil,
  Plus,
  Search,
} from "lucide-react";
import { toast } from "sonner";
import { hasPerm } from "@/lib/menu-registry";
import { fetchAllAssignments, fetchAllMissions, fetchAllUsers } from "@/lib/admin-api";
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
import { deadlineInfo, minutesToDeadline } from "@/lib/deadlines";
import { useNow } from "@/hooks/use-now";
import type { AssignmentListFilter, ServerUser } from "@/lib/endpoints";
import type { Mission } from "@/lib/types";
import { toFa } from "@/lib/format";

import {
  AdminButton,
  AdminCard,
  AdminInput,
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
  EditAssignmentDialog,
  AssignmentActionDialog,
  ActionsMenuDialog,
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

const STATUS_TONE: Record<AssignmentStatus, "primary" | "warn" | "success" | "neutral"> = {
  active: "primary",
  awaiting_ext: "warn",
  awaiting_closure: "warn",
  archived: "neutral",
};

export function AssignmentsTab({ me }: { me: ServerUser }) {
  const [rows, setRows] = useState<Assignment[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<StatusFilter>("");
  const [importance, setImportance] = useState<ImportanceFilter>("");
  const [docType, setDocType] = useState<DocType | "">("");
  // فیلترهای سمت سرور (مسئول / بازهٔ مهلت / مرتب‌سازی)
  const [assignee, setAssignee] = useState("");
  const [range, setRange] = useState<"" | "week" | "month" | "overdue" | "dueSoon">("");
  const [sort, setSort] = useState<"deadline" | "created" | "priority">("deadline");
  const [createOpen, setCreateOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<Assignment | null>(null);
  const [detailId, setDetailId] = useState<string | null>(null);
  const [menuTarget, setMenuTarget] = useState<Assignment | null>(null);
  const [action, setAction] = useState<{ a: Assignment; kind: ActionKind } | null>(null);
  const [users, setUsers] = useState<ServerUser[]>([]);
  const [missions, setMissions] = useState<Mission[]>([]);
  const [page, setPage] = useState(1);
  const PAGE_SIZE = 12;
  const now = useNow(30_000);

  const reload = async () => {
    try {
      setRows(await fetchAllAssignments());
    } catch (error) {
      toast.error(errorMessage(error));
    }
  };

  // کاربران و ماموریت‌ها فقط یک‌بار بارگذاری می‌شوند — کاربران بایگانی‌شده هم برای
  // فیلتر مسئول و جست‌وجوی نام مدیرکلِ زمان ثبت لازم‌اند (سابقهٔ تکالیف قدیمی)
  useEffect(() => {
    void (async () => {
      try {
        const [us, ms] = await Promise.all([fetchAllUsers(true), fetchAllMissions()]);
        setUsers(us);
        setMissions(ms);
      } catch (error) {
        toast.error(errorMessage(error));
      }
    })();
  }, []);

  // فهرست تکالیف با فیلترهای سمت سرور (مسئول / بازهٔ مهلت / مرتب‌سازی)
  useEffect(() => {
    let alive = true;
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
    void (async () => {
      try {
        const rs = await fetchAllAssignments({
          ...(assignee ? { mainDgId: assignee } : {}),
          sort,
          ...rangeFilter,
        });
        if (!alive) return;
        setRows(rs);
      } catch (error) {
        toast.error(errorMessage(error));
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => {
      alive = false;
    };
  }, [assignee, sort, range]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return rows.filter((a) => {
      if (docType && a.docType !== docType) return false;
      if (status && a.status !== status) return false;
      if (importance && a.importance !== importance) return false;
      if (!q) return true;
      return (
        a.title.toLowerCase().includes(q) ||
        a.letterNo.toLowerCase().includes(q) ||
        (a.docContext ?? "").toLowerCase().includes(q) ||
        /* جست‌وجو با نام مدیرکل زمان ثبت — حتی پس از جابه‌جایی/بایگانی مدیرکل */
        (a.mainDgName ?? "").toLowerCase().includes(q)
      );
    });
  }, [rows, query, status, importance, docType]);

  useEffect(() => {
    setPage(1);
  }, [query, status, importance, docType, assignee, range, sort]);

  const paginated = useMemo(() => {
    const start = (page - 1) * PAGE_SIZE;
    return filtered.slice(start, start + PAGE_SIZE);
  }, [filtered, page]);

  const detail = detailId ? rows.find((a) => a.id === detailId) ?? null : null;

  const overdueCount = rows.filter(
    (a) => a.status !== "archived" && minutesToDeadline(a, new Date(now)) < 0,
  ).length;

  const analytics = useMemo(() => {
    const byStatus: Record<AssignmentStatus, number> = {
      active: 0,
      awaiting_ext: 0,
      awaiting_closure: 0,
      archived: 0,
    };
    const byImportance: Record<Importance, number> = { normal: 0, urgent: 0, critical: 0 };
    let dueSoon = 0;
    const ref = new Date(now);
    for (const a of rows) {
      byStatus[a.status] += 1;
      byImportance[a.importance] += 1;
      if (a.status !== "archived") {
        const mins = minutesToDeadline(a, ref);
        if (mins >= 0 && mins <= 48 * 60) dueSoon += 1;
      }
    }
    return { byStatus, byImportance, dueSoon };
  }, [rows, now]);

  return (
    <div className="space-y-4">
      {/* کاشی‌های آمار — کلیک روی هر کاشی همان فیلتر را اعمال می‌کند (قابلیت جدید) */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        <AnalyticsTile label="در حال اقدام" value={analytics.byStatus.active} tone="text-cprimary" active={status === "active"} onClick={() => setStatus((s) => (s === "active" ? "" : "active"))} />
        <AnalyticsTile label="در انتظار تمدید" value={analytics.byStatus.awaiting_ext} tone="text-cwarn" active={status === "awaiting_ext"} onClick={() => setStatus((s) => (s === "awaiting_ext" ? "" : "awaiting_ext"))} />
        <AnalyticsTile label="در انتظار اختتام" value={analytics.byStatus.awaiting_closure} tone="text-cwarn" active={status === "awaiting_closure"} onClick={() => setStatus((s) => (s === "awaiting_closure" ? "" : "awaiting_closure"))} />
        <AnalyticsTile label="بایگانی‌شده" value={analytics.byStatus.archived} tone="text-csuccess" active={status === "archived"} onClick={() => setStatus((s) => (s === "archived" ? "" : "archived"))} />
        <AnalyticsTile label="تأخیردار" value={overdueCount} tone="text-cdanger" active={range === "overdue"} onClick={() => setRange((r) => (r === "overdue" ? "" : "overdue"))} />
        <AnalyticsTile label="نزدیک مهلت (۴۸ ساعت)" value={analytics.dueSoon} tone="text-cwarn" active={range === "dueSoon"} onClick={() => setRange((r) => (r === "dueSoon" ? "" : "dueSoon"))} />
        <AnalyticsTile label="عادی" value={analytics.byImportance.normal} tone="text-cprimary" active={importance === "normal"} onClick={() => setImportance((i) => (i === "normal" ? "" : "normal"))} />
        <AnalyticsTile
          label="فوری"
          value={analytics.byImportance.urgent}
          tone="text-cdanger"
          active={importance === "urgent"}
          onClick={() => setImportance((i) => (i === "urgent" ? "" : "urgent"))}
        />
        <AnalyticsTile
          label="آنی و حائز اهمیت"
          value={analytics.byImportance.critical}
          tone="text-cdanger"
          active={importance === "critical"}
          onClick={() => setImportance((i) => (i === "critical" ? "" : "critical"))}
        />
      </div>
      <AdminCard>
        <CardHeader
          title="تکالیف و مصوبات"
          subtitle={`${toFa(rows.length)} مورد ثبت‌شده — ${toFa(overdueCount)} تأخیردار`}
          // دکمهٔ ایجاد — فقط با مجوز assignments.create (مدیرکل ایجاد تکلیف ندارد)
          action={
            hasPerm(me.permissions, "assignments.create") ? (
              <AdminButton tone="primary" onClick={() => setCreateOpen(true)}>
                <Plus size={13} />
                تکلیف جدید
              </AdminButton>
            ) : undefined
          }
        />

        <div className="flex flex-wrap gap-3 border-b border-cborder px-4 py-3">
          <div className="flex min-w-[200px] flex-1 items-center gap-2 rounded-xl border border-cborder bg-ccard2 px-3 py-2">
            <Search size={15} className="shrink-0 text-cmuted" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="جست‌وجوی موضوع، شماره یا زمینه..."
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
        ) : filtered.length === 0 ? (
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
              {paginated.map((a) => {
                const dl = deadlineInfo(a, new Date(now));
                return (
                  <tr key={a.id}>
                    <Td className="max-w-[260px]">
                      <span className="block truncate font-bold">{a.title}</span>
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
                          onClick={() => setDetailId(a.id)}
                        >
                          <Eye size={13} />
                          جزئیات
                        </AdminButton>
                        <AdminButton
                          tone="ghost"
                          className="px-2 py-1 text-[13px]"
                          onClick={() => setEditTarget(a)}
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
          <AdminPagination page={page} pageSize={PAGE_SIZE} total={filtered.length} onPageChange={setPage} />
        </>)}

      </AdminCard>

      {createOpen && (
        <CreateAssignmentDialog
          users={users}
          onClose={() => setCreateOpen(false)}
          onDone={() => {
            setCreateOpen(false);
            void (async () => {
              try {
                setRows(await fetchAllAssignments());
              } catch (error) {
                toast.error(errorMessage(error));
              }
            })();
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
        <EditAssignmentDialog
          a={editTarget}
          users={users}
          missions={missions}
          onClose={() => setEditTarget(null)}
          onDone={() => {
            setEditTarget(null);
            void reload();
          }}
        />
      )}

      {detail && (
        <AssignmentDetailDialog
          a={detail}
          users={users}
          onClose={() => setDetailId(null)}
          onEdit={(a) => {
            setDetailId(null);
            setEditTarget(a);
          }}
          onOpenActions={(a) => {
            setDetailId(null);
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
