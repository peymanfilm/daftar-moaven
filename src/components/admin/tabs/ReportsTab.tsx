"use client";

// تب گزارش‌ها — تحلیل تحقق تکالیف، تأخیرها، توزیع جلسات و بار کاری
//
// نمودارها با HTML/CSS تخت ساخته شده‌اند (بدون کتابخانهٔ جدید و بدون گرادیان).

import { useEffect, useState } from "react";
import { RefreshCw, BarChart3, Download } from "lucide-react";
import { toast } from "sonner";
import { fetchStats, type AdminStats } from "@/lib/admin-api";
import { errorMessage } from "@/lib/api";
import { MEETING_TYPE_LABEL, type MeetingType } from "@/lib/types";
import { toFa } from "@/lib/format";
import { fmtJFull } from "@/lib/jalali";
import { AdminButton, AdminCard, AdminPagination, CardHeader, EmptyState, TableWrap, Td, Th } from "../ui";

export function ReportsTab() {
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [busy, setBusy] = useState(false);
  const [page, setPage] = useState(1);
  const PAGE_SIZE = 10;

  const load = async () => {
    setBusy(true);
    try {
      setStats(await fetchStats());
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  /** خروجی CSV از بار کاری — تحلیل در اکسل (بدون وابستگی جدید) */
  const exportWorkload = () => {
    if (!stats) return;
    const header = ["مدیرکل", "عنوان", "فعال", "تأخیردار", "بایگانی"];
    const lines = stats.workload.map((r) => [r.name, r.roleTitle, r.active, r.overdue, r.archived]);
    const csv = [header, ...lines].map((row) => row.join(",")).join("\n");
    // BOM برای نمایش صحیح فارسی در Excel
    const blob = new Blob(["\ufeff" + csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `workload-${stats.todayKey}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success("خروجی CSV دانلود شد");
  };

  if (!stats) {
    return (
      <AdminCard>
        <EmptyState icon={<BarChart3 size={20} />} title="در حال بارگذاری گزارش‌ها..." />
      </AdminCard>
    );
  }

  const maxType = Math.max(1, ...stats.meetings.byType.map((t) => t.count));
  const maxLoad = Math.max(1, ...stats.workload.map((r) => r.active + r.archived));

  const paginatedWorkload = stats.workload.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  return (
    <div className="mx-auto max-w-6xl space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-[11.5px] text-cmuted">
          گزارش تا {fmtJFull(stats.todayKey)}
        </p>
        <div className="flex gap-2">
          <AdminButton onClick={() => void load()} busy={busy}>
            <RefreshCw size={14} />
            بازخوانی
          </AdminButton>
          <AdminButton onClick={exportWorkload}>
            <Download size={14} />
            خروجی CSV
          </AdminButton>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <AdminCard>
          <CardHeader title="وضعیت تکالیف" subtitle="تفکیک بر اساس مرحلهٔ چرخهٔ کارتابل" />
          <div className="space-y-3 px-4 py-4">
            <BarRow label="در حال اقدام" value={stats.assignments.active} total={stats.assignments.total} tone="primary" />
            <BarRow label="در انتظار تمدید" value={stats.assignments.awaitingExt} total={stats.assignments.total} tone="warn" />
            <BarRow
              label="در انتظار اختتام"
              value={stats.assignments.awaitingClosure}
              total={stats.assignments.total}
              tone="warn"
            />
            <BarRow label="بایگانی‌شده" value={stats.assignments.archived} total={stats.assignments.total} tone="success" />
            <div className="grid grid-cols-2 gap-3 pt-1">
              <Metric label="تأخیردار" value={stats.assignments.overdue} tone="danger" />
              <Metric label="نزدیک مهلت" value={stats.assignments.dueSoon} tone="warn" />
            </div>
          </div>
        </AdminCard>

        <AdminCard>
          <CardHeader title="توزیع جلسات بر اساس نوع" subtitle={`${toFa(stats.meetings.total)} جلسهٔ ثبت‌شده`} />
          <div className="space-y-3 px-4 py-4">
            {stats.meetings.byType.length === 0 ? (
              <p className="text-[12px] text-cmuted">داده‌ای موجود نیست</p>
            ) : (
              stats.meetings.byType.map((t) => (
                <BarRow
                  key={t.type}
                  label={MEETING_TYPE_LABEL[t.type as MeetingType] ?? t.type}
                  value={t.count}
                  total={maxType}
                  tone="primary"
                />
              ))
            )}
            <div className="grid grid-cols-3 gap-3 pt-1">
              <Metric label="فعال" value={stats.meetings.scheduled} tone="success" />
              <Metric label="لغوشده" value={stats.meetings.cancelled} tone="danger" />
              <Metric label="پیش‌رو" value={stats.meetings.upcoming} tone="primary" />
            </div>
          </div>
        </AdminCard>
      </div>

      <AdminCard>
        <CardHeader title="بار کاری مدیران" subtitle="میزان تکالیف فعال و بایگانی هر مدیرکل" />
        {stats.workload.length === 0 ? (
          <EmptyState icon={<BarChart3 size={20} />} title="داده‌ای موجود نیست" />
        ) : (
          <>
          <TableWrap>
            <thead>
              <tr>
                <Th>مدیرکل</Th>
                <Th>عنوان</Th>
                <Th>تکالیف فعال</Th>
                <Th>تأخیردار</Th>
                <Th>بایگانی</Th>
                <Th className="w-[220px]">سهم بار کاری</Th>
              </tr>
            </thead>
            <tbody>
              {paginatedWorkload.map((r) => (
                <tr key={r.userId}>
                  <Td className="font-bold">{r.name}</Td>
                  <Td className="text-csoft">{r.roleTitle}</Td>
                  <Td className="num">{toFa(r.active)}</Td>
                  <Td className="num text-cdanger">{r.overdue > 0 ? toFa(r.overdue) : "—"}</Td>
                  <Td className="num text-cmuted">{toFa(r.archived)}</Td>
                  <Td>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-ccard2">
                      <div
                        className="h-full rounded-full bg-cprimary"
                        style={{ width: `${Math.round(((r.active + r.archived) / maxLoad) * 100)}%` }}
                      />
                    </div>
                  </Td>
                </tr>
              ))}
            </tbody>
          </TableWrap>
          <AdminPagination page={page} pageSize={PAGE_SIZE} total={stats.workload.length} onPageChange={setPage} />
        </>)}

      </AdminCard>

      <AdminCard>
        <CardHeader title="نرخ تحقق و تأخیر" subtitle="بر پایهٔ تکالیف خاتمه‌یافته" />
        <div className="grid gap-3 px-4 py-4 sm:grid-cols-3">
          <Metric label="نرخ تحقق به‌موقع" value={stats.assignments.onTimeRate} suffix="٪" tone="success" />
          <Metric label="میانگین روز تأخیر" value={stats.assignments.avgDelayDays} tone="warn" />
          <Metric label="کل تکالیف" value={stats.assignments.total} tone="primary" />
        </div>
      </AdminCard>
    </div>
  );
}

function BarRow({
  label,
  value,
  total,
  tone,
}: {
  label: string;
  value: number;
  total: number;
  tone: "primary" | "warn" | "success";
}) {
  const tones = { primary: "bg-cprimary", warn: "bg-cwarn", success: "bg-csuccess" } as const;
  const pct = total > 0 ? Math.round((value / total) * 100) : 0;
  return (
    <div>
      <div className="mb-1 flex items-center justify-between text-[11.5px]">
        <span className="font-bold text-csoft">{label}</span>
        <span className="num text-cmuted">{toFa(value)}</span>
      </div>
      <div className="h-2 w-full overflow-hidden rounded-full bg-ccard2">
        <div className={`h-full rounded-full ${tones[tone]}`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

function Metric({
  label,
  value,
  suffix = "",
  tone = "primary",
}: {
  label: string;
  value: number;
  suffix?: string;
  tone?: "primary" | "success" | "warn" | "danger";
}) {
  const tones = {
    primary: "text-cprimary",
    success: "text-csuccess",
    warn: "text-cwarn",
    danger: "text-cdanger",
  } as const;
  return (
    <div className="rounded-xl border border-cborder bg-ccard2 px-3 py-3">
      <p className={`num text-[20px] font-extrabold ${tones[tone]}`}>
        {toFa(value)}
        {suffix}
      </p>
      <p className="mt-0.5 text-[10.5px] text-cmuted">{label}</p>
    </div>
  );
}
