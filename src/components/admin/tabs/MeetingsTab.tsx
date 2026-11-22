"use client";

// تب مدیریت رویدادها — فهرست کارتی گروه‌بندی‌شده بر اساس روز با گروه باز/بسته
// مستقل (− باز / + بسته، همه باز در ابتدا)، کلیک روی هر رویداد = جزئیات کامل،
// نشان‌های وضعیت/پذیرایی/جلسهٔ مشترک/تکرار، جست‌وجو و فیلترها، ویرایش سریع،
// لغو با علت و حذف دائمی، و به‌روزرسانی فوری فهرست پس از هر عملیات (بدون رفرش).
//
// • آمار بالای فهرست تعاملی است: با کلیک، همان وضعیت فیلتر می‌شود.
// • اگر فیلتر فعال مانع نمایش رویداد تازه ثبت‌شده شود، کاربر با امکان «نمایش» مطلع می‌شود.

import { useEffect, useState } from "react";
import { toast } from "sonner";
import {
	fetchAllMeetings,
	fetchAllMissions,
	fetchAllUsers,
	fetchLocations,
	markMeetingDone,
	restoreMeeting,
	type AdminLocation,
} from "@/lib/admin-api";
import { errorMessage } from "@/lib/api";
import {
	type MeetingTemplate,
	type Meeting,
	type MeetingScope,
	type Mission,
} from "@/lib/types";
import type { ServerUser } from "@/lib/endpoints";
import { dayKeyInTz, minutesInDay } from "@/lib/now";
import type { TopCategory } from "@/components/app/create-meeting/config";
import { AdminCard } from "../ui";
import { TemplatesManager } from "../meetings/TemplatesManager";
import { MeetingsTabHeader } from "./MeetingsTabHeader";
import { MeetingsTabToolbar, type Scope, type StatusFilter } from "./MeetingsTabToolbar";
import { useMeetingsTabFilters } from "./MeetingsTabFilters";
import { MeetingsTabList } from "./MeetingsTabList";
import { MeetingsTabDialogs } from "./MeetingsTabDialogs";

