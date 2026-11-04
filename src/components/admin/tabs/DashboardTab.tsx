"use client";

// تب «داشبورد» — تحلیل مدیریتی
//
// فقط شاخص و گزارش؛ کارهای روزانه و میان‌برها در «صفحه اصلی» هستند تا محتوای
// دو صفحه یکسان نباشد. هر سنجه کلیک‌پذیر است و به فهرست مرتبط می‌رود.

import { useEffect, useState } from "react";
import { AlertTriangle, Archive, CalendarDays, ClipboardList } from "lucide-react";
import { toast } from "sonner";
import { fetchStats, type AdminStats } from "@/lib/admin-api";
import { errorMessage } from "@/lib/api";
import { AdminCard, SectionTitle, StatTile } from "../ui";
import { ReportsTab } from "./ReportsTab";
import type { AdminTabKey } from "../AdminShell";
import { toFa } from "@/lib/format";

export function DashboardTab({ onNavigate }: { onNavigate: (t: AdminTabKey) => void }) {
  const [stats, setStats] = useState<AdminStats | null>(null);

  useEffect(() => {
    void (async () => {
      try {
        setStats(await fetchStats());
      } catch (error) {
        toast.error(errorMessage(error));
      }
    })();
  }, []);

  const awaiting = stats
    ? stats.assignments.awaitingExt + stats.assignments.awaitingClosure
    : undefined;

  return (
    <div className="space-y-5">
      <SectionTitle
        title="شاخص‌های کلیدی"
        subtitle="نمای کلی وضعیت تکالیف و رویدادها — برای جزئیات روی هر سنجه بزنید"
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile
          label="تکالیف فعال"
          value={stats?.assignments.active}
          hint={stats ? `${toFa(awaiting ?? 0)} در انتظار تصمیم` : undefined}
          icon={<ClipboardList size={16} />}
          tone="primary"
          onClick={() => onNavigate("assignments")}
        />
        <StatTile
          label="تأخیردار"
          value={stats?.assignments.overdue}
          hint={stats ? `${toFa(stats.assignments.dueSoon)} مورد نزدیک مهلت` : undefined}
          icon={<AlertTriangle size={16} />}
          tone="danger"
          onClick={() => onNavigate("followups")}
        />
        <StatTile
          label="رویدادها پیش‌رو"
          value={stats?.meetings.upcoming}
          hint={stats ? `${toFa(stats.meetings.today)} رویداد امروز` : undefined}
          icon={<CalendarDays size={16} />}
          tone="info"
          onClick={() => onNavigate("meetings")}
        />
        <StatTile
          label="بایگانی‌شده"
          value={stats?.assignments.archived}
          hint={stats ? `${toFa(stats.assignments.total)} تکلیف ثبت‌شده` : undefined}
          icon={<Archive size={16} />}
          tone="success"
          onClick={() => onNavigate("assignments")}
        />
      </div>

      <AdminCard>
        <div className="p-5">
          <SectionTitle
            title="گزارش‌های تفصیلی"
            subtitle="وضعیت تکالیف، توزیع رویدادها، بار کاری مدیران و نرخ تحقق در موعد"
          />
          <ReportsTab />
        </div>
      </AdminCard>
    </div>
  );
}