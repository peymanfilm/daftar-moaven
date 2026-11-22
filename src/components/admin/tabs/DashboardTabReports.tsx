"use client";

// تب «گزارش‌های مدیریتی» — کارت‌های گزارش استخراجی از داده (بدون نمودار)
// (از DashboardTab جدا شده — انتقال صرف JSX، بدون تغییر منطق)

import type { Dispatch, SetStateAction } from "react";
import {
  AlertTriangle,
  BellRing,
  CalendarClock,
  ClipboardList,
  Flame,
  Gavel,
  Hourglass,
  PauseCircle,
  Workflow,
} from "lucide-react";
import { AdminCard, StatTile } from "../ui";
import { MiniMetric, ReportCard, TextStatRow } from "../dashboard/parts";
import { toFa } from "@/lib/format";
import { DOC_TYPE_LABEL } from "@/lib/types";
import type { AdminTabKey } from "../AdminShell";
import type { DashTab } from "./DashboardTabMeta";
import type { AdminStats } from "@/lib/admin-api";

export function DashboardTabReports({
  stats,
  setTab,
  onNavigate,
}: {
  stats: AdminStats;
  setTab: Dispatch<SetStateAction<DashTab>>;
  onNavigate: (t: AdminTabKey) => void;
}) {
  return (
    <div className="space-y-4">
      {/* نوار تشخیص فوری وضعیت — چهار سنجهٔ دقیق (KPI cards row از الگوی Data-Dense) */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile
          label="تأخیردار"
          value={stats.assignments.overdue}
          hint="از مهلت گذشته"
          icon={<AlertTriangle size={16} />}
          tone="danger"
          onClick={() => onNavigate("followups")}
        />
        <StatTile
          label="در انتظار تصمیم"
          value={stats.assignments.awaitingExt + stats.assignments.awaitingClosure}
          hint="تمدید و اختتام معلق"
          icon={<Hourglass size={16} />}
          tone="warn"
          onClick={() => setTab("reports")}
        />
        <StatTile
          label="بحرانی فعال"
          value={stats.assignments.byImportance.critical}
          hint="آنی و حائز اهمیت"
          icon={<Flame size={16} />}
          tone="info"
          onClick={() => onNavigate("assignments")}
        />
        <StatTile
          label="نرخ نقص اختتام"
          value={stats.insights.cycle.closureDefectRate === null ? "—" : `${toFa(stats.insights.cycle.closureDefectRate)}٪`}
          hint="۹۰ روز اخیر — رد ÷ ثبت"
          icon={<Workflow size={16} />}
          tone="success"
        />
      </div>

      {/* کارت‌های گزارش — فهرست وضعیت با نشان شدت (به‌جای نمودار) */}
      <div className="grid gap-4 lg:grid-cols-2">
        <ReportCard
          icon={Hourglass}
          tone="var(--warn)"
          title="درخواست‌های تمدید معلق"
          subtitle="قدیمی‌ترین نخست — نوبت تصمیم معاون"
          rows={stats.insights.pendingExt}
          chipFor={(r) => (r.days === null ? null : { text: `${toFa(r.days)} روز در انتظار`, tone: r.days >= 3 ? "var(--danger)" : "var(--warn)" })}
          onOpen={() => onNavigate("assignments")}
        />
        <ReportCard
          icon={Gavel}
          tone="var(--cyan)"
          title="درخواست‌های اختتام معلق"
          subtitle="قدیمی‌ترین نخست — نوبت تصمیم دبیرخانه"
          rows={stats.insights.pendingClosure}
          chipFor={(r) => (r.days === null ? null : { text: `${toFa(r.days)} روز در انتظار`, tone: r.days >= 3 ? "var(--danger)" : "var(--warn)" })}
          onOpen={() => onNavigate("assignments")}
        />
        <ReportCard
          icon={PauseCircle}
          tone="var(--warn)"
          title="تکالیف راکد"
          subtitle="فعال با بیش از ۱۴ روز بی‌به‌روزرسانی"
          rows={stats.insights.stale}
          chipFor={(r) => (r.days === null ? null : { text: `${toFa(r.days)} روز رکود`, tone: r.days >= 30 ? "var(--danger)" : "var(--warn)" })}
          onOpen={() => onNavigate("assignments")}
        />
        <ReportCard
          icon={AlertTriangle}
          tone="var(--danger)"
          title="بیشترین تأخیرها"
          subtitle="فعال، مرتب بر اساس کهنه‌ترین مهلت"
          rows={stats.insights.topOverdue}
          chipFor={(r) => (r.days === null ? null : { text: `${toFa(r.days)} روز تأخیر`, tone: "var(--danger)" })}
          onOpen={() => onNavigate("followups")}
        />
        <ReportCard
          icon={Flame}
          tone="var(--danger)"
          title="بحرانی در جریان"
          subtitle="اهمیت «آنی و حائز اهمیت» — نزدیک‌ترین مهلت نخست"
          rows={stats.insights.criticalActive}
          chipFor={(r) => {
            if (r.days === null) return null;
            if (r.days < 0) return { text: `${toFa(-r.days)} روز گذشته`, tone: "var(--danger)" };
            if (r.days === 0) return { text: "مهلت امروز", tone: "var(--warn)" };
            return { text: `${toFa(r.days)} روز مانده`, tone: r.days <= 2 ? "var(--warn)" : "var(--success)" };
          }}
          onOpen={() => onNavigate("assignments")}
        />
        <ReportCard
          icon={CalendarClock}
          tone="var(--cyan)"
          title="پیگیری‌های هفتهٔ جاری"
          subtitle="تعیین‌شده برای ۷ روز آینده"
          rows={stats.insights.followUpsWeek}
          chipFor={(r) => {
            if (r.days === null) return null;
            if (r.days === 0) return { text: "امروز", tone: "var(--warn)" };
            return { text: `${toFa(r.days)} روز دیگر`, tone: "var(--cyan)" };
          }}
          onOpen={() => onNavigate("followups")}
        />
        <ReportCard
          icon={BellRing}
          tone="var(--warn)"
          title="بیشترین تذکر پیامکی"
          subtitle="تکالیف فعالی که بیشترین یادآوری را خورده‌اند — کاندیدای مداخله"
          rows={stats.insights.topReminders}
          onOpen={() => onNavigate("followups")}
        />

        {/* سلامت چرخه — سنجه‌های متنی بدون نمودار */}
        <AdminCard>
          <div className="border-b border-cborder px-4 py-3">
            <div className="flex items-center gap-2.5">
              <span
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg"
                style={{ background: "color-mix(in srgb, var(--success) 12%, transparent)", color: "var(--success)" }}
                aria-hidden
              >
                <Workflow size={15} />
              </span>
              <div className="min-w-0 flex-1">
                <h3 className="text-[15px] font-extrabold text-ctext">سلامت چرخهٔ اختتام و تمدید</h3>
                <p className="mt-0.5 text-[12.5px] text-cmuted">رویدادهای ۹۰ روز اخیر در دامنهٔ دید شما</p>
              </div>
            </div>
          </div>
          <div className="space-y-4 px-4 py-4">
            <div>
              <p className="mb-2 text-[12.5px] font-bold text-cmuted">چرخهٔ اختتام</p>
              <div className="grid grid-cols-4 gap-2.5">
                <MiniMetric label="ثبت اختتام" value={toFa(stats.insights.cycle.closureSubmitted)} tone="text-cprimary" />
                <MiniMetric label="تایید و خاتمه" value={toFa(stats.insights.cycle.closureApproved)} tone="text-csuccess" />
                <MiniMetric label="رد و بازگشت" value={toFa(stats.insights.cycle.closureRejected)} tone="text-cdanger" />
                <MiniMetric label="نرخ نقص" value={stats.insights.cycle.closureDefectRate === null ? "—" : `${toFa(stats.insights.cycle.closureDefectRate)}٪`} tone="text-cwarn" />
              </div>
            </div>
            <div>
              <p className="mb-2 text-[12.5px] font-bold text-cmuted">چرخهٔ تمدید</p>
              <div className="grid grid-cols-2 gap-2.5">
                <MiniMetric label="تایید تمدید" value={toFa(stats.insights.cycle.extApproved)} tone="text-csuccess" />
                <MiniMetric label="رد تمدید" value={toFa(stats.insights.cycle.extRejected)} tone="text-cdanger" />
              </div>
            </div>
            <p className="rounded-lg bg-ccard2 px-3 py-2 text-[12px] leading-5 text-cmuted">
              نرخ نقص بالا یعنی کارها ناقص اعلام اختتام می‌شوند — شایستهٔ تذکر در جلسهٔ هفتگی است.
            </p>
          </div>
        </AdminCard>

        {/* ترکیب تکالیف — ردیف‌های متنی، بدون میله و نمودار */}
        <AdminCard>
          <div className="border-b border-cborder px-4 py-3">
            <div className="flex items-center gap-2.5">
              <span
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg"
                style={{ background: "color-mix(in srgb, var(--indigo) 12%, transparent)", color: "var(--indigo)" }}
                aria-hidden
              >
                <ClipboardList size={15} />
              </span>
              <div className="min-w-0 flex-1">
                <h3 className="text-[15px] font-extrabold text-ctext">ترکیب تکالیف</h3>
                <p className="mt-0.5 text-[12.5px] text-cmuted">نوع سند و سطح اهمیت — کل و فعالِ هر دسته</p>
              </div>
            </div>
          </div>
          <div className="grid gap-x-6 gap-y-1.5 px-4 py-4 sm:grid-cols-2">
            {stats.byDocType.map((d) => (
              <TextStatRow
                key={d.docType}
                label={DOC_TYPE_LABEL[d.docType as keyof typeof DOC_TYPE_LABEL] ?? d.docType}
                detail={`کل ${toFa(d.total)} · فعال ${toFa(d.active)}`}
              />
            ))}
            <TextStatRow label="عادی" detail={`کل ${toFa(stats.assignments.byImportance.normal)}`} />
            <TextStatRow label="فوری" detail={`کل ${toFa(stats.assignments.byImportance.urgent)}`} />
            <TextStatRow label="آنی و حائز اهمیت" detail={`کل ${toFa(stats.assignments.byImportance.critical)}`} />
            <TextStatRow label="خاتمه‌یافته به‌موقع" detail={`${toFa(stats.assignments.onTimeRate)}٪ · میانگین تأخیر ${toFa(stats.assignments.avgDelayDays)} روز`} />
          </div>
        </AdminCard>
      </div>
    </div>
  );
}
