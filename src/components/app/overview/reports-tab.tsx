"use client";

// تب «گزارش‌ها» داشبورد موبایل — از OverviewScreen جدا شده (طرح تقسیم).
// فقط نمایش است؛ ردیف‌ها و داده‌ها از مؤلفهٔ اصلی با همان نام‌های محلی قبلی می‌آیند.

import { AlertTriangle, BellRing, CalendarClock, Flame, Gavel, Hourglass, PauseCircle, Workflow } from "lucide-react";
import { toFa } from "@/lib/format";
import type { Assignment } from "@/lib/types";
import type { Tab } from "../BottomNav";
import { C, ReportRowData } from "./constants";
import { ReportHead, ReportSection } from "./parts";

type ReportsTabProps = {
  pendingExtRows: ReportRowData[];
  pendingClosureRows: ReportRowData[];
  staleRows: ReportRowData[];
  topOverdueRows: ReportRowData[];
  criticalRows: ReportRowData[];
  followUpRows: ReportRowData[];
  topReminderRows: ReportRowData[];
  assignments: Assignment[];
  onOpen: (t: Tab) => void;
};

export function ReportsTab({
  pendingExtRows, pendingClosureRows, staleRows, topOverdueRows, criticalRows,
  followUpRows, topReminderRows, assignments, onOpen,
}: ReportsTabProps) {
  return (
    <>
      <ReportSection
        icon={Hourglass}
        color={C.warn}
        title="درخواست‌های تمدید معلق"
        subtitle="قدیمی‌ترین نخست — نوبت تصمیم معاون"
        rows={pendingExtRows}
        onOpen={() => onOpen("followups")}
      />
      <ReportSection
        icon={Gavel}
        color={C.cyan}
        title="درخواست‌های اختتام معلق"
        subtitle="قدیمی‌ترین نخست — نوبت تصمیم دبیرخانه"
        rows={pendingClosureRows}
        onOpen={() => onOpen("followups")}
      />
      <ReportSection
        icon={PauseCircle}
        color={C.warn}
        title="تکالیف راکد"
        subtitle="فعال با بیش از ۱۴ روز بی‌به‌روزرسانی"
        rows={staleRows}
        onOpen={() => onOpen("assignments")}
      />
      <ReportSection
        icon={AlertTriangle}
        color={C.danger}
        title="بیشترین تأخیرها"
        subtitle="فعال، مرتب بر اساس بزرگ‌ترین تأخیر"
        rows={topOverdueRows}
        onOpen={() => onOpen("followups")}
      />
      <ReportSection
        icon={Flame}
        color={C.danger}
        title="بحرانی در جریان"
        subtitle="اهمیت «آنی و حائز اهمیت» — نزدیک‌ترین مهلت نخست"
        rows={criticalRows}
        onOpen={() => onOpen("assignments")}
      />
      <ReportSection
        icon={CalendarClock}
        color={C.cyan}
        title="پیگیری‌های هفتهٔ جاری"
        subtitle="تعیین‌شده برای ۷ روز آینده"
        rows={followUpRows}
        onOpen={() => onOpen("followups")}
      />
      <ReportSection
        icon={BellRing}
        color={C.warn}
        title="بیشترین تذکر پیامکی"
        subtitle="تکالیفی که بیشترین یادآوری را خورده‌اند — کاندیدای مداخله"
        rows={topReminderRows}
        onOpen={() => onOpen("followups")}
      />

      {/* سلامت چرخه — سنجه‌های متنی بدون نمودار */}
      <section className="rounded-2xl border border-cborder bg-ccard p-4">
        <ReportHead icon={Workflow} color={C.success} title="سلامت چرخهٔ اختتام و تمدید" subtitle="از تاریخچهٔ اقدامات تکالیف همگام‌شده" count={0} />
        {(() => {
          const events = assignments.flatMap((a) => a.history ?? []);
          const count = (k: string) => events.filter((e) => e.action === k).length;
          const submitted = count("submit_closure");
          const approved = count("approve_closure") + count("terminate");
          const rejected = count("reject_closure");
          const defect = submitted > 0 ? Math.round((rejected / submitted) * 100) : null;
          return (
            <>
              <div className="mt-2.5 grid grid-cols-3 gap-2.5">
                <div className="rounded-xl bg-ccard2 px-3 py-2.5">
                  <p className="num text-[18px] font-extrabold leading-none text-cprimary">{toFa(submitted)}</p>
                  <p className="mt-1 text-[10.5px] font-bold text-cmuted">ثبت اختتام</p>
                </div>
                <div className="rounded-xl bg-ccard2 px-3 py-2.5">
                  <p className="num text-[18px] font-extrabold leading-none text-csuccess">{toFa(approved)}</p>
                  <p className="mt-1 text-[10.5px] font-bold text-cmuted">تایید و خاتمه</p>
                </div>
                <div className="rounded-xl bg-ccard2 px-3 py-2.5">
                  <p className="num text-[18px] font-extrabold leading-none text-cdanger">{toFa(rejected)}</p>
                  <p className="mt-1 text-[10.5px] font-bold text-cmuted">رد و بازگشت</p>
                </div>
              </div>
              <div className="mt-2.5 grid grid-cols-3 gap-2.5">
                <div className="rounded-xl bg-ccard2 px-3 py-2.5">
                  <p className="num text-[18px] font-extrabold leading-none text-cwarn">{defect === null ? "—" : `${toFa(defect)}٪`}</p>
                  <p className="mt-1 text-[10.5px] font-bold text-cmuted">نرخ نقص</p>
                </div>
                <div className="rounded-xl bg-ccard2 px-3 py-2.5">
                  <p className="num text-[18px] font-extrabold leading-none text-csuccess">{toFa(count("approve_ext"))}</p>
                  <p className="mt-1 text-[10.5px] font-bold text-cmuted">تایید تمدید</p>
                </div>
                <div className="rounded-xl bg-ccard2 px-3 py-2.5">
                  <p className="num text-[18px] font-extrabold leading-none text-cdanger">{toFa(count("reject_ext"))}</p>
                  <p className="mt-1 text-[10.5px] font-bold text-cmuted">رد تمدید</p>
                </div>
              </div>
              {events.length === 0 && (
                <p className="mt-2 text-[11px] leading-4 text-cmuted">
                  تاریخچهٔ اقدامات این دستگاه هنوز کامل همگام نشده است — این بخش با تکالیفِ ثبت‌شده پس از ارتقا پر می‌شود.
                </p>
              )}
            </>
          );
        })()}
      </section>
    </>
  );
}
