"use client";

// تب مدیریت تکالیف و مصوبات — فهرست کامل، فیلتر وضعیت/اهمیت و میان‌بر به شناسنامه
//
// پنل، تکلیف را از مسیرهای موجود چرخهٔ کارتابل مدیریت می‌کند؛ در اینجا نمای
// کلان برای رصد و پیگیری ارائه می‌شود (ثبت و اکشن‌های چرخه در اپ موبایل).

import { useEffect, useMemo, useState } from "react";
import { Search, ClipboardList, ExternalLink } from "lucide-react";
import { toast } from "sonner";
import { fetchAllAssignments } from "@/lib/admin-api";
import { errorMessage } from "@/lib/api";
import { ASSIGNMENT_STATUS_LABEL, DOC_TYPE_LABEL, IMPORTANCE_LABEL, type Assignment, type AssignmentStatus, type Importance } from "@/lib/types";
import { toFa } from "@/lib/format";
import { fmtJDate } from "@/lib/jalali";
import { deadlineInfo, minutesToDeadline } from "@/lib/deadlines";
import { useNow } from "@/hooks/use-now";
import {
  AdminCard,
  AdminSelect,
  Badge,
  CardHeader,
  EmptyState,
  TableWrap,
  Td,
  Th,
} from "../ui";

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
  const now = useNow(30_000);

  useEffect(() => {
    void (async () => {
      try {
        setRows(await fetchAllAssignments());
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

  const overdueCount = rows.filter(
    (a) => a.status !== "archived" && minutesToDeadline(a, new Date(now)) < 0,
  ).length;

  return (
    <div className="mx-auto max-w-6xl space-y-4">
      <AdminCard>
        <CardHeader
          title="تکالیف و مصوبات"
          subtitle={`${toFa(rows.length)} مورد ثبت‌شده — ${toFa(overdueCount)} تأخیردار`}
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
              </tr>
            </thead>
            <tbody>
              {filtered.map((a) => {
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
                  </tr>
                );
              })}
            </tbody>
          </TableWrap>
        )}
      </AdminCard>

      <p className="flex items-center gap-1.5 px-1 text-[11px] text-cmuted">
        <ExternalLink size={13} />
        ثبت و اقدام‌های چرخهٔ کارتابل (پیشرفت، تمدید، اختتام) از اپلیکیشن موبایل انجام می‌شود.
      </p>
    </div>
  );
}
