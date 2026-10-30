"use client";

// تب پیگیری‌ها — رصد اقدام مجریان: تأخیردارهای نیازمند تذکر، درخواست‌های
// در انتظار تصمیم دبیرخانه و تکالیفی که موعد پیگیری مشخصی دارند.
//
// معادل وب «صفحه پیگیری‌ها»ی اپ موبایل؛ با همان قواعد تفکیک و امکان ارسال تذکر.

import { useEffect, useMemo, useState } from "react";
import {
  AlarmClock,
  CalendarClock,
  Hourglass,
  Inbox,
  RefreshCw,
  Send,
} from "lucide-react";
import { toast } from "sonner";
import {
  fetchAllAssignments,
  fetchAllUsers,
  sendAssignmentReminder,
} from "@/lib/admin-api";
import { errorMessage } from "@/lib/api";
import {
  ASSIGNMENT_STATUS_LABEL,
  type Assignment,
} from "@/lib/types";
import type { ServerUser } from "@/lib/endpoints";
import { IMPORTANCE_STYLE } from "@/lib/constants";
import { deadlineChipClass, deadlineInfo, minutesToDeadline } from "@/lib/deadlines";
import { fmtJDate } from "@/lib/jalali";
import { fmtStamp, toFa } from "@/lib/format";
import { useNow } from "@/hooks/use-now";
import { Avatar } from "@/components/app/Avatar";
import { AdminButton, AdminCard, CardHeader, EmptyState } from "../ui";

/** بخش‌بندی صفحه پیگیری — تأخیردار / در انتظار تصمیم / موعد مشخص */
function splitFollowUps(assignments: Assignment[], now: Date) {
  const live = assignments.filter((a) => a.status !== "archived");
  const overdue = live
    .filter((a) => a.status === "active" && minutesToDeadline(a, now) < 0)
    .sort((a, b) => minutesToDeadline(a, now) - minutesToDeadline(b, now));
  const awaiting = live
    .filter((a) => a.status === "awaiting_ext" || a.status === "awaiting_closure")
    .sort((a, b) => b.updatedAt - a.updatedAt);
  const scheduled = live
    .filter((a) => a.status === "active" && !!a.followUpDateKey && minutesToDeadline(a, now) >= 0)
    .sort((a, b) => (a.followUpDateKey! < b.followUpDateKey! ? -1 : 1));
  const activeCount = live.filter((a) => a.status === "active").length;
  return { overdue, awaiting, scheduled, activeCount };
}

export function FollowUpsTab() {
  const [rows, setRows] = useState<Assignment[]>([]);
  const [users, setUsers] = useState<ServerUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);

  const nowMs = useNow(30_000);
  const now = useMemo(() => new Date(nowMs), [nowMs]);

  const load = async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const [rs, us] = await Promise.all([fetchAllAssignments(), fetchAllUsers()]);
      setRows(rs);
      setUsers(us);
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const byId = useMemo(() => {
    const map: Record<string, ServerUser> = {};
    for (const u of users) map[u.id] = u;
    return map;
  }, [users]);

  const { overdue, awaiting, scheduled, activeCount } = useMemo(
    () => splitFollowUps(rows, now),
    [rows, now],
  );

  const remind = async (a: Assignment) => {
    setBusyId(a.id);
    try {
      await sendAssignmentReminder(a.id);
      toast.success("تذکر پیگیری ارسال شد", {
        description: `تذکر «${a.title}» برای ${byId[a.mainDgId]?.name ?? "مجری"} ارسال شد.`,
      });
      await load(true);
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setBusyId(null);
    }
  };

  const isEmpty = overdue.length === 0 && awaiting.length === 0 && scheduled.length === 0;

  return (
    <div className="mx-auto max-w-6xl space-y-4">
      <AdminCard>
        <CardHeader
          title="پیگیری‌ها"
          subtitle="رصد اقدام مجریان و تذکر به تأخیردارها"
          action={
            <AdminButton onClick={() => void load()} busy={loading}>
              <RefreshCw size={14} />
              بازخوانی
            </AdminButton>
          }
        />

        <div className="grid grid-cols-3 gap-3 border-b border-cborder px-4 py-3">
          <SummaryCell label="تأخیردار" value={overdue.length} tone="text-cdanger" />
          <SummaryCell label="انتظار تصمیم" value={awaiting.length} tone="text-cwarn" />
          <SummaryCell label="در حال اقدام" value={activeCount} tone="text-cprimary" />
        </div>

        {loading ? (
          <EmptyState icon={<AlarmClock size={20} />} title="در حال بارگذاری پیگیری‌ها..." />
        ) : isEmpty ? (
          <EmptyState
            icon={<Inbox size={20} />}
            title="موردی برای پیگیری نیست"
            hint="همهٔ تکالیف در مسیر اقدام و در مهلت هستند"
          />
        ) : (
          <div className="space-y-5 p-4">
            {overdue.length > 0 && (
              <Section icon={<AlarmClock size={14} />} title="نیازمند تذکر فوری" count={overdue.length} tint="var(--danger)">
                {overdue.map((a) => (
                  <FollowUpCard key={a.id} a={a} now={now} main={byId[a.mainDgId]} busy={busyId === a.id} onRemind={remind} />
                ))}
              </Section>
            )}

            {awaiting.length > 0 && (
              <Section icon={<Hourglass size={14} />} title="در انتظار تصمیم دبیرخانه" count={awaiting.length} tint="var(--warn)">
                {awaiting.map((a) => (
                  <FollowUpCard key={a.id} a={a} now={now} main={byId[a.mainDgId]} busy={busyId === a.id} onRemind={remind} />
                ))}
              </Section>
            )}

            {scheduled.length > 0 && (
              <Section icon={<CalendarClock size={14} />} title="موعد پیگیری مشخص" count={scheduled.length} tint="var(--primary)">
                {scheduled.map((a) => (
                  <FollowUpCard key={a.id} a={a} now={now} main={byId[a.mainDgId]} busy={busyId === a.id} onRemind={remind} />
                ))}
              </Section>
            )}
          </div>
        )}
      </AdminCard>
    </div>
  );
}

