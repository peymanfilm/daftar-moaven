"use client";

// صفحه پیگیری‌ها — رصد اقدام مجریان: تاخیردارهای نیازمند تذکر، درخواست‌های در انتظار تصمیم
// دبیرخانه و تکالیفی که موعد پیگیری مشخصی دارند (طراحی تخت، توکن‌محور، RTL، اعداد فارسی)

import { useMemo } from "react";
import {
  AlarmClock,
  CalendarClock,
  ChevronLeft,
  Hourglass,
  Inbox,
  Send,
} from "lucide-react";
import { toast } from "sonner";
import { useApp } from "@/lib/store";
import { hasAnyPerm } from "@/lib/menu-registry";
import type { Assignment } from "@/lib/types";
import { ASSIGNMENT_STATUS_LABEL } from "@/lib/types";
import { IMPORTANCE_STYLE, REFRESH_INTERVAL_NORMAL } from "@/lib/constants";
import { deadlineChipClass, deadlineInfo, minutesToDeadline } from "@/lib/deadlines";
import { fmtJDate } from "@/lib/jalali";
import { fmtStamp, toFa } from "@/lib/format";
import { Avatar } from "@/components/app/Avatar";
import { useMe, usePersonLookup } from "@/hooks/use-people";
import { useNow } from "@/hooks/use-now";

/** بخش‌بندی صفحه پیگیری — تاخیردار / در انتظار تصمیم / موعد مشخص */
function splitFollowUps(assignments: Assignment[], now: Date) {
  const live = assignments.filter((a) => a.status !== "archived");
  const overdue = live
    .filter((a) => a.status === "active" && minutesToDeadline(a, now) < 0)
    .sort((a, b) => minutesToDeadline(a, now) - minutesToDeadline(b, now)); // عقب‌افتاده‌تر اول
  const awaiting = live
    .filter((a) => a.status === "awaiting_ext" || a.status === "awaiting_closure")
    .sort((a, b) => b.updatedAt - a.updatedAt);
  const scheduled = live
    .filter((a) => a.status === "active" && !!a.followUpDateKey && minutesToDeadline(a, now) >= 0)
    .sort((a, b) => (a.followUpDateKey! < b.followUpDateKey! ? -1 : 1));
  const activeCount = live.filter((a) => a.status === "active").length;
  return { overdue, awaiting, scheduled, activeCount };
}

function SectionTitle({
  icon: Icon,
  title,
  count,
  tint,
}: {
  icon: React.ElementType;
  title: string;
  count: number;
  tint: string;
}) {
  return (
    <div className="mt-4 flex items-center gap-2 px-0.5">
      <span
        className="flex h-7 w-7 items-center justify-center rounded-lg"
        style={{ background: `color-mix(in srgb, ${tint} 14%, transparent)`, color: tint }}
      >
        <Icon size={14} strokeWidth={2} />
      </span>
      <h2 className="text-[14.5px] font-extrabold text-ctext">{title}</h2>
      <span
        className="num ms-auto rounded-full px-2 py-0.5 text-[11.5px] font-extrabold"
        style={{ background: `color-mix(in srgb, ${tint} 12%, transparent)`, color: tint }}
      >
        {toFa(count)}
      </span>
    </div>
  );
}

