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
import { fetchAllAssignments, fetchAllMissions, fetchAllUsers } from "@/lib/admin-api";
import { errorMessage } from "@/lib/api";
import {
  ASSIGNMENT_STATUS_LABEL,
  DOC_TYPE_LABEL,
  IMPORTANCE_LABEL,
  type Assignment,
  type AssignmentStatus,
  type Importance,
} from "@/lib/types";
import { fmtJDate } from "@/lib/jalali";
import { deadlineInfo, minutesToDeadline } from "@/lib/deadlines";
import { useNow } from "@/hooks/use-now";
import type { ServerUser } from "@/lib/endpoints";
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

const STATUS_TONE: Record<AssignmentStatus, "primary" | "warn" | "success" | "neutral"> = {
  active: "primary",
  awaiting_ext: "warn",
  awaiting_closure: "warn",
  archived: "neutral",
};

export function AssignmentsTab() {
  const [rows, setRows] = useState<Assignment[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<StatusFilter>("");
  const [importance, setImportance] = useState<ImportanceFilter>("");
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

  useEffect(() => {
    void (async () => {
      try {
        const [rs, us, ms] = await Promise.all([fetchAllAssignments(), fetchAllUsers(), fetchAllMissions()]);
        setRows(rs);
        setUsers(us);
        setMissions(ms);
      } catch (error) {
        toast.error(errorMessage(error));
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return rows.filter((a) => {
      if (status && a.status !== status) return false;
      if (importance && a.importance !== importance) return false;
      if (!q) return true;
      return (
        a.title.toLowerCase().includes(q) ||
        a.letterNo.toLowerCase().includes(q) ||
        (a.docContext ?? "").toLowerCase().includes(q)
      );
    });
  }, [rows, query, status, importance]);

  useEffect(() => {
    setPage(1);
  }, [query, status, importance]);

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
    <div className="mx-auto max-w-6xl space-y-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <AnalyticsTile label="در حال اقدام" value={analytics.byStatus.active} tone="text-cprimary" />
        <AnalyticsTile label="در انتظار تمدید" value={analytics.byStatus.awaiting_ext} tone="text-cwarn" />
        <AnalyticsTile label="در انتظار اختتام" value={analytics.byStatus.awaiting_closure} tone="text-cwarn" />
        <AnalyticsTile label="بایگانی‌شده" value={analytics.byStatus.archived} tone="text-csuccess" />
      </div>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <AnalyticsTile label="تأخیردار" value={overdueCount} tone="text-cdanger" />
        <AnalyticsTile label="نزدیک مهلت (۴۸ ساعت)" value={analytics.dueSoon} tone="text-cwarn" />
        <AnalyticsTile label="عادی" value={analytics.byImportance.normal} tone="text-cprimary" />
        <AnalyticsTile
          label="فوری / آنی و حائز اهمیت"
          value={analytics.byImportance.urgent + analytics.byImportance.critical}
          tone="text-cdanger"
        />
      </div>
      <AdminCard>
        <CardHeader
          title="تکالیف و مصوبات"
          subtitle={`${toFa(rows.length)} مورد ثبت‌شده — ${toFa(overdueCount)} تأخیردار`}
          action={
            <AdminButton tone="primary" onClick={() => setCreateOpen(true)}>
              <Plus size={13} />
              تکلیف جدید
            </AdminButton>
          }
        />

        <div className="flex flex-wrap gap-3 border-b border-cborder px-4 py-3">
          <div className="flex min-w-[200px] flex-1 items-center gap-2 rounded-xl border border-cborder bg-ccard2 px-3 py-2">
            <Search size={15} className="shrink-0 text-cmuted" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="جست‌وجوی موضوع، شماره یا زمینه..."
              className="w-full bg-transparent text-[12px] font-semibold outline-none placeholder:text-cmuted/70"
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
                      <span dir="ltr" className="num block text-left text-[11.5px] text-csoft">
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
                      <span className="num block text-[11.5px] text-csoft">{fmtJDate(a.deadlineDateKey)}</span>
                      {a.status !== "archived" && (
                        <span
                          className={
                            "num text-[10px] font-bold " +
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
                        <span className="num text-[11px] text-csoft">{toFa(a.progress)}٪</span>
                      </div>
                    </Td>
                    <Td>
                      <Badge tone={STATUS_TONE[a.status]}>{ASSIGNMENT_STATUS_LABEL[a.status]}</Badge>
                    </Td>
                    <Td>
                      <div className="flex items-center justify-end gap-1.5">
                        <AdminButton
                          tone="ghost"
                          className="px-2 py-1 text-[11px]"
                          onClick={() => setDetailId(a.id)}
                        >
                          <Eye size={13} />
                          جزئیات
                        </AdminButton>
                        <AdminButton
                          tone="ghost"
                          className="px-2 py-1 text-[11px]"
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
          missions={missions}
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

      <p className="flex items-center gap-1.5 px-1 text-[11px] text-cmuted">
        <Info size={13} />
        ویرایش و اقدام‌های چرخهٔ کارتابل (پیشرفت، تمدید، اختتام، تذکر، خاتمه و بازگشایی) از همین صفحه قابل انجام است.
      </p>
    </div>
  );
}

function AnalyticsTile({ label, value, tone }: { label: string; value: number; tone: string }) {
  return (
    <div className="rounded-2xl border border-cborder bg-ccard px-4 py-3">
      <p className={`num text-[22px] font-extrabold leading-7 ${tone}`}>{toFa(value)}</p>
      <p className="mt-0.5 text-[10.5px] text-cmuted">{label}</p>
    </div>
  );
}