function SummaryCell({ label, value, tone }: { label: string; value: number; tone: string }) {
  return (
    <div className="rounded-xl border border-cborder bg-ccard2 px-3 py-2.5 text-center">
      <p className={`num text-[18px] font-extrabold leading-6 ${tone}`}>{toFa(value)}</p>
      <p className="mt-0.5 text-[10px] font-bold text-cmuted">{label}</p>
    </div>
  );
}

function Section({
  icon,
  title,
  count,
  tint,
  children,
}: {
  icon: React.ReactNode;
  title: string;
  count: number;
  tint: string;
  children: React.ReactNode;
}) {
  return (
    <section>
      <div className="mb-2 flex items-center gap-2 px-0.5">
        <span
          className="flex h-7 w-7 items-center justify-center rounded-lg"
          style={{ background: `color-mix(in srgb, ${tint} 14%, transparent)`, color: tint }}
        >
          {icon}
        </span>
        <h2 className="text-[12.5px] font-extrabold text-ctext">{title}</h2>
        <span
          className="num ms-auto rounded-full px-2 py-0.5 text-[9.5px] font-extrabold"
          style={{ background: `color-mix(in srgb, ${tint} 12%, transparent)`, color: tint }}
        >
          {toFa(count)}
        </span>
      </div>
      <div className="grid gap-2.5 lg:grid-cols-2">{children}</div>
    </section>
  );
}

function FollowUpCard({
  a,
  now,
  main,
  busy,
  onRemind,
}: {
  a: Assignment;
  now: Date;
  main?: ServerUser;
  busy: boolean;
  onRemind: (a: Assignment) => void;
}) {
  const imp = IMPORTANCE_STYLE[a.importance];
  const dl = deadlineInfo(a, now);

  return (
    <div className="relative overflow-hidden rounded-2xl border border-cborder bg-ccard2 p-3.5">
      <span className="absolute inset-y-0 right-0 w-1" style={{ background: imp.color }} aria-hidden />

      <div className="flex items-start justify-between gap-2">
        <h3 className="text-[13.5px] font-bold leading-6 text-ctext">{a.title}</h3>
        <span
          className="shrink-0 rounded-full px-2 py-0.5 text-[9.5px] font-bold"
          style={{ background: imp.soft, color: imp.color }}
        >
          {imp.label}
        </span>
      </div>

      <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1.5">
        {main && <Avatar name={main.name} color={main.color} src={main.photo ?? undefined} size={20} />}
        <span className="text-[11px] font-bold text-cmuted">{main?.name ?? "—"}</span>
        {a.status !== "active" && (
          <span
            className={
              "rounded-full px-2 py-0.5 text-[9.5px] font-bold " +
              (a.status === "awaiting_ext" ? "bg-cwarn/10 text-cwarn" : "bg-cprimary-soft text-cprimary")
            }
          >
            {ASSIGNMENT_STATUS_LABEL[a.status]}
          </span>
        )}
        <span className={"num ms-auto rounded-full px-2 py-0.5 text-[10px] font-bold " + deadlineChipClass(dl.tone)}>
          {dl.text}
        </span>
      </div>

      {a.lastAction && (
        <p className="mt-2 line-clamp-2 text-[11px] leading-5 text-csoft">{a.lastAction}</p>
      )}

      <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
        <span className="num text-[10px] text-cmuted">
          {a.followUpDateKey
            ? `موعد پیگیری: ${fmtJDate(a.followUpDateKey, { withYear: false })}${a.followUpLabel ? ` — ${a.followUpLabel}` : ""}`
            : `آخرین به‌روزرسانی: ${fmtStamp(a.updatedAt)}`}
        </span>
        <AdminButton onClick={() => onRemind(a)} busy={busy}>
          <Send size={13} />
          ارسال تذکر
        </AdminButton>
      </div>
    </div>
  );
}