function FollowUpCard({
  a,
  now,
  onOpenDetail,
  onRemind,
}: {
  a: Assignment;
  now: Date;
  onOpenDetail: (id: string) => void;
  onRemind: (a: Assignment) => void;
}) {
  const personById = usePersonLookup();
  // تذکر فوری ابزار دفتر است — سایر نقش‌ها فقط تاریخ‌ها را می‌بینند
  const me = useMe();
  const isOffice = hasAnyPerm(me?.permissions, ["assignments.update"]); // تذکر = اقدام دبیرخانه — مجوزمحور
  const imp = IMPORTANCE_STYLE[a.importance];
  const dl = deadlineInfo(a, now);
  const main = personById(a.mainDgId);
  const isOverdue = a.status === "active" && minutesToDeadline(a, now) < 0;

  return (
    <div
      onClick={() => onOpenDetail(a.id)}
      className="relative cursor-pointer overflow-hidden rounded-2xl border border-cborder bg-ccard2 p-3.5 text-right transition-transform active:scale-[0.985]"
    >
      {/* نوار لبه راست — رنگ درجه اهمیت */}
      <span className="absolute inset-y-0 right-0 w-1" style={{ background: imp.color }} aria-hidden />

      <div className="flex items-start justify-between gap-2">
        <h3 className="text-[15.5px] font-bold leading-6 text-ctext">{a.title}</h3>
        <span
          className="shrink-0 rounded-full px-2 py-0.5 text-[11.5px] font-bold"
          style={{ background: imp.soft, color: imp.color }}
        >
          {imp.label}
        </span>
      </div>

      {/* مجری اصلی + وضعیت + مهلت */}
      <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1.5">
        <Avatar name={main.name} color={main.color} src={main.photo} size={20} />
        <span className="text-[13px] font-bold text-cmuted">{main.name}</span>
        {a.status !== "active" && (
          <span
            className={
              "rounded-full px-2 py-0.5 text-[11.5px] font-bold " +
              (a.status === "awaiting_ext" ? "bg-cwarn/10 text-cwarn" : "bg-cprimary-soft text-cprimary")
            }
          >
            {ASSIGNMENT_STATUS_LABEL[a.status]}
          </span>
        )}
        <span className={"num ms-auto rounded-full px-2 py-0.5 text-[12px] font-bold " + deadlineChipClass(dl.tone)}>
          {dl.text}
        </span>
      </div>

      {/* آخرین نتیجه ثبت‌شده */}
      <p className="mt-2 truncate text-[12.5px] text-cmuted">آخرین نتیجه: {a.lastAction}</p>

      {/* جزئیات درخواست تمدید */}
      {a.status === "awaiting_ext" && a.extRequest && (
        <p className="num mt-1.5 rounded-xl border border-dashed border-cwarn/40 bg-cwarn/5 px-2.5 py-1.5 text-[12px] leading-4 text-cwarn">
          درخواست تمدید تا {fmtJDate(a.extRequest.newDateKey)} — {a.extRequest.reason}
        </p>
      )}

      {/* موعد پیگیری مشخص */}
      {a.followUpDateKey && (a.status === "active" || a.followUpLabel) && (
        <p className="num mt-1.5 text-[12px] font-bold text-cprimary">
          {a.followUpLabel ? a.followUpLabel : `موعد پیگیری: ${fmtJDate(a.followUpDateKey)}`}
        </p>
      )}

      {/* ردیف اقدام — تذکر فقط برای تاخیردارهای فعال و فقط برای دفتر */}
      <div className="mt-2.5 flex items-center gap-2">
        {isOverdue && isOffice ? (
          <button
            onClick={(e) => {
              e.stopPropagation();
              onRemind(a);
            }}
            className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-cdanger py-2 text-[13px] font-extrabold text-white transition-transform active:scale-95"
          >
            <Send size={13} className="-scale-x-100" />
            ارسال تذکر فوری
            {a.remindersSent > 0 && (
              <span className="num rounded-full bg-white/20 px-1.5 text-[11px]">{toFa(a.remindersSent)} تذکر</span>
            )}
          </button>
        ) : (
          <span className="num flex-1 text-[11.5px] text-cmuted/80">
            ثبت: {fmtJDate(a.regDateKey)} · به‌روزرسانی: {fmtStamp(a.updatedAt)}
          </span>
        )}
        <button
          onClick={(e) => {
            e.stopPropagation();
            onOpenDetail(a.id);
          }}
          className="flex items-center gap-0.5 rounded-xl border border-cborder bg-ccard px-3 py-2 text-[13px] font-extrabold text-cprimary transition-transform active:scale-95"
        >
          جزئیات
          <ChevronLeft size={13} aria-hidden />
        </button>
      </div>
    </div>
  );
}

