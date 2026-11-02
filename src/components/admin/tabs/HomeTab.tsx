"use client";

// صفحهٔ اصلی پنل — «میزکار عملیات»
//
// فقط کارِ امروز: وضعیت لحظه‌ای، دو مدخل اصلی و میان‌برهای پرکاربرد.
// تحلیل و نمودار در تب «داشبورد» است تا محتوای دو صفحه تکراری نشود.
//
// طراحی: تایپ‌اسکیل ثابت (۱۱/۱۰٫۵ برای متن کمکی، ۳۰ برای عدد، ۲۰ برای سرصفحه)،
// فاصله‌گذاری روی مقیاس ۸، رنگ فقط از توکن‌ها و بدون سایه.

import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  Bell,
  CalendarDays,
  CalendarRange,
  CheckCircle2,
  ClipboardList,
  ListChecks,
  MapPin,
  Plane,
  RefreshCw,
  Settings2,
  Timer,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import { fetchAllUsers, fetchStats, type AdminStats } from "@/lib/admin-api";
import { errorMessage } from "@/lib/api";
import { AdminCard, BentoTile, SectionTitle, StatTile } from "../ui";
import type { AdminTabKey } from "../AdminShell";
import { dateToKey, fmtJFull } from "@/lib/jalali";
import { toFa } from "@/lib/format";

