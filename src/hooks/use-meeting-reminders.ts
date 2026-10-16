// موتور یادآوری جلسات (۱۵ دقیقه قبل + لحظه شروع) — استخراج از AppShell، بدون تغییر رفتار
import { useEffect } from "react";
import { toast } from "sonner";
import { useApp } from "@/lib/store";
import { dateToKey } from "@/lib/jalali";
import { toFaDigits } from "@/lib/digits";

const PRE_MINUTES = 15;
const CHECK_MS = 20_000;
const START_WINDOW_MS = 60_000;

function startOfMeetingMs(now: Date, startMin: number): number {
  const d = new Date(now);
  d.setHours(Math.floor(startMin / 60), startMin % 60, 0, 0);
  return d.getTime();
}

function fmtClock(startMin: number): string {
  const h = Math.floor(startMin / 60);
  const m = String(startMin % 60).padStart(2, "0");
  return `${toFaDigits(h)}:${toFaDigits(m)}`;
}

/** هر ۲۰ ثانیه جلسات امروز را بررسی و یادآوری/صدا را شلیک می‌کند */
export function useMeetingReminders(playChime: () => void): void {
  useEffect(() => {
    const check = () => {
      const {
        meetings,
        settings: st,
        firedReminders,
        pushNotif: push,
        markReminderFired: mark,
      } = useApp.getState();
      const now = new Date();
      const todayKey = dateToKey(now);
      const nowMs = now.getTime();
      for (const m of meetings) {
        if (m.dateKey !== todayKey || m.type === "prayer") continue;
        const startMs = startOfMeetingMs(now, m.start);
        const preKey = `pre15-${m.id}-${m.dateKey}`;
        const startKey = `start-${m.id}-${m.dateKey}`;
        if (
          nowMs >= startMs - PRE_MINUTES * 60000 &&
          nowMs < startMs &&
          !firedReminders.includes(preKey)
        ) {
          mark(preKey);
          push({
            kind: "reminder",
            title: "یادآوری ۱۵ دقیقه تا شروع جلسه",
            body: `${m.title} ساعت ${fmtClock(m.start)} آغاز می‌شود.`,
          });
          if (m.type === "urgent" && st.specialAlert) playChime();
          toast.warning("۱۵ دقیقه تا شروع جلسه", { description: m.title });
        }
        if (
          nowMs >= startMs &&
          nowMs < startMs + START_WINDOW_MS &&
          !firedReminders.includes(startKey)
        ) {
          mark(startKey);
          push({ kind: "reminder", title: "شروع جلسه", body: `${m.title} — ${m.location}` });
          if (m.type === "urgent" && st.specialAlert) playChime();
        }
      }
    };
    check();
    const t = setInterval(check, CHECK_MS);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
}
