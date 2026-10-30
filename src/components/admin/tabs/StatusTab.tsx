"use client";

// تب وضعیت — وضعیت زندهٔ مدیران و اتاق‌ها (معادل وب «صفحه وضعیت» اپ موبایل)
//
// • مدیران: در جلسه / آزاد / خارج از سازمان
// • اتاق‌ها: اشغال / آزاد + رزرو بعدی
// • بر پایهٔ جلسات امروز و ساعت جاری، با به‌روزرسانی خودکار و دستی

import { useEffect, useMemo, useState } from "react";
import { Activity, ChevronLeft, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import {
  fetchAllMeetings,
  fetchAllUsers,
  fetchLocations,
  type AdminLocation,
} from "@/lib/admin-api";
import { errorMessage } from "@/lib/api";
import { toPerson, type ServerUser } from "@/lib/endpoints";
import type { Person } from "@/lib/types";
import { dateToKey } from "@/lib/jalali";
import { fmtNow, fmtTime, toFa } from "@/lib/format";
import { Avatar, RoomArt } from "@/components/app/Avatar";
import { AdminButton, AdminCard, CardHeader, EmptyState } from "../ui";

type StateTab = "all" | "managers" | "rooms";

export function StatusTab() {
  const [meetings, setMeetings] = useState<Awaited<ReturnType<typeof fetchAllMeetings>>>([]);
  const [people, setPeople] = useState<Person[]>([]);
  const [locations, setLocations] = useState<AdminLocation[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<StateTab>("all");
  const [now, setNow] = useState(() => new Date());
  const [lastSyncAt, setLastSyncAt] = useState<number>(() => Date.now());

  const load = async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const [ms, us, locs] = await Promise.all([fetchAllMeetings(), fetchAllUsers(), fetchLocations()]);
      setMeetings(ms.filter((m) => m.status !== "cancelled"));
      setPeople(us.filter((u) => u.isActive !== false).map((u: ServerUser) => toPerson(u)));
      setLocations(locs.filter((l) => l.isActive));
      setLastSyncAt(Date.now());
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 30_000);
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
    const involves = (m: (typeof todayMeetings)[number]) =>
      m.participants.some((p) => p.personId === personId) || m.owners.includes(personId);
    const current = todayMeetings.find((m) => nowMin >= m.start && nowMin < m.end && involves(m));
    if (current) return { state: "meeting" as const, text: `در جلسه تا ساعت ${fmtTime(current.end)}` };
    const next = todayMeetings.find((m) => m.start > nowMin && involves(m));
    if (next) return { state: "free" as const, text: `در دفتر و آزاد — جلسه بعدی ${fmtTime(next.start)}` };
    return { state: "free" as const, text: "در دفتر و آزاد" };
  };

  const roomState = (room: string) => {
    const current = todayMeetings.find((m) => nowMin >= m.start && nowMin < m.end && m.location === room);
    if (current) return { state: "busy" as const, text: `اشغال تا ساعت ${fmtTime(current.end)}`, next: null };
    const next = todayMeetings.find((m) => m.start > nowMin && m.location === room) ?? null;
    return { state: "free" as const, text: "آزاد", next };
  };

  const directors = people.filter((p) => p.kind === "boss" || p.kind === "director");
  const showManagers = tab !== "rooms";
  const showRooms = tab !== "managers";

  const doSync = async () => {
    await load(true);
    setNow(new Date());
    toast.success("وضعیت‌ها به‌روزرسانی شد");
  };

  return (
    <div className="mx-auto max-w-6xl space-y-4">
      <AdminCard>
        <CardHeader
          title="وضعیت زندهٔ مدیران و اتاق‌ها"
          subtitle={`آخرین به‌روزرسانی: ${fmtNow(new Date(lastSyncAt))}`}
          action={
            <AdminButton onClick={() => void doSync()} busy={loading}>
              <RefreshCw size={14} />
              به‌روزرسانی وضعیت‌ها
            </AdminButton>
          }
        />

        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-cborder px-4 py-3">
          <div className="flex rounded-xl border border-cborder bg-ccard2 p-1">
            {(
              [
                { key: "all", label: "همه" },
                { key: "managers", label: "مدیران" },
                { key: "rooms", label: "اتاق‌ها" },
              ] as { key: StateTab; label: string }[]
            ).map((t) => (
              <button
                key={t.key}
                type="button"
                onClick={() => setTab(t.key)}
                className={`rounded-lg px-4 py-2 text-[12px] font-bold transition-colors ${
                  tab === t.key ? "bg-cprimary text-white" : "text-cmuted hover:text-ctext"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
          <span className="flex items-center gap-1.5 rounded-full border border-csuccess/40 bg-csuccess/10 px-3 py-1.5 text-[11px] font-extrabold text-csuccess">
            <span className="h-2 w-2 rounded-full bg-csuccess pulse-dot" />
            به‌روزرسانی زنده
          </span>
        </div>

        {loading ? (
          <EmptyState icon={<Activity size={20} />} title="در حال بارگذاری وضعیت..." />
        ) : (
          <div className="space-y-5 p-4">
            {showManagers && (
              <section>
                <h2 className="mb-2 text-[12.5px] font-extrabold text-ctext">مدیران</h2>
                {directors.length === 0 ? (
                  <EmptyState icon={<Activity size={20} />} title="مدیری برای نمایش نیست" />
                ) : (
                  <div className="grid gap-2.5 lg:grid-cols-2">
                    {directors.map((p) => {
                      const st = managerState(p.id);
                      const pill =
                        st.state === "meeting"
                          ? { bg: "color-mix(in srgb, var(--danger) 14%, transparent)", color: "var(--danger)", dot: "bg-cdanger", label: "در جلسه" }
                          : st.state === "free"
                            ? { bg: "color-mix(in srgb, var(--success) 14%, transparent)", color: "var(--success)", dot: "bg-csuccess", label: "آزاد" }
                            : { bg: "color-mix(in srgb, var(--muted) 14%, transparent)", color: "var(--muted)", dot: "bg-cmuted", label: "خارج از سازمان" };
                      return (
                        <article key={p.id} className="flex items-center gap-3 rounded-2xl border border-cborder bg-ccard2 px-3.5 py-3">
                          <div className="relative">
                            <Avatar name={p.name} color={p.color} src={p.photo} size={44} />
                            <span className={"absolute -bottom-0.5 left-0 h-3.5 w-3.5 rounded-full border-2 border-ccard2 " + pill.dot} />
                          </div>
                          <div className="min-w-0 flex-1">
                            <h3 className="text-[13.5px] font-extrabold">{p.name}</h3>
                            <p className="num mt-0.5 truncate text-[11px] text-cmuted">{st.text}</p>
                          </div>
                          <span
                            className="flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-[10.5px] font-extrabold"
                            style={{ background: pill.bg, color: pill.color }}
                          >
                            <span className={"h-1.5 w-1.5 rounded-full " + pill.dot} />
                            {pill.label}
                          </span>
                        </article>
                      );
                    })}
                  </div>
                )}
              </section>
            )}

            {showRooms && (
              <section>
                <h2 className="mb-2 text-[12.5px] font-extrabold text-ctext">اتاق‌ها</h2>
                {locations.length === 0 ? (
                  <EmptyState icon={<Activity size={20} />} title="مکانی برای نمایش نیست" />
                ) : (
                  <div className="grid gap-2.5 lg:grid-cols-2">
                    {locations.map((loc) => {
                      const st = roomState(loc.name);
                      const isBusy = st.state === "busy";
                      return (
                        <article key={loc.id} className="flex items-center gap-3 rounded-2xl border border-cborder bg-ccard2 px-3.5 py-3">
                          <RoomArt busy={isBusy} size={52} />
                          <div className="min-w-0 flex-1">
                            <h3 className="truncate text-[13px] font-extrabold">{loc.name}</h3>
                            <p className="mt-0.5 text-[11px]" style={{ color: isBusy ? "var(--danger)" : "var(--success)" }}>
                              {st.text}
                            </p>
                            <p className="num mt-0.5 text-[10px] text-cmuted">
                              {st.next ? `رزرو بعدی: ${fmtTime(st.next.start)} — ${st.next.title}` : "رزرو بعدی: —"}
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
                        </article>
                      );
                    })}
                  </div>
                )}
              </section>
            )}

            <p className="num flex items-center justify-center gap-1.5 text-[10.5px] text-cmuted">
              <ChevronLeft size={13} aria-hidden />
              {toFa(directors.length)} مدیر و {toFa(locations.length)} اتاق در حال مانیتورینگ
            </p>
          </div>
        )}
      </AdminCard>
    </div>
  );
}
