"use client";

// خط لولهٔ فیلتر/جست‌وجوی تب رویدادها — آمار، تابع تطبیق فیلترها، مرتب‌سازی،
// صفحه‌بندی و گروه‌بندی روزانه. استخراج‌شده به‌صورت مکانیکی از MeetingsTab
// (اجزای useMemo عیناً همان بدنه‌های قبلی‌اند؛ state و handlers در MeetingsTab می‌مانند).

import { useMemo } from "react";
import {
  meetingBadgeLabel,
  type Meeting,
  type MeetingScope,
  type MeetingStatus,
} from "@/lib/types";
import { norm } from "@/lib/persian";
import { addDaysKey, jalaliDow, keyToDate, parseJKey } from "@/lib/jalali";
import type { ServerUser } from "@/lib/endpoints";
import { categoryOf, type TopCategory } from "@/components/app/create-meeting/config";
import type { Scope, StatusFilter } from "./MeetingsTabToolbar";

export function useMeetingsTabFilters({
  meetings,
  users,
  query,
  status,
  scope,
  selectedDate,
  todayKey,
  advType,
  advDomain,
  advFrom,
  advTo,
  director,
  page,
  PAGE_SIZE,
}: {
  meetings: Meeting[];
  users: ServerUser[];
  query: string;
  status: StatusFilter;
  scope: Scope;
  selectedDate: string;
  todayKey: string;
  advType: "" | TopCategory;
  advDomain: "" | MeetingScope;
  advFrom: string;
  advTo: string;
  director: string;
  page: number;
  PAGE_SIZE: number;
}) {
  const nameById = useMemo(() => {
    const map: Record<string, string> = {};
    for (const u of users) map[u.id] = u.name;
    return map;
  }, [users]);

  const stats = useMemo(
    () => ({
      total: meetings.length,
      scheduled: meetings.filter((m) => (m.status ?? "scheduled") === "scheduled").length,
      done: meetings.filter((m) => m.status === "done").length,
      cancelled: meetings.filter((m) => m.status === "cancelled").length,
    }),
    [meetings],
  );

  /** آیا رویداد با فیلترهای فعلی نمایش داده می‌شود؟ — برای اطلاع پس از ثبت */
  const matchesFilters = useMemo(() => {
    const nq = norm(query);
    return (m: Meeting) => {
      const st: MeetingStatus = m.status ?? "scheduled";
      if (status && st !== status) return false;
      if (director && !m.owners.includes(director)) return false;
      if (scope === "day" && m.dateKey !== selectedDate) return false;
      if (scope === "future" && m.dateKey < todayKey) return false;
      if (scope === "past" && m.dateKey >= todayKey) return false;
      if (scope === "week") {
        const ws = addDaysKey(selectedDate, -jalaliDow(keyToDate(selectedDate)));
        if (m.dateKey < ws || m.dateKey > addDaysKey(ws, 6)) return false;
      }
      if (scope === "month") {
        const j = parseJKey(selectedDate);
        if (!m.dateKey.startsWith(`${j.jy}-${String(j.jm).padStart(2, "0")}-`)) return false;
      }
      if (advType && categoryOf(m.type) !== advType) return false;
      if (advDomain === "internal" && m.type.startsWith("external")) return false;
      if (advDomain === "external" && !m.type.startsWith("external")) return false;
      if (advFrom && m.dateKey < advFrom) return false;
      if (advTo && m.dateKey > advTo) return false;
      if (!nq) return true;
      // دستور جلسه، مهمانان و واحد برگزارکننده هم جست‌وجو می‌شوند
      const hay = norm(
        [
          m.title,
          m.agenda ?? "",
          m.location,
          meetingBadgeLabel(m.type),
          ...m.participants.map((p) => nameById[p.personId] ?? ""),
          ...(m.guests ?? []).map((g) => g.name),
          m.organizerUnitName ?? "",
        ].join(" · "),
      );
      return hay.includes(nq);
    };
  }, [query, status, scope, selectedDate, todayKey, advType, advDomain, advFrom, advTo, nameById, director]);

  const filtered = useMemo(() => {
    const rows = meetings.filter(matchesFilters);
    // مرتب‌سازی: نزدیک‌ترین روز و ساعت بالا (صعودی) — هماهنگ با موبایل
    return rows.sort((a, b) =>
      a.dateKey === b.dateKey ? a.start - b.start : a.dateKey < b.dateKey ? -1 : 1,
    );
  }, [meetings, matchesFilters]);

  const paginated = useMemo(() => {
    const start = (page - 1) * PAGE_SIZE;
    return filtered.slice(start, start + PAGE_SIZE);
    // PAGE_SIZE از حالت ثابت محلی به ورودی هوک تبدیل شده است — مقدار ثابت است (۳۰)
  }, [filtered, page, PAGE_SIZE]);

  /** گروه‌بندی روزانهٔ ردیف‌های صفحهٔ جاری */
  const pageGroups = useMemo(() => {
    const out: { key: string; items: Meeting[] }[] = [];
    for (const m of paginated) {
      const g = out[out.length - 1];
      if (g && g.key === m.dateKey) g.items.push(m);
      else out.push({ key: m.dateKey, items: [m] });
    }
    return out;
  }, [paginated]);

  return { stats, matchesFilters, filtered, paginated, pageGroups };
}
