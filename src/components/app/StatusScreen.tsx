"use client";

// صفحه ۷: وضعیت زنده مدیران و اتاق‌ها (Managers & Rooms Status)

import { useEffect, useMemo, useState } from "react";
import { Settings, ChevronLeft, RefreshCw } from "lucide-react";
import { useApp } from "@/lib/store";
import { usePeople } from "@/hooks/use-people";
import type { Meeting } from "@/lib/types";
import { fmtTime, fmtNow, toFa } from "@/lib/format";
import { dateToKey } from "@/lib/jalali";
import { REFRESH_INTERVAL_NORMAL } from "@/lib/constants";
import { Avatar, RoomArt } from "./Avatar";

type StateTab = "all" | "managers" | "rooms";

const ROOMS = ["اتاق جلسات اختصاصی معاونت", "دفتر مدیرکل", "سالن کنفرانس"];

export function StatusScreen({ onSettings }: { onSettings: () => void }) {
  const meetings = useApp((s) => s.meetings);
  const people = usePeople();
  const lastSyncAt = useApp((s) => s.lastSyncAt);
  const syncNow = useApp((s) => s.syncNow);
  const [tab, setTab] = useState<StateTab>("all");
  const [now, setNow] = useState(() => new Date());
  const [spinning, setSpinning] = useState(false);

  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), REFRESH_INTERVAL_NORMAL);
    return () => clearInterval(t);
  }, []);

  const nowMin = now.getHours() * 60 + now.getMinutes();
  const todayKey = dateToKey(now);

  const todayMeetings = useMemo(
    () => meetings.filter((m) => m.dateKey === todayKey).sort((a, b) => a.start - b.start),
    [meetings, todayKey],
  );

  const managerState = (personId: string) => {
    const person = people.find((p) => p.id === personId);
    if (person?.outOfOffice) return { state: "out" as const, text: "خارج از سازمان" };
    const current = todayMeetings.find(
      (m) => nowMin >= m.start && nowMin < m.end && (m.participants.some((p) => p.personId === personId) || (personId === "boss" && m.owners.includes("boss"))),
    );
    if (current) return { state: "meeting" as const, text: `در جلسه تا ساعت ${fmtTime(current.end)}`, meeting: current };
    const next = todayMeetings.find((m) => m.start > nowMin && (m.participants.some((p) => p.personId === personId) || (personId === "boss" && m.owners.includes("boss"))));
    if (next) return { state: "free" as const, text: `در دفتر و آزاد — جلسه بعدی ${fmtTime(next.start)}` };
    return { state: "free" as const, text: "در دفتر و آزاد" };
  };

  const roomState = (room: string) => {
    const current = todayMeetings.find((m) => nowMin >= m.start && nowMin < m.end && m.location === room);
    if (current) return { state: "busy" as const, text: `اشغال تا ساعت ${fmtTime(current.end)}`, next: null as Meeting | null };
    const next = todayMeetings.find((m) => m.start > nowMin && m.location === room);
    return {
      state: "free" as const,
      text: "آزاد",
      next: next ?? null,
    };
  };

  const directors = people.filter((p) => p.kind === "boss" || p.kind === "director");
  const showManagers = tab !== "rooms";
  const showRooms = tab !== "managers";

  const doSync = () => {
    setSpinning(true);
    setTimeout(() => {
      syncNow();
      setNow(new Date());
      setSpinning(false);
    }, 700);
  };

  return (
    <div className="flex h-full flex-col">
      <div className="slim-scroll flex-1 overflow-y-auto px-4 pb-28 pt-4">
        {/* ردیف وضعیت زنده */}
        <div className="flex items-center justify-between">
          <button
            onClick={onSettings}
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-cborder bg-ccard2 text-csoft transition-colors hover:text-cprimary"
            aria-label="تنظیمات"
          >
            <Settings size={18} />
          </button>
          <div className="flex flex-col items-end gap-1">
            <span className="flex items-center gap-1.5 rounded-full border border-csuccess/40 bg-csuccess/10 px-3 py-1.5 text-[11px] font-extrabold text-csuccess">
              <span className="h-2 w-2 rounded-full bg-csuccess pulse-dot" />
              به‌روزرسانی زنده
            </span>
            <span className="num pl-1 text-[10px] text-cmuted">آخرین به‌روزرسانی: {fmtNow(new Date(lastSyncAt || Date.now()))}</span>
          </div>
        </div>

        <h1 className="mt-3 text-[19px] font-extrabold">وضعیت زنده مدیران و اتاق‌ها</h1>

        {/* تب‌ها */}
        <div className="mt-3 flex rounded-2xl border border-cborder bg-ccard2 p-1">
          {(
            [
              { key: "all", label: "همه" },
              { key: "managers", label: "مدیران" },
              { key: "rooms", label: "اتاق‌ها" },
            ] as { key: StateTab; label: string }[]
          ).map((t) => (
            <button
              key={t.key}
              onClick={() => setTab(t.key)}
              className={
                "flex-1 rounded-xl py-2.5 text-[12.5px] font-bold transition-all " +
                (tab === t.key ? "bg-cprimary text-white" : "text-cmuted")
              }
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* مدیران */}
        {showManagers && (
          <div className="mt-4 space-y-2.5">
            {directors.map((p) => {
              const st = managerState(p.id);
              const pill =
                st.state === "meeting"
                  ? { bg: "color-mix(in srgb, var(--danger) 14%, transparent)", color: "var(--danger)", dot: "bg-cdanger", label: "در جلسه" }
                  : st.state === "free"
                    ? { bg: "color-mix(in srgb, var(--success) 14%, transparent)", color: "var(--success)", dot: "bg-csuccess", label: "آزاد" }
                    : { bg: "color-mix(in srgb, var(--muted) 14%, transparent)", color: "var(--muted)", dot: "bg-cmuted", label: "خارج از سازمان" };
              return (
                <article key={p.id} className="glass-card flex items-center gap-3 px-3.5 py-3">
                  <div className="relative">
                    <Avatar name={p.name} color={p.color} src={p.photo} size={52} />
                    <span
                      className={"absolute -bottom-0.5 left-0 h-3.5 w-3.5 rounded-full border-2 border-cbg " + pill.dot}
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <h3 className="text-[14px] font-extrabold">{p.name}</h3>
                    <p className="num mt-0.5 truncate text-[11px] text-cmuted">{st.text}</p>
                  </div>
                  <span
                    className="flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-[10.5px] font-extrabold"
                    style={{ background: pill.bg, color: pill.color }}
                  >
                    <span className={"h-1.5 w-1.5 rounded-full " + pill.dot} />
                    {pill.label}
                  </span>
                  <ChevronLeft size={16} className="shrink-0 text-cmuted" />
                </article>
              );
            })}
          </div>
        )}

        {/* اتاق‌ها */}
        {showRooms && (
          <div className="mt-4 space-y-2.5">
            {ROOMS.map((room) => {
              const st = roomState(room);
              const isBusy = st.state === "busy";
              return (
                <article key={room} className="glass-card flex items-center gap-3 px-3.5 py-3">
                  <RoomArt busy={isBusy} size={58} />
                  <div className="min-w-0 flex-1">
                    <h3 className="truncate text-[13.5px] font-extrabold">{room}</h3>
                    <p className="mt-0.5 text-[11px]" style={{ color: isBusy ? "var(--danger)" : "var(--success)" }}>
                      {st.text}
                    </p>
                    <p className="num mt-0.5 text-[10px] text-cmuted">
                      {st.next
                        ? `رزرو بعدی: ${fmtTime(st.next.start)} — ${st.next.title}`
                        : "رزرو بعدی: —"}
                    </p>
                  </div>
                  <span
                    className="flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-[10.5px] font-extrabold"
                    style={{
                      background: isBusy ? "color-mix(in srgb, var(--danger) 14%, transparent)" : "color-mix(in srgb, var(--success) 14%, transparent)",
                      color: isBusy ? "var(--danger)" : "var(--success)",
                    }}
                  >
                    <span className={"h-1.5 w-1.5 rounded-full " + (isBusy ? "bg-cdanger" : "bg-csuccess pulse-dot")} />
                    {isBusy ? "اشغال" : "آزاد"}
                  </span>
                  <ChevronLeft size={16} className="shrink-0 text-cmuted" />
                </article>
              );
            })}
          </div>
        )}

        {/* همگام‌سازی دستی */}
        <button
          onClick={doSync}
          className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl border border-cborder bg-ccard2 py-3 text-[12px] font-bold text-csoft transition-colors hover:text-cprimary"
        >
          <RefreshCw size={15} className={spinning ? "animate-spin" : ""} />
          به‌روزرسانی وضعیت‌ها
        </button>
        <p className="num mt-2 text-center text-[10px] text-cmuted">
          {toFa(directors.length)} مدیر و {toFa(ROOMS.length)} اتاق در حال مانیتورینگ
        </p>
      </div>
    </div>
  );
}
