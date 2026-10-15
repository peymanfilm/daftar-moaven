"use client";

// پنل «فعال» کارتابل تکالیف — فهرست زنده با فیلتر و کارت‌های اولویت‌دار (فاز ۱)

import { useEffect, useMemo, useState } from "react";
import { Hourglass, Inbox } from "lucide-react";
import { useApp } from "@/lib/store";
import type { Assignment } from "@/lib/types";
import { ASSIGNMENT_STATUS_LABEL } from "@/lib/types";
import { IMPORTANCE_STYLE } from "@/lib/constants";
import { dateToKey, diffDaysKeys } from "@/lib/jalali";
import { toFa } from "@/lib/format";
import { Avatar } from "@/components/app/Avatar";
import { personById } from "@/lib/data";

export type DeadlineTone = "ok" | "soon" | "late";

/** برچسب فارسی مهلت: «۳ روز و ۴ ساعت مانده» / «۱۴ ساعت مانده» / «۲ روز تاخیر» */
export function deadlineInfo(
  a: Assignment,
  now: Date,
): { text: string; tone: DeadlineTone } {
  const diffDays = diffDaysKeys(a.deadlineDateKey, dateToKey(now)); // مثبت = در آینده
  const diffMin = diffDays * 1440 + (a.deadlineMin - (now.getHours() * 60 + now.getMinutes()));
  if (diffMin < 0) {
    const over = -diffMin;
    // تاخیر: روزِ جاریِ تاخیر شمرده می‌شود (سقف) — مثال: «۲ روز تاخیر»
    if (over >= 1440) return { text: `${toFa(Math.ceil(over / 1440))} روز تاخیر`, tone: "late" };
    return { text: `${toFa(Math.max(1, Math.ceil(over / 60)))} ساعت تاخیر`, tone: "late" };
  }
  const days = Math.floor(diffMin / 1440);
  const hours = Math.floor((diffMin % 1440) / 60);
  if (days >= 1) {
    return {
      text: hours >= 1 ? `${toFa(days)} روز و ${toFa(hours)} ساعت مانده` : `${toFa(days)} روز مانده`,
      tone: "ok",
    };
  }
  return { text: `${toFa(Math.max(1, hours))} ساعت مانده`, tone: "soon" };
}

export function deadlineChipClass(tone: DeadlineTone): string {
  if (tone === "late") return "bg-cdanger/10 text-cdanger";
  if (tone === "soon") return "bg-cwarn/10 text-cwarn";
  return "bg-csuccess/10 text-csuccess";
}

type AFilter = "all" | "important" | "overdue" | "awaiting";

const FILTERS: { key: AFilter; label: string }[] = [
  { key: "all", label: "همه" },
  { key: "important", label: "فوری" },
  { key: "overdue", label: "تاخیردار" },
  { key: "awaiting", label: "در انتظار تایید" },
];