export function MeetingsTab({ me }: { me: ServerUser }) {
  // زیرزبانهٔ صفحه: «رویدادها» یا مدیریت «الگوها» — هر دو در همان مسیر قابل کشف
  const [view, setView] = useState<"events" | "templates">("events");
  const [meetings, setMeetings] = useState<Meeting[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<StatusFilter>("");
  const [scope, setScope] = useState<Scope>("day");
  const [selectedDate, setSelectedDate] = useState(() => dayKeyInTz(new Date()));
  // فیلتر پیشرفته — تاریخ، نوع (دسته) و دامنه
  const [advOpen, setAdvOpen] = useState(false);
  const [advType, setAdvType] = useState<"" | TopCategory>("");
  const [advDomain, setAdvDomain] = useState<"" | MeetingScope>("");
  const [advFrom, setAdvFrom] = useState("");
  const [advTo, setAdvTo] = useState("");
  const [pickFrom, setPickFrom] = useState(false);
  const [pickTo, setPickTo] = useState(false);
  const [pickDay, setPickDay] = useState(false);
  const [director, setDirector] = useState("");
  const [cancelTarget, setCancelTarget] = useState<Meeting | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<Meeting | null>(null);
  /** مبدأ «ثبت دوباره» — فرم با دادهٔ قابل استفادهٔ مجدد پیش‌پر می‌شود */
  const [duplicateTarget, setDuplicateTarget] = useState<Meeting | null>(null);
  /** الگوی انتخابی از مدیریت الگوها — فرم ثبت با آن پیش‌پر می‌شود */
  const [templateToUse, setTemplateToUse] = useState<MeetingTemplate | null>(null);
  const [detail, setDetail] = useState<Meeting | null>(null);
  const [users, setUsers] = useState<ServerUser[]>([]);
  const [locations, setLocations] = useState<AdminLocation[]>([]);
  const [missions, setMissions] = useState<Mission[]>([]);
  const [page, setPage] = useState(1);
  const PAGE_SIZE = 30;

  // گروه‌های روز — همهٔ روزها به‌صورت پیش‌فرض باز هستند؛ کلید غایب = باز
  const [closedDays, setClosedDays] = useState<Record<string, boolean>>({});

  // ساعت زنده (هر ۳۰ ثانیه) — مبنای گیت زمانی دکمهٔ «انجام شد»
  const [nowMs, setNowMs] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNowMs(Date.now()), 30000);
    return () => clearInterval(t);
  }, []);

  const load = async () => {
    try {
      const [rows, us, locs, ms] = await Promise.all([
        fetchAllMeetings(),
        fetchAllUsers(),
        fetchLocations(),
        fetchAllMissions(),
      ]);
      setMeetings(rows);
      setUsers(us);
      setLocations(locs);
      setMissions(ms);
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
    setPage(1);
  }, [query, status, scope, selectedDate, advType, advDomain, advFrom, advTo, director]);

  const todayKey = dayKeyInTz(new Date(nowMs));
  const nowMin = minutesInDay(new Date(nowMs));

  const { stats, matchesFilters, filtered, pageGroups } = useMeetingsTabFilters({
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
  });

  const clearAdvanced = () => {
    setAdvType("");
    setAdvDomain("");
    setAdvFrom("");
    setAdvTo("");
  };

  const resetFilters = () => {
    setQuery("");
    setStatus("");
    setScope("day");
    setSelectedDate(todayKey);
    setDirector("");
    clearAdvanced();
  };

  const markDone = async (m: Meeting) => {
    try {
      await markMeetingDone(m.id);
      toast.success("«انجام شد» ثبت شد", { description: `${m.title} — برگزار و تمام شده` });
      await load();
    } catch (error) {
      toast.error(errorMessage(error));
    }
  };

  const restore = async (m: Meeting) => {
    try {
      await restoreMeeting(m.id);
      toast.success("به حالت «تنظیم‌شده» بازگشت");
      await load();
    } catch (error) {
      toast.error(errorMessage(error));
    }
  };

  return (
    <div className="space-y-4">
      <AdminCard>
        <MeetingsTabHeader
          view={view}
          setView={setView}
          stats={stats}
          me={me}
          setFormOpen={setFormOpen}
        />

        {/* ---------- نوار ابزار: جست‌وجو، بازه و فیلتر پیشرفته (فقط نمای رویدادها) ---------- */}
        {view === "events" && (
          <MeetingsTabToolbar
            query={query}
            setQuery={setQuery}
            status={status}
            setStatus={setStatus}
            scope={scope}
            setScope={setScope}
            selectedDate={selectedDate}
            setSelectedDate={setSelectedDate}
            todayKey={todayKey}
            director={director}
            setDirector={setDirector}
            users={users}
            advOpen={advOpen}
            setAdvOpen={setAdvOpen}
            advType={advType}
            setAdvType={setAdvType}
            advDomain={advDomain}
            setAdvDomain={setAdvDomain}
            advFrom={advFrom}
            setAdvFrom={setAdvFrom}
            advTo={advTo}
            setAdvTo={setAdvTo}
            setPickFrom={setPickFrom}
            setPickTo={setPickTo}
            setPickDay={setPickDay}
            stats={stats}
            clearAdvanced={clearAdvanced}
          />
        )}

        {view === "templates" && (
          <div className="p-4">
            <TemplatesManager
              users={users}
              onUse={(t) => {
                setTemplateToUse(t);
                setFormOpen(true);
              }}
            />
          </div>
        )}

        {view === "events" && (
          <MeetingsTabList
            loading={loading}
            filtered={filtered}
            query={query}
            pageGroups={pageGroups}
            closedDays={closedDays}
            setClosedDays={setClosedDays}
            todayKey={todayKey}
            nowMin={nowMin}
            nowMs={nowMs}
            users={users}
            me={me}
            page={page}
            PAGE_SIZE={PAGE_SIZE}
            setPage={setPage}
            markDone={markDone}
            restore={restore}
            setDetail={setDetail}
            setEditTarget={setEditTarget}
            setDuplicateTarget={setDuplicateTarget}
            setFormOpen={setFormOpen}
            setCancelTarget={setCancelTarget}
            resetFilters={resetFilters}
          />
        )}
      </AdminCard>

      <MeetingsTabDialogs
        formOpen={formOpen}
        setFormOpen={setFormOpen}
        editTarget={editTarget}
        setEditTarget={setEditTarget}
        duplicateTarget={duplicateTarget}
        setDuplicateTarget={setDuplicateTarget}
        templateToUse={templateToUse}
        setTemplateToUse={setTemplateToUse}
        users={users}
        locations={locations}
        missions={missions}
        meetings={meetings}
        load={load}
        matchesFilters={matchesFilters}
        resetFilters={resetFilters}
        detail={detail}
        setDetail={setDetail}
        pickFrom={pickFrom}
        setPickFrom={setPickFrom}
        pickTo={pickTo}
        setPickTo={setPickTo}
        pickDay={pickDay}
        setPickDay={setPickDay}
        advFrom={advFrom}
        setAdvFrom={setAdvFrom}
        advTo={advTo}
        setAdvTo={setAdvTo}
        selectedDate={selectedDate}
        setSelectedDate={setSelectedDate}
        setScope={setScope}
        todayKey={todayKey}
        cancelTarget={cancelTarget}
        setCancelTarget={setCancelTarget}
      />

    </div>
  );
}

/** صفحه‌بندی — بازهٔ نمایش + ناوبری فشرده */
