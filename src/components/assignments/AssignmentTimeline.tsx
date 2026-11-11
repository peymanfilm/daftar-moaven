"use client";

// خط زمانی «سوابق تغییرات» — audit trail تکلیف (فاز ۲)
// داده از GET /api/assignments/:id می‌آید؛ سرور خودش رویدادهای مجاز هر نقش را
// فیلتر می‌کند (غیردبیرخانه‌ای‌ها زیرمجموعه می‌بینند). برای نقش‌های بدون دسترسی
// یا پاسخ قدیمیِ بدون events، حالت خالی نشان داده می‌شود — هرگز خطا.
//
// طراحی تخت و کم‌سروصدا: فقط توکن‌های پروژه؛ تأکید رنگی ظریف فقط برای
// تایید/بایگانی (سبز) و رد (قرمز).

import { useEffect, useState } from "react";
import { History } from "lucide-react";
import { fetchAssignmentDetail } from "@/lib/endpoints";
import type { AssignmentEvent } from "@/lib/types";
import { fmtStamp, toFa } from "@/lib/format";

/** برچسب فارسی هر اقدام — مقادیر enum AssignmentAction در Prisma */
const ACTION_LABEL: Record<string, string> = {
  created: "ثبت و ابلاغ",
  progress: "ثبت پیشرفت",
  request_ext: "درخواست تمدید",
  approve_ext: "تایید تمدید",
  reject_ext: "رد تمدید",
  submit_closure: "اعلام پایان",
  approve_closure: "تایید و بایگانی",
  reject_closure: "رد اختتام",
  terminate: "خاتمهٔ مستقیم",
  reopen: "بازگشایی",
  reminder: "تذکر",
  mission_link: "تغییر پیوند ماموریت",
};

/** تأکید ظریف رنگی: سبز برای تایید/بایگانی، قرمز برای رد — بقیه بی‌رنگ */
function actionToneClass(action: string): string {
  if (action === "approve_ext" || action === "approve_closure") return "text-csuccess";
  if (action === "reject_ext" || action === "reject_closure") return "text-cdanger";
  return "text-ctext";
}

export function AssignmentTimeline({
  assignmentId,
  refreshKey,
}: {
  assignmentId: string;
  /** تغییر این مقدار (مثلاً updatedAt تکلیف پس از هر موفقیّت) باعث تازه‌سازی سابقه می‌شود */
  refreshKey?: number | string;
}) {
  const [events, setEvents] = useState<AssignmentEvent[] | null>(null); // null = در حال بارگذاری

  // بارگذاری هنگام باز شدن اورلی؛ refreshKey (updatedAt تکلیف) پس از هر موفقیّتِ
  // اکشن‌ها عوض می‌شود و سابقه خودکار تازه می‌شود.
  useEffect(() => {
    let alive = true;
    fetchAssignmentDetail(assignmentId)
      .then((d) => {
        if (!alive) return;
        // سرور newest-first می‌فرستد؛ برای پایداری، همین‌جا هم تضمین می‌شود
        d.events.sort((x, y) => y.at - x.at);
        setEvents(d.events);
      })
      .catch(() => {
        // تاریخچه جنبهٔ اطلاعاتی دارد؛ خطا بی‌سروصدا به حالت خالی تبدیل می‌شود
        if (alive) setEvents([]);
      });
    return () => {
      alive = false; // لغو نتیجهٔ در-راه اگر کامپوننت بسته شد
    };
  }, [assignmentId, refreshKey]);

  return (
    <section className="glass-card px-4 py-3.5">
      <div className="mb-3 flex items-center gap-2">
        <History size={15} className="text-cprimary" aria-hidden />
        <span className="text-[14.5px] font-bold">سوابق تغییرات</span>
        {events && events.length > 0 && (
          <span className="num rounded-full bg-cprimary-soft px-2 py-0.5 text-[12px] font-bold text-cprimary">
            {toFa(events.length)}
          </span>
        )}
      </div>

      {events === null ? (
        // اسکلت بارگذاری — سه ردیف کم‌ارتفاع
        <div className="space-y-3.5" aria-hidden>
          {[0, 1, 2].map((i) => (
            <div key={i} className="flex items-center gap-3">
              <span className="h-2.5 w-2.5 shrink-0 animate-pulse rounded-full bg-cmuted/25" />
              <span className="h-3.5 w-24 animate-pulse rounded bg-cmuted/15" />
              <span className="h-3.5 w-16 animate-pulse rounded bg-cmuted/15" />
            </div>
          ))}
        </div>
      ) : events.length === 0 ? (
        <p className="py-1 text-[13px] text-cmuted">سابقه‌ای ثبت نشده است</p>
      ) : (
        <ol>
          {events.map((e, i) => (
            <li key={e.id} className="flex gap-3">
              {/* ستون نقطه + خط اتصال — در RTL سمت راست قرار می‌گیرد */}
              <div className="flex flex-col items-center" aria-hidden>
                <span className="mt-[7px] h-2.5 w-2.5 shrink-0 rounded-full border border-cborder bg-ccard2" />
                {i < events.length - 1 && <span className="mt-1 w-px flex-1 bg-cborder/70" />}
              </div>
              <div className={"min-w-0 flex-1 " + (i < events.length - 1 ? "pb-3.5" : "")}>
                <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                  <span className={"text-[13.5px] font-bold " + actionToneClass(e.action)}>
                    {ACTION_LABEL[e.action] ?? e.action}
                  </span>
                  {(e.actorName || e.actorRoleTitle) && (
                    <span className="text-[12px] text-cmuted">
                      {[e.actorName, e.actorRoleTitle].filter(Boolean).join(" · ")}
                    </span>
                  )}
                  <span className="num text-[11.5px] text-cmuted/80">{fmtStamp(e.at)}</span>
                </div>
                {e.detail && <p className="mt-0.5 text-[13px] leading-5 text-csoft">{e.detail}</p>}
              </div>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
