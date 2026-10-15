"use client";

// صفحه ۶: مرکز اعلان‌ها و مانیتورینگ رویدادها

import { useMemo, useState } from "react";
import {
  Bell,
  Menu,
  Clock,
  CalendarDays,
  UserPlus,
  BellOff,
  FileText,
  CheckCircle2,
  Clock3,
  CheckCheck,
} from "lucide-react";
import { toast } from "sonner";
import { useApp } from "@/lib/store";
import type { NotifKind } from "@/lib/types";
import { fmtStamp, toFa } from "@/lib/format";

const KIND_META: Record<NotifKind, { icon: React.ElementType; color: string; bg: string }> = {
  reminder: { icon: Clock, color: "#3b82f6", bg: "rgba(59,130,246,.18)" },
  moved: { icon: CalendarDays, color: "#f5a524", bg: "rgba(245,165,36,.18)" },
  invite: { icon: UserPlus, color: "#22c55e", bg: "rgba(34,197,94,.18)" },
  accepted: { icon: CheckCircle2, color: "#22c55e", bg: "rgba(34,197,94,.18)" },
  rejected: { icon: XIcon, color: "#f04747", bg: "rgba(240,71,71,.18)" },
  cancel: { icon: BellOff, color: "#8b5cf6", bg: "rgba(139,92,246,.18)" },
  info: { icon: FileText, color: "#06b6d4", bg: "rgba(6,182,212,.18)" },
};

function XIcon(props: React.SVGProps<SVGSVGElement>) {
  return <XCircleStyled {...props} />;
}
function XCircleStyled(props: React.SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" width="1em" height="1em" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" {...props}>
      <circle cx="12" cy="12" r="9" />
      <path d="m9 9 6 6M15 9l-6 6" />
    </svg>
  );
}

export function NotificationsScreen() {
  const notifs = useApp((s) => s.notifs);
  const markRead = useApp((s) => s.markNotifRead);
  const markAllRead = useApp((s) => s.markAllRead);
  const [tab, setTab] = useState<"new" | "history">("new");

  const { news, history } = useMemo(
    () => ({
      news: notifs.filter((n) => !n.read),
      history: notifs.filter((n) => n.read),
    }),
    [notifs],
  );
  const list = tab === "new" ? news : history;

  return (
    <div className="flex h-full flex-col">
      {/* هدر */}
      <header className="relative flex items-center justify-between border-b border-cborder px-4 py-3.5">
        <div className="pointer-events-none absolute inset-x-0 top-0 h-16" style={{ background: "radial-gradient(50% 100% at 50% 0%, var(--header-glow), transparent)" }} />
        <button className="flex h-10 w-10 items-center justify-center rounded-xl text-csoft transition-colors hover:text-cprimary" aria-label="منو">
          <Menu size={20} />
        </button>
        <h1 className="text-[15px] font-extrabold">مرکز اعلان‌ها</h1>
        <button className="relative flex h-10 w-10 items-center justify-center rounded-xl text-csoft transition-colors hover:text-cprimary" aria-label="اعلان‌ها">
          <Bell size={20} />
          {news.length > 0 && (
            <span className="absolute right-2 top-2 h-2.5 w-2.5 rounded-full border-2 border-cbg bg-cdanger pulse-dot" />
          )}
        </button>
      </header>

      <div className="slim-scroll flex-1 overflow-y-auto px-4 pb-28 pt-3">
        {/* سوییچ تب */}
        <div className="flex rounded-2xl border border-cborder bg-ccard2 p-1">
          <button
            onClick={() => setTab("new")}
            className={
              "relative flex flex-1 items-center justify-center gap-1.5 rounded-xl py-2.5 text-[12.5px] font-bold transition-all " +
              (tab === "new" ? "bg-cprimary text-white shadow-[0_8px_20px_-8px_rgba(47,125,246,.8)]" : "text-cmuted")
            }
          >
            اعلان‌های جدید
            {news.length > 0 && (
              <span className={"num rounded-full px-1.5 text-[9.5px] font-extrabold " + (tab === "new" ? "bg-white/25 text-white" : "bg-cdanger/15 text-cdanger")}>
                {toFa(news.length)}
              </span>
            )}
          </button>
          <button
            onClick={() => setTab("history")}
            className={
              "flex flex-1 items-center justify-center gap-1.5 rounded-xl py-2.5 text-[12.5px] font-bold transition-all " +
              (tab === "history" ? "bg-cprimary text-white shadow-[0_8px_20px_-8px_rgba(47,125,246,.8)]" : "text-cmuted")
            }
          >
            <Clock3 size={14} />
            سوابق اعلان‌ها
          </button>
        </div>

        {/* عنوان بخش */}
        <div className="mt-4 flex items-center justify-between px-1">
          <h2 className="flex items-center gap-2 text-[13px] font-extrabold">
            <span className={"h-2 w-2 rounded-full " + (tab === "new" ? "bg-cprimary" : "bg-cmuted")} />
            {tab === "new" ? "اعلان‌های جدید" : "اعلان‌های گذشته"}
          </h2>
          {tab === "new" && news.length > 0 && (
            <button
              onClick={() => {
                markAllRead();
                toast.success("همه اعلان‌ها خوانده شد");
              }}
              className="flex items-center gap-1 text-[10.5px] font-bold text-cprimary transition-opacity hover:opacity-80"
            >
              <CheckCheck size={13} />
              خواندن همه
            </button>
          )}
        </div>

        {/* لیست اعلان‌ها */}
        <div className="mt-2.5 space-y-2.5">
          {list.map((n) => {
            const meta = KIND_META[n.kind];
            const Icon = meta.icon;
            return (
              <button
                key={n.id}
                onClick={() => {
                  if (!n.read) {
                    markRead(n.id);
                  }
                }}
                className="relative block w-full overflow-hidden rounded-2xl border border-cborder bg-ccard px-3.5 py-3.5 text-right transition-all active:scale-[0.985]"
              >
                <span className="absolute inset-y-0 left-0 w-1" style={{ background: meta.color }} />
                <div className="flex items-start gap-3">
                  <span
                    className={"relative flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl " + (tab === "new" && !n.read ? "ring-pulse" : "")}
                    style={{ background: meta.bg, color: meta.color }}
                  >
                    <Icon size={19} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="truncate text-[13px] font-extrabold">{n.title}</h3>
                      <Chevron />
                    </div>
                    <p className="mt-1 text-[11px] leading-5 text-cmuted">{n.body}</p>
                    <p className="num mt-1.5 text-[9.5px] text-cmuted/80">{fmtStamp(n.at)}</p>
                  </div>
                </div>
              </button>
            );
          })}

          {list.length === 0 && (
            <div className="flex flex-col items-center gap-2 py-14 text-center">
              <span className="flex h-14 w-14 items-center justify-center rounded-full bg-ccard2 text-cmuted">
                <Bell size={24} />
              </span>
              <p className="text-[13px] font-bold text-csoft">
                {tab === "new" ? "اعلان جدیدی ندارید" : "سابقه‌ای ثبت نشده است"}
              </p>
              <p className="text-[11px] text-cmuted">
                {tab === "new" ? "هشدارهای جلسات و تغییرات اینجا نمایش داده می‌شود." : "اعلان‌های خوانده‌شده به سوابق منتقل می‌شوند."}
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function Chevron() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" className="shrink-0 text-cmuted" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="m15 6-6 6 6 6" />
    </svg>
  );
}
