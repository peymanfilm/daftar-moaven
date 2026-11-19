"use client";

// تب «آمار اداره‌ها» — دو محیط مستقل: طراحی قالب و ثبت اطلاعات

// تب «آمار اداره‌ها» — تنها مسیر ثبت و مشاهدهٔ آمار در پنل وب
//
// پیش از این، فرم آمار داخل تب «کنترل دسترسی» و پشت شرط
// access.users.set_permissions رندر می‌شد که فقط نقش معاون آن را دارد؛
// نتیجه این بود که مدیرکل هیچ مسیری به فرم آمار نداشت، در حالی که طبق
// نیازمندی باید آمار ادارهٔ خودش را ثبت کند. این تب مستقل همان شکاف را
// می‌بندد:
//
//   • OrgUnitsManager — ساخت اداره کل (مجوز settings.manage)
//   • StatisticsGrants — تخصیص دسترسی (مجوز access.users.set_permissions)
//   • StatisticsTemplateDesigner — محیط ۱: مسئول اداره قالب را طراحی می‌کند
//   • StatisticsEntryWizard — محیط ۲: کاربر بدون شناخت ساختار داده ثبت می‌کند
//   • StatisticsDashboard — مشاهدهٔ آمار، تاریخچه و مقایسه
//
// دو محیط از یکدیگر جدا هستند: مسئول اداره «درخت عنوان» می‌سازد و کاربر ثبت
// فقط مسیر را طی می‌کند. اگر هر دو در یک صفحه باشند، کاربر با درخت کامل و
// دکمه‌های ویرایش روبه‌رو می‌شود و سردرگم می‌شود.
//
// کنترل واقعیِ دسترسی در سرور اعمال می‌شود
// (src/server/services/statistics-access.ts → deny-by-default)؛ آنچه اینجا
// گیت می‌شود فقط تجربهٔ کاربری است.

import { useState } from "react";
import { Layers, ListPlus } from "lucide-react";
import { hasAnyPerm } from "@/lib/menu-registry";
import { OrgUnitsManager } from "@/components/admin/OrgUnitsManager";
import { StatisticsGrants } from "@/components/admin/StatisticsGrants";
import { StatisticsTemplateDesigner } from "@/components/shared/StatisticsTemplateDesigner";
import { StatisticsEntryWizard } from "@/components/shared/StatisticsEntryWizard";
import { StatisticsDashboard } from "@/components/shared/StatisticsDashboard";
import type { ServerUser } from "@/lib/endpoints";

export function StatisticsTab({ me }: { me: ServerUser }) {
  const perms = me.permissions ?? [];
  const canManageUnits = hasAnyPerm(perms, ["settings.manage"]);
  const canGrant = hasAnyPerm(perms, ["access.users.set_permissions"]);
  const canRead = hasAnyPerm(perms, ["statistics.read", "statistics.write"]);

  if (!canRead && !canGrant) {
    return (
      <section className="rounded-2xl border border-cborder bg-ccard p-8 text-center" dir="rtl">
        <p className="text-[15px] font-extrabold text-ctext">دسترسی ندارید</p>
        <p className="mt-1.5 text-[13px] font-semibold leading-6 text-cmuted">
          بخش آمار اداره‌ها برای نقش شما فعال نیست. از معاون درخواست دسترسی کنید.
        </p>
      </section>
    );
  }

  return (
    <div className="space-y-4" dir="rtl">
      <OrgUnitsManager canCreate={canManageUnits} />
      {canGrant && <StatisticsGrants />}
      {/* داشبورد: مشاهدهٔ آمار، تاریخچه و مقایسه */}
      <StatisticsDashboard />
      {/* دو محیط مستقل: طراحی قالب (مسئول اداره) و ورود اطلاعات (کاربر) */}
      <StatisticsWorkspace />
    </div>
  );
}

/**
 * سوییچ بین دو محیط.
 *
 * چرا دو محیط جدا و نه یک صفحه: مسئول اداره ساختار می‌سازد و کاربر ثبت
 * آمار باید بی‌نیاز از شناخت ساختار، فقط مسیر را طی کند. اگر هر دو در یک
 * صفحه باشند، کاربر ثبت با درخت کامل و دکمه‌های ویرایش روبه‌رو می‌شود.
 */
function StatisticsWorkspace() {
  const [mode, setMode] = useState<"entry" | "design">("entry");

  return (
    <section className="space-y-3">
      <div className="flex flex-wrap gap-2 rounded-2xl border border-cborder bg-ccard2 p-1.5">
        <button
          type="button"
          onClick={() => setMode("entry")}
          aria-pressed={mode === "entry"}
          className={
            "inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl px-3 text-xs font-bold " +
            (mode === "entry" ? "bg-cprimary text-white" : "text-csoft")
          }
        >
          <ListPlus size={15} aria-hidden /> ثبت اطلاعات
        </button>
        <button
          type="button"
          onClick={() => setMode("design")}
          aria-pressed={mode === "design"}
          className={
            "inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl px-3 text-xs font-bold " +
            (mode === "design" ? "bg-cprimary text-white" : "text-csoft")
          }
        >
          <Layers size={15} aria-hidden /> طراحی قالب گزارش
        </button>
      </div>

      {mode === "entry" ? (
        <StatisticsEntryWizard />
      ) : (
        <StatisticsTemplateDesigner onPreview={() => setMode("entry")} />
      )}
    </section>
  );
}