export function FollowUpsScreen({ onOpenDetail }: { onOpenDetail: (id: string) => void }) {
  const assignments = useApp((s) => s.assignments);
  const sendReminder = useApp((s) => s.sendReminder);
  const personById = usePersonLookup();

  // به‌روزرسانی چیپ‌های مهلت هر ۳۰ ثانیه — هوک مشترک با کارتابل تکالیف
  const nowMs = useNow(REFRESH_INTERVAL_NORMAL);
  const now = useMemo(() => new Date(nowMs), [nowMs]);

  const { overdue, awaiting, scheduled, activeCount } = useMemo(
    () => splitFollowUps(assignments, now),
    [assignments, now],
  );

  const remind = (a: Assignment) => {
    sendReminder(a.id);
    toast.success("تذکر پیگیری ارسال شد", {
      description: `تذکر «${a.title}» برای ${personById(a.mainDgId).name} ارسال شد.`,
    });
  };

  const isEmpty = overdue.length === 0 && awaiting.length === 0 && scheduled.length === 0;

  return (
    <div className="flex h-full flex-col">
      {/* هدر */}
      <header className="flex items-center justify-between border-b border-cborder px-4 py-3.5">
        <div className="min-w-0">
          <h1 className="truncate text-[17px] font-extrabold">پیگیری‌ها</h1>
          <p className="text-[12.5px] text-cmuted">رصد اقدام مجریان و تذکر به تاخیردارها</p>
        </div>
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-cprimary text-white">
          <AlarmClock size={19} />
        </span>
      </header>

      <div className="slim-scroll min-h-0 flex-1 overflow-y-auto px-4 pb-28 pt-3">
        {/* خلاصه وضعیت */}
        <div className="grid grid-cols-3 gap-2">
          <div className="rounded-2xl border border-cborder bg-ccard px-2 py-2.5 text-center">
            <p className="num text-[18.5px] font-extrabold leading-6 text-cdanger">{toFa(overdue.length)}</p>
            <p className="mt-0.5 text-[11.5px] font-bold text-cmuted">تاخیردار</p>
          </div>
          <div className="rounded-2xl border border-cborder bg-ccard px-2 py-2.5 text-center">
            <p className="num text-[18.5px] font-extrabold leading-6 text-cwarn">{toFa(awaiting.length)}</p>
            <p className="mt-0.5 text-[11.5px] font-bold text-cmuted">انتظار تصمیم</p>
          </div>
          <div className="rounded-2xl border border-cborder bg-ccard px-2 py-2.5 text-center">
            <p className="num text-[18.5px] font-extrabold leading-6 text-cprimary">{toFa(activeCount)}</p>
            <p className="mt-0.5 text-[11.5px] font-bold text-cmuted">در حال اقدام</p>
          </div>
        </div>

        {isEmpty ? (
          <div className="flex flex-col items-center gap-3 py-16 text-center">
            <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-ccard2 text-cmuted">
              <Inbox size={26} />
            </span>
            <p className="text-[14px] font-bold text-csoft">موردی برای پیگیری نیست</p>
            <p className="text-[12.5px] text-cmuted">همه تکالیف در مسیر اقدام و در مهلت هستند</p>
          </div>
        ) : (
          <>
            {/* تاخیردارها — نیازمند تذکر فوری */}
            {overdue.length > 0 && (
              <section>
                <SectionTitle icon={AlarmClock} title="نیازمند تذکر فوری" count={overdue.length} tint="var(--danger)" />
                <div className="mt-2 space-y-2.5">
                  {overdue.map((a) => (
                    <FollowUpCard key={a.id} a={a} now={now} onOpenDetail={onOpenDetail} onRemind={remind} />
                  ))}
                </div>
              </section>
            )}

            {/* در انتظار تصمیم دبیرخانه (تمدید / اختتام) */}
            {awaiting.length > 0 && (
              <section>
                <SectionTitle icon={Hourglass} title="در انتظار تصمیم دبیرخانه" count={awaiting.length} tint="var(--warn)" />
                <div className="mt-2 space-y-2.5">
                  {awaiting.map((a) => (
                    <FollowUpCard key={a.id} a={a} now={now} onOpenDetail={onOpenDetail} onRemind={remind} />
                  ))}
                </div>
              </section>
            )}

            {/* موعد پیگیری مشخص‌شده هنگام ارجاع */}
            {scheduled.length > 0 && (
              <section>
                <SectionTitle icon={CalendarClock} title="موعد پیگیری مشخص" count={scheduled.length} tint="var(--primary)" />
                <div className="mt-2 space-y-2.5">
                  {scheduled.map((a) => (
                    <FollowUpCard key={a.id} a={a} now={now} onOpenDetail={onOpenDetail} onRemind={remind} />
                  ))}
                </div>
              </section>
            )}
          </>
        )}
      </div>
    </div>
  );
}