export function ActivePane({ onOpenDetail }: { onOpenDetail: (id: string) => void }) {
  const assignments = useApp((s) => s.assignments);
  const [filter, setFilter] = useState<AFilter>("all");
  const [now, setNow] = useState(() => new Date());

  // به‌روزرسانی چیپ‌های مهلت هر ۳۰ ثانیه
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 30000);
    return () => clearInterval(t);
  }, []);

  const list = useMemo(() => {
    const live = assignments.filter((a) => a.status !== "archived");
    const overdueOf = (a: Assignment) =>
      diffDaysKeys(a.deadlineDateKey, dateToKey(now)) * 1440 +
      (a.deadlineMin - (now.getHours() * 60 + now.getMinutes()));
    const filtered = live.filter((a) => {
      if (filter === "important") return a.importance === "urgent" || a.importance === "critical";
      if (filter === "overdue") return a.status === "active" && overdueOf(a) < 0;
      if (filter === "awaiting") return a.status === "awaiting_ext" || a.status === "awaiting_closure";
      return true;
    });
    // اولویت: تاخیردارتر، سپس نزدیک‌ترین مهلت
    return [...filtered].sort((a, b) => overdueOf(a) - overdueOf(b));
  }, [assignments, filter, now]);

  return (
    <div>
      {/* فیلترها */}
      <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pb-2 pt-1">
        {FILTERS.map((f) => {
          const sel = filter === f.key;
          return (
            <button
              key={f.key}
              onClick={() => setFilter(f.key)}
              className={
                "shrink-0 rounded-full border px-3.5 py-1.5 text-[12px] font-bold transition-all active:scale-95 " +
                (sel ? "border-cprimary bg-cprimary text-white" : "border-cborder bg-ccard2 text-csoft")
              }
            >
              {f.label}
            </button>
          );
        })}
      </div>

      {/* فهرست کارت‌ها */}
      <div className="space-y-2.5 pt-1">
        {list.map((a) => {
          const imp = IMPORTANCE_STYLE[a.importance];
          const dl = deadlineInfo(a, now);
          const main = personById(a.mainDgId);
          return (
            <button
              key={a.id}
              onClick={() => onOpenDetail(a.id)}
              className="relative block w-full overflow-hidden rounded-2xl border border-cborder bg-ccard2 p-3.5 pl-4 text-right transition-transform active:scale-[0.985]"
            >
              {/* نوار لبه راست — رنگ درجه اهمیت (۴px تخت) */}
              <span className="absolute inset-y-0 right-0 w-1" style={{ background: imp.color }} aria-hidden />

              <div className="flex items-start justify-between gap-2">
                <h3 className="text-[14px] font-bold leading-6">{a.title}</h3>
                <span
                  className="shrink-0 rounded-full px-2 py-0.5 text-[9.5px] font-bold"
                  style={{ background: imp.soft, color: imp.color }}
                >
                  {imp.label}
                </span>
              </div>

              {/* مجری اصلی و همکاران */}
              <div className="mt-2 flex items-center gap-1.5">
                <Avatar name={main.name} color={main.color} src={main.photo} size={20} />
                <span className="text-[11px] text-cmuted">{main.name}</span>
                {a.ccDgIds.length > 0 && (
                  <span className="num text-[10px] text-cmuted">+{toFa(a.ccDgIds.length)} همکار</span>
                )}
                {a.status !== "active" && (
                  <span
                    className={
                      "ms-auto rounded-full px-2 py-0.5 text-[9.5px] font-bold " +
                      (a.status === "awaiting_ext" ? "bg-cwarn/10 text-cwarn" : "bg-cprimary-soft text-cprimary")
                    }
                  >
                    {ASSIGNMENT_STATUS_LABEL[a.status]}
                  </span>
                )}
              </div>

              {/* مهلت + پیشرفت */}
              <div className="mt-2.5 flex items-center justify-between gap-2">
                <span className={"num rounded-full px-2 py-0.5 text-[10px] font-bold " + deadlineChipClass(dl.tone)}>
                  {dl.text}
                </span>
                <span className="flex flex-1 items-center gap-2">
                  <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-cmuted/20">
                    <span
                      className="block h-full rounded-full bg-cprimary transition-all"
                      style={{ width: `${Math.min(100, Math.max(0, a.progress))}%` }}
                    />
                  </span>
                  <span className="num shrink-0 text-[10.5px] font-bold text-csoft">٪{toFa(a.progress)}</span>
                </span>
              </div>
            </button>
          );
        })}

        {list.length === 0 && (
          <div className="flex flex-col items-center gap-3 py-16 text-center">
            <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-ccard2 text-cmuted">
              {filter === "awaiting" ? <Hourglass size={26} /> : <Inbox size={26} />}
            </span>
            <p className="text-[12px] font-bold text-csoft">تکلیفی در این دسته نیست</p>
            <p className="text-[10.5px] text-cmuted">با دکمه پایین صفحه دستور جدید ثبت کنید</p>
          </div>
        )}
      </div>
    </div>
  );
}