export function HomeTab({ onNavigate }: { onNavigate: (t: AdminTabKey) => void }) {
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [busy, setBusy] = useState(false);
  const [activeUsers, setActiveUsers] = useState<number | null>(null);

  const load = async () => {
    setBusy(true);
    try {
      setStats(await fetchStats());
      const us = await fetchAllUsers().catch(() => []);
      setActiveUsers(us.filter((u) => u.isActive !== false).length);
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const awaiting = stats ? stats.assignments.awaitingExt + stats.assignments.awaitingClosure : undefined;
  const todayKey = dateToKey(new Date());

  return (
    <div className="space-y-5">
      {/* سرصفحهٔ امروز */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-[18px] font-extrabold leading-tight text-ctext">میزکار عملیات</h2>
          <p className="num mt-0.5 text-[14.5px] font-bold text-csoft">{fmtJFull(todayKey)}</p>
          <p className="num mt-1 text-[14px] text-cmuted">
            {stats
              ? `${toFa(stats.meetings.today)} جلسه امروز · ${toFa(stats.assignments.overdue)} تکلیف دارای تأخیر · ${toFa(awaiting ?? 0)} در انتظار تصمیم`
              : "در حال بارگذاری…"}
          </p>
        </div>
        <button
          type="button"
          onClick={() => void load()}
          disabled={busy}
          className="flex min-h-[42px] cursor-pointer items-center gap-1.5 rounded-xl border border-cborder bg-ccard px-3 py-2 text-[14.5px] font-bold text-csoft transition-colors hover:border-cprimary/50 hover:text-cprimary focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cprimary disabled:opacity-60"
        >
          <RefreshCw size={15} className={busy ? "animate-spin" : undefined} aria-hidden />
          بازخوانی
        </button>
      </div>

      {/* سنجه‌های امروز */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile
          big
          label="جلسات امروز"
          value={stats?.meetings.today}
          hint={stats ? `${toFa(stats.meetings.upcoming)} جلسهٔ پیش‌رو` : undefined}
          icon={<CalendarDays size={18} />}
          tone="primary"
          onClick={() => onNavigate("meetings")}
        />
        <StatTile
          big
          label="نزدیک مهلت"
          value={stats?.assignments.dueSoon}
          hint="تا ۴۸ ساعت آینده"
          icon={<Timer size={18} />}
          tone="warn"
          onClick={() => onNavigate("assignments")}
        />
        <StatTile
          big
          label="دارای تأخیر"
          value={stats?.assignments.overdue}
          hint="نیازمند تذکر یا تصمیم"
          icon={<AlertTriangle size={18} />}
          tone="danger"
          onClick={() => onNavigate("followups")}
        />
        <StatTile
          big
          label="در انتظار تصمیم"
          value={awaiting}
          hint="تمدید یا اختتام"
          icon={<CheckCircle2 size={18} />}
          tone="success"
          onClick={() => onNavigate("followups")}
        />
      </div>

      {/* دسترسی سریع — چیدمان بنتو: مقیاس‌های متفاوت برای شکستن یکنواختی */}
      <div>
        <SectionTitle
          title="دسترسی سریع"
          subtitle="با لمس هر کاشی وارد همان بخش می‌شوید؛ هم‌اندازه، مربع و با فاصلهٔ یکسان"
          titleClassName="text-[16.5px]"
          subtitleClassName="text-[13.5px]"
        />

        {/* مدخل‌های اصلی */}
        <div className="grid grid-cols-2 gap-3">
          <BentoTile
            size="lg"
            className="min-h-[150px] w-full"
            tone="primary"
            icon={<CalendarDays size={22} />}
            label="جلسات"
            value={stats?.meetings.today}
            hint={stats ? `امروز · ${toFa(stats.meetings.upcoming)} جلسهٔ پیش‌رو` : undefined}
            onClick={() => onNavigate("meetings")}
          />
          <BentoTile
            size="lg"
            className="min-h-[150px] w-full"
            tone="warn"
            icon={<ClipboardList size={22} />}
            label="تکالیف"
            value={stats?.assignments.active}
            hint={stats ? `${toFa(stats.assignments.overdue)} دارای تأخیر · ${toFa(stats.assignments.dueSoon)} نزدیک مهلت` : undefined}
            onClick={() => onNavigate("assignments")}
          />
        </div>

        {/* بخش‌های پرکاربرد — چیدمان بنتو با سلسله‌مراتب و اندازه‌های متفاوت */}
        <div className="mt-3 grid grid-cols-2 gap-3 md:grid-cols-4">
          {/* ردیف بالایی — دو کاشی آماری پهن */}
          <QuickTile
            size="lg"
            tone="primary"
            icon={<Users size={20} />}
            label="کاربران"
            hint="حساب‌های فعال سامانه"
            count={activeUsers ?? undefined}
            onClick={() => onNavigate("users")}
          />
          <QuickTile
            size="lg"
            tone="danger"
            icon={<ListChecks size={20} />}
            label="پیگیری‌ها"
            hint="تکالیف دارای تأخیر"
            count={stats ? stats.assignments.overdue : undefined}
            onClick={() => onNavigate("followups")}
          />
          {/* ردیف میانی — چهار کاشی فشرده */}
          <QuickTile tone="primary" icon={<CalendarRange size={20} />} label="تقویم و مدیران" onClick={() => onNavigate("calendar")} />
          <QuickTile tone="warn" icon={<Plane size={20} />} label="ماموریت‌ها" onClick={() => onNavigate("missions")} />
          <QuickTile tone="success" icon={<MapPin size={20} />} label="مکان‌ها" onClick={() => onNavigate("locations")} />
          <QuickTile tone="info" icon={<Activity size={20} />} label="وضعیت" onClick={() => onNavigate("status")} />
          {/* ردیف پایینی — دو کاشی پهن */}
          <QuickTile
            size="lg"
            tone="danger"
            icon={<Bell size={20} />}
            label="اعلان‌ها"
            hint="رویدادها و هشدارهای اخیر"
            onClick={() => onNavigate("notifications")}
          />
          <QuickTile
            size="lg"
            tone="success"
            icon={<Settings2 size={20} />}
            label="تنظیمات"
            hint="پیکربندی دفتر و تم"
            onClick={() => onNavigate("settings")}
          />
        </div>
      </div>
    </div>
  );
}

const QUICK_TONES = {
  primary: { color: "var(--primary)", soft: "color-mix(in srgb, var(--primary) 14%, transparent)" },
  success: { color: "var(--success)", soft: "color-mix(in srgb, var(--success) 12%, transparent)" },
  warn: { color: "var(--warn)", soft: "color-mix(in srgb, var(--warn) 12%, transparent)" },
  danger: { color: "var(--danger)", soft: "color-mix(in srgb, var(--danger) 12%, transparent)" },
  info: { color: "var(--primary)", soft: "color-mix(in srgb, var(--primary) 14%, transparent)" },
} as const;

type QuickTone = keyof typeof QUICK_TONES;

function QuickTile({
  icon,
  label,
  hint,
  count,
  tone = "info",
  size = "md",
  onClick,
}: {
  icon: ReactNode;
  label: string;
  hint?: string;
  count?: number | string;
  tone?: QuickTone;
  size?: "md" | "lg";
  onClick: () => void;
}) {
  const t = QUICK_TONES[tone];
  const base =
    "group relative cursor-pointer overflow-hidden rounded-2xl border text-right transition-colors duration-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cprimary";
  const shell = "border-cborder bg-ccard2 hover:border-cprimary/50 hover:bg-ccard";

  if (size === "lg") {
    return (
      <button
        type="button"
        onClick={onClick}
        aria-label={hint ? `${label} — ${hint}` : label}
        className={`${base} ${shell} col-span-2 flex min-h-[116px] w-full items-center gap-3.5 p-4`}
      >
        <span className="pointer-events-none absolute -bottom-3 -left-3 text-[92px] leading-none" style={{ color: t.soft }} aria-hidden>
          {icon}
        </span>
        <span className="h-11 w-1 shrink-0 rounded-full" style={{ background: t.color }} aria-hidden />
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl" style={{ background: t.soft, color: t.color }} aria-hidden>
          {icon}
        </span>
        <span className="relative min-w-0 flex-1">
          <span className="block truncate text-[15px] font-extrabold text-ctext">{label}</span>
          {hint && <span className="mt-0.5 block truncate text-[12px] text-cmuted">{hint}</span>}
        </span>
        {count !== undefined ? (
          <span className="num relative text-[28px] font-black leading-none" style={{ color: t.color }}>
            {typeof count === "number" ? toFa(count) : count}
          </span>
        ) : (
          <span className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-ccard text-cmuted transition-transform duration-200 group-hover:-translate-x-0.5" aria-hidden>
            <ArrowLeft size={16} />
          </span>
        )}
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className={`${base} ${shell} flex min-h-[116px] w-full flex-col items-center justify-center gap-2.5 p-3 text-center`}
    >
      <span className="flex h-11 w-11 items-center justify-center rounded-xl transition-transform duration-200 group-hover:scale-105" style={{ background: t.soft, color: t.color }} aria-hidden>
        {icon}
      </span>
      <span className="w-full px-1">
        <span className="block truncate text-[13.5px] font-extrabold text-ctext">{label}</span>
        {hint && <span className="num mt-0.5 block truncate text-[11.5px] text-cmuted">{hint}</span>}
      </span>
      <span className="flex h-6 w-6 items-center justify-center rounded-md text-cmuted opacity-0 transition-all duration-200 group-hover:opacity-100 group-hover:-translate-x-0.5" aria-hidden>
        <ArrowLeft size={14} />
      </span>
    </button>
  );
}
