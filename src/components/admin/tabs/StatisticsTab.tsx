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
import { BarChart3, Building2, FilePlus2, Layers } from "lucide-react";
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
  const canDesign = hasAnyPerm(perms, ["statistics.write"]);
  const [view, setView] = useState<"overview" | "entry" | "design" | "manage">("overview");
  const [previewTemplateId, setPreviewTemplateId] = useState("");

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

  const navigation = [
    ...(canRead ? [{ id: "overview" as const, label: "نمای کلی", hint: "گزارش‌ها و روندها", icon: BarChart3 }] : []),
    ...(canRead ? [{ id: "entry" as const, label: "ثبت اطلاعات", hint: "ثبت آمار جدید", icon: FilePlus2 }] : []),
    ...(canDesign ? [{ id: "design" as const, label: "طراحی قالب", hint: "ساختار گزارش‌ها", icon: Layers }] : []),
    ...(canManageUnits || canGrant ? [{ id: "manage" as const, label: "مدیریت", hint: "اداره‌ها و دسترسی", icon: Building2 }] : []),
  ];
  const activeView = navigation.some((item) => item.id === view) ? view : navigation[0]?.id;

  return (
    <div className="space-y-5" dir="rtl">
      <header className="rounded-2xl border border-cborder border-s-4 border-s-cprimary bg-ccard p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-cprimary-soft text-cprimary">
              <BarChart3 size={22} aria-hidden />
            </span>
            <div>
              <p className="text-xs font-bold text-cprimary">مرکز داده‌های سازمانی</p>
              <h1 className="mt-1 text-xl font-extrabold tracking-tight text-ctext sm:text-2xl">آمار اداره‌ها</h1>
              <p className="mt-1.5 max-w-2xl text-sm leading-6 text-cmuted">
                مشاهدهٔ گزارش‌ها، ثبت داده‌های تازه و مدیریت ساختار آماری اداره‌ها.
              </p>
            </div>
          </div>
        {activeView === "overview" && canRead && (
            <button type="button" onClick={() => setView("entry")} className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-cprimary px-5 text-sm font-bold text-white">
              <FilePlus2 size={18} aria-hidden /> شروع ثبت آمار
            </button>
          )}
        </div>

        <nav aria-label="بخش‌های آمار" className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {navigation.map(({ id, label, hint, icon: Icon }) => {
            const selected = activeView === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setView(id)}
                aria-current={selected ? "page" : undefined}
                className={
                  "flex min-h-12 items-center gap-3 rounded-xl border px-3 text-right transition-colors " +
                  (selected
                    ? "border-cprimary bg-cprimary-soft text-cprimary"
                    : "border-cborder bg-ccard text-ctext hover:bg-ccard2")
                }
              >
                <Icon size={18} className="shrink-0" aria-hidden />
                <span className="min-w-0">
                  <span className="block text-sm font-bold">{label}</span>
                  <span className={"mt-0.5 hidden sm:block truncate text-[11px] " + (selected ? "text-cprimary" : "text-cmuted")}>
                    {hint}
                  </span>
                </span>
              </button>
            );
          })}
        </nav>
      </header>

      {activeView === "overview" && <StatisticsDashboard />}
      {activeView === "entry" && <StatisticsEntryWizard initialTemplateId={previewTemplateId} />}
      {activeView === "design" && <StatisticsTemplateDesigner onPreview={(templateId) => { setPreviewTemplateId(templateId); setView("entry"); }} />}
      {activeView === "manage" && (
        <div className="space-y-4">
          <OrgUnitsManager canCreate={canManageUnits} />
          {canGrant && <StatisticsGrants />}
        </div>
      )}
    </div>
  );
}

