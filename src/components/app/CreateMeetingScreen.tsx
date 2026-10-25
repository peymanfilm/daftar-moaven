"use client";

// صفحه ۳: ثبت و تنظیم جلسه جدید (Quick Create) با بررسی هوشمند لحظه‌ای تداخل
// بخش‌های فرمی در Sheet‌های جداگانه قرار دارند تا صفحه اصلی شلوغ نباشد

import { useState, useCallback, useEffect } from "react";
import {
  CalendarDays,
  ChevronDown,
  Clock,
  X,
  Users,
  Check,
  CheckCircle2,
  Timer,
  Send as SendIcon,
} from "lucide-react";
import { toast } from "sonner";
import { useApp, newId } from "@/lib/store";
import { conflictsFor } from "@/lib/scheduling";
import { usePeople, usePersonLookup } from "@/hooks/use-people";
import { MEETING_TYPE_LABEL, type Meeting, type MeetingType, type Person } from "@/lib/types";
import { TYPE_STYLE, CLASS_NAMES } from "@/lib/constants";
import { dateToKey, fmtJDate, fmtJFull } from "@/lib/jalali";
import { fmtTime, fmtDuration } from "@/lib/format";
import { JalaliDatePicker, TimePickerSheet, Sheet } from "./Pickers";
import { Avatar } from "./Avatar";
import { Switch } from "@/components/shared/Switch";
import { useMeetingConflicts } from "@/hooks/use-meeting-conflicts";

export function CreateMeetingScreen({
  onDone,
  editId,
  initialMissionId,
}: {
  onDone: () => void;
  editId?: string;
  initialMissionId?: string;
}) {
  const meetings = useApp((s) => s.meetings);
  const missions = useApp((s) => s.missions);
  const settings = useApp((s) => s.settings);
  const locations = useApp((s) => s.locations);
  const addMeeting = useApp((s) => s.addMeeting);
  const updateMeeting = useApp((s) => s.updateMeeting);
  const people = usePeople();
  const personById = usePersonLookup();

  const editing = editId ? meetings.find((m) => m.id === editId) : undefined;

  // ---------- Fields ----------
  const [title, setTitle] = useState(editing?.title ?? "");
  const [dateKey, setDateKey] = useState(editing?.dateKey ?? dateToKey(new Date()));
  const [start, setStart] = useState(editing?.start ?? 10 * 60);
  const [end, setEnd] = useState(editing?.end ?? 11 * 60 + 30);
  const [participants, setParticipants] = useState<string[]>(editing?.participants.map((p) => p.personId) ?? ["dg", "ali"]);
  const [location, setLocation] = useState(editing?.location ?? locations[0]?.name ?? "");
  const [missionId, setMissionId] = useState(editing?.missionId ?? initialMissionId ?? "");
  const [buffer, setBuffer] = useState((editing?.bufferBefore ?? 15) > 0);
  const [checklist, setChecklist] = useState(editing?.checklist ?? []);
  const [checkText, setCheckText] = useState("");

  // meeting type (now includes council / headship)
  const [meetingType, setMeetingType] = useState<MeetingType>(editing?.type ?? "internal");

  // teaching-specific
  const [term, setTerm] = useState(editing?.term ?? "");
  const [courseName, setCourseName] = useState(editing?.courseName ?? "");
  const [className, setClassName] = useState(editing?.className ?? "");

  // required participants (حضور اجباری)
  const [requiredParticipants, setRequiredParticipants] = useState<string[]>(editing?.requiredParticipants ?? []);

  // recurring
  const [isRecurring, setIsRecurring] = useState(!!editing?.recurring);
  const [recurPattern, setRecurPattern] = useState<"weekly" | "monthly">(editing?.recurring?.pattern ?? "weekly");
  const [recurDays, setRecurDays] = useState<number[]>(editing?.recurring?.daysOfWeek ?? []);
  const [recurDayOfMonth, setRecurDayOfMonth] = useState<number | undefined>(editing?.recurring?.dayOfMonth);
  const [recurEndDateKey, setRecurEndDateKey] = useState(editing?.recurring?.endDateKey ?? "");

// ==PART1==

  // ---------- UI state (sheets only - main page stays clean) ----------
  const [pickDate, setPickDate] = useState(false);
  const [pickStart, setPickStart] = useState(false);
  const [pickEnd, setPickEnd] = useState(false);
  const [pickLoc, setPickLoc] = useState(false);
  const [pickPeople, setPickPeople] = useState(false);
  const [pickMission, setPickMission] = useState(false);
  const [pickClass, setPickClass] = useState(false); // class picker for teaching
  const [pickRecurring, setPickRecurring] = useState(false); // recurring config sheet

  const selectedMission = missions.find((m) => m.id === missionId);

  // ---------- conflict check ----------
  const buf = buffer ? 15 : 0;
  const { conflicts, suggested } = useMeetingConflicts({
    meetings,
    participants,
    dateKey,
    start,
    end,
    bufferMin: buf,
    editingId: editing?.id,
    workStart: settings.workStart,
    workEnd: settings.workEnd,
  });

  const selectable: Person[] = people.filter((p) => p.kind !== "boss" || participants.includes(p.id));

  const meetingTypeStyle = TYPE_STYLE[meetingType];
  const isTeaching = meetingType === "teaching";
  const isCouncilOrHeadship = meetingType === "council" || meetingType === "headship";
  const showClassPicker = isTeaching;

  const recurringConfig: Meeting["recurring"] | undefined = isRecurring
    ? recurPattern === "weekly"
      ? { pattern: "weekly", daysOfWeek: recurDays, endDateKey: recurEndDateKey || undefined }
      : { pattern: "monthly", dayOfMonth: recurDayOfMonth, endDateKey: recurEndDateKey || undefined }
    : undefined;

  const handleSubmit = useCallback(() => {
    if (!title.trim()) {
      toast.error("عنوان جلسه را وارد کنید");
      return;
    }
    if (end <= start) {
      toast.error("زمان پایان باید بعد از زمان شروع باشد");
      return;
    }
    if (conflicts.length > 0) {
      toast.error("تداخل با جلسات قبلی در این ساعت وجود دارد");
      return;
    }

    const payload: Meeting = {
      id: editing?.id ?? newId("mtg"),
      title: title.trim(),
      dateKey,
      start,
      end,
      type: meetingType,
      owners: participants.includes("dg") ? ["dg", "me"] : ["me"],
      missionId: missionId || undefined,
      term: isTeaching ? term : undefined,
      courseName: isTeaching ? courseName : undefined,
      className: isTeaching ? className : undefined,
      location,
      bufferBefore: buffer ? 15 : 0,
      bufferAfter: 0,
      participants: participants.map((pid) => ({ personId: pid, status: "accepted" })),
      checklist,
      note: "",
      createdAt: Date.now(),
      ...(isRecurring ? { recurring: recurringConfig } : {}),
      ...(requiredParticipants.length > 0 ? { requiredParticipants } : {}),
    };

    if (editing) {
      updateMeeting(editing.id, payload);
      toast.success("جلسه به‌روزرسانی شد");
    } else {
      addMeeting(payload);
      toast.success("جلسه ثبت شد");
    }
    onDone();
  }, [title, dateKey, start, end, participants, location, missionId, buffer,
    checklist, meetingType, term, courseName, className,
    isTeaching, conflicts, editing, newId, addMeeting, updateMeeting, onDone,
    buffer, isRecurring, recurringConfig, requiredParticipants, recurEndDateKey]);

// ==PART2==

  return (
    <div className="slim-scroll space-y-3 p-4">
      {/* ===== HEADER: title + type ===== */}
      <section className="glass-card px-4 py-3.5">
        <div className="flex items-start justify-between gap-3 mb-3">
          <div className="flex items-center gap-2">
            <button onClick={onDone}
              className="flex h-8 w-8 items-center justify-center rounded-full border border-cborder bg-ccard2 text-cmuted hover:text-cdanger hover:border-cdanger/50 transition-colors"
              aria-label="بستن">
              <X size={16} />
            </button>
            <span className="text-[13px] font-bold text-ctext">
              {editing ? "ویرایش جلسه" : "جلسه جدید"}
            </span>
          </div>
          <button onClick={handleSubmit}
            disabled={!title.trim() || conflicts.length > 0}
            className="flex items-center gap-1.5 rounded-xl bg-cprimary px-4 py-2 text-[12px] font-bold text-white transition-colors disabled:opacity-40 hover:bg-cprimary/90">
            <CheckCircle2 size={15} />
            <span>{editing ? "به‌روزرسانی" : "ثبت جلسه"}</span>
          </button>
        </div>
        <div className="flex flex-wrap items-end gap-3">
          <div className="flex-1 min-w-0">
            <label className="mb-1 block text-[11px] font-bold text-cmuted">عنوان جلسه</label>
            <input value={title} onChange={(e) => setTitle(e.target.value)}
              className="w-full rounded-xl border border-cborder bg-ccard2 px-3 py-2.5 text-right text-[13px] font-medium focus:ring-2 focus:ring-cprimary/50 focus:border-cprimary"
              placeholder="عنوان جلسه را وارد کنید" />
          </div>
          <div className="flex items-center gap-2">
            <label className="mb-1 block text-[11px] font-bold text-cmuted">نوع جلسه</label>
            <div className="flex flex-wrap gap-1.5">
              {(["internal","teaching","council","headship","guest","urgent","prayer"] as MeetingType[]).map((t) => {
                const isSel = meetingType === t;
                return (
                  <button key={t} onClick={() => {
                    setMeetingType(t);
                    // با انتخاب نوع «تدریس»، شیت انتخاب کلاس بلافاصله باز شود
                    if (t === "teaching") setPickClass(true);
                  }}
                    className={"flex items-center gap-1.5 rounded-xl border px-2 py-1.5 text-[10px] font-medium transition-colors whitespace-nowrap " +
                      (isSel ? `border-${TYPE_STYLE[t].solid.replace('#','')} bg-cprimary-soft text-cprimary` : "border-cborder bg-ccard2 text-csoft hover:border-cprimary/40")}>
                    <span className="w-2 h-2 rounded-full" style={{ backgroundColor: TYPE_STYLE[t].solid }}></span>
                    {MEETING_TYPE_LABEL[t]}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* ===== DATE & TIME ===== */}
      <section className="glass-card px-4 py-3.5">
        <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
          <button onClick={() => setPickDate(true)}
            className="flex items-center justify-between rounded-xl border border-cborder bg-ccard2 px-3 py-3 transition-colors hover:border-cprimary/50">
            <span className="flex items-center gap-2 text-[12px] font-semibold">
              <CalendarDays size={14} className="text-cprimary" />
              {fmtJFull(dateKey)}
            </span>
            <ChevronDown size={14} className="text-cmuted" />
          </button>
          <button onClick={() => setPickStart(true)}
            className="flex items-center justify-between rounded-xl border border-cborder bg-ccard2 px-3 py-3 transition-colors hover:border-cprimary/50">
            <span className="flex items-center gap-1.5 text-[12px] font-semibold">
              <Clock size={13} className="text-cprimary" />
              {fmtTime(start)}
            </span>
            <ChevronDown size={13} className="text-cmuted" />
          </button>
          <button onClick={() => setPickEnd(true)}
            className="flex items-center justify-between rounded-xl border border-cborder bg-ccard2 px-3 py-3 transition-colors hover:border-cprimary/50">
            <span className="flex items-center gap-1.5 text-[12px] font-semibold">
              <Clock size={13} className="text-cprimary" />
              {fmtTime(end)}
            </span>
            <ChevronDown size={13} className="text-cmuted" />
          </button>
        </div>
        <p className="mt-2 text-[10.5px] text-cmuted">مدت جلسه: {fmtDuration(end - start)}</p>
      </section>

      {/* ===== RECURRING ===== */}
      <section className="glass-card px-4 py-3.5">
        <div className="flex items-center gap-2">
          <Switch checked={isRecurring} onChange={setIsRecurring} />
          <span className="text-[12px] font-medium">جلسه تکرار شونده (هفته‌ای/ماهانه)</span>
        </div>
        {isRecurring && (
          <div className="mt-3 space-y-2">
            <div className="flex gap-3 text-[11px]">
              <button onClick={() => setRecurPattern("weekly")}
                className={"flex-1 rounded-xl border px-2 py-2 text-center " +
                  (recurPattern === "weekly" ? "border-cprimary bg-cprimary-soft text-cprimary" : "border-cborder bg-ccard2 text-csoft")}>
                هفتگی
              </button>
              <button onClick={() => setRecurPattern("monthly")}
                className={"flex-1 rounded-xl border px-2 py-2 text-center " +
                  (recurPattern === "monthly" ? "border-cprimary bg-cprimary-soft text-cprimary" : "border-cborder bg-ccard2 text-csoft")}>
                ماهانه
              </button>
            </div>
            {recurPattern === "weekly" && (
              <div className="flex gap-2 flex-wrap">
                {["شنبه","یکشنبه","دوشنبه","سه‌شنبه","چهارشنبه","پنج‌شنبه","جمعه"].map((label, i) => {
                  const d = i;
                  const sel = recurDays.includes(d);
                  return (
                    <button key={d} onClick={() => setRecurDays((prev) => (sel ? prev.filter((x) => x !== d) : [...prev, d]))}
                      className={"h-7 w-7 rounded-xl border text-[10px] font-bold " +
                        (sel ? "border-cprimary bg-cprimary-soft text-cprimary" : "border-cborder bg-ccard2 text-csoft hover:border-cprimary/40")}>
                      {label}
                    </button>
                  );
                })}
              </div>
            )}
            {recurPattern === "monthly" && (
              <div className="flex items-end gap-2">
                <input type="number" min="1" max="31" value={recurDayOfMonth ?? ""}
                  onChange={(e) => setRecurDayOfMonth(e.target.value ? Number(e.target.value) : undefined)}
                  className="w-12 rounded-xl border border-cborder bg-ccard2 px-2 py-2 text-right text-[12px] text-center"
                  placeholder="روز" />
                <span className="text-[10px] text-cmuted">روز هر ماه</span>
              </div>
            )}
            <button
              onClick={() => setPickRecurring(true)}
              className="flex w-full items-center justify-between rounded-xl border border-cborder bg-ccard2 px-3 py-2.5 text-right transition-colors hover:border-cprimary/40"
            >
              <span className="text-[11px]">تاریخ پایان تکرار</span>
              {recurEndDateKey ? (
                <span className="text-[10px] text-cprimary font-medium">{recurEndDateKey}</span>
              ) : (
                <ChevronDown size={14} className="text-cmuted" />
              )}
            </button>
          </div>
        )}
      </section>

      {/* ===== PARTICIPANTS ===== */}
      <section className="glass-card px-4 py-3.5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Users size={14} className="text-cprimary" />
            <span className="text-[12px] font-bold">شرکت‌کنندگان</span>
            {requiredParticipants.length > 0 && (
              <span className="rounded-full bg-cwarn/15 px-1.5 py-0.5 text-[8px] font-bold text-cwarn">
                {requiredParticipants.length} اجباری
              </span>
            )}
          </div>
          <button onClick={() => setPickPeople(true)}
            className="flex items-center gap-1 text-[11px] text-cprimary hover:text-cprimary/80 transition-colors">
            <Users size={12} />
            <span className="underline underline-offset-2">انتخاب</span>
          </button>
        </div>
        <div className="mt-2 flex flex-wrap gap-2">
          {participants.map((pid) => {
            const p = personById(pid);
            const required = requiredParticipants.includes(pid);
            return (
              <span key={pid} className="flex items-center gap-1.5 rounded-full border border-cborder bg-ccard2 py-1 pl-1 pr-2">
                <Avatar name={p.name} color={p.color} src={p.photo} size={22} />
                <span className="text-[10.5px] font-medium">{p.name}</span>
                {required && (
                  <span className="rounded-full bg-cwarn/15 px-1 py-0.5 text-[8px] font-bold text-cwarn">اجباری</span>
                )}
                <button onClick={() => setParticipants((ps) => ps.filter((x) => x !== pid))}
                  className="flex h-4 w-4 items-center justify-center rounded-full text-cmuted transition-colors hover:text-cdanger"
                  aria-label={`حذف ${p.name}`}>
                  <X size={10} />
                </button>
              </span>
            );
          })}
          {participants.length === 0 && (
            <p className="text-[11px] text-cmuted">هیچ شرکت‌کننده‌ای انتخاب نشده</p>
          )}
        </div>
      </section>

      {/* ===== LOCATION & MISSION ===== */}
      <section className="glass-card px-4 py-3.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 rounded-xl border border-cborder bg-ccard2 px-3 py-2">
            <span className="text-[12px]">{location}</span>
          </div>
          <button onClick={() => setPickLoc(true)}
            className="text-[11px] text-cprimary underline underline-offset-2">تغییر</button>
          {missionId && (
            <div className="flex items-center gap-2 rounded-xl border border-cprimary/40 bg-cprimary-soft px-3 py-2">
              <span className="text-[10.5px] font-bold text-cprimary">{selectedMission?.title}</span>
              <button onClick={() => setMissionId("")}
                className="flex h-5 w-5 items-center justify-center rounded-full text-cdanger/70 hover:text-cdanger"
                aria-label="حذف ماموریت">
                <X size={11} />
              </button>
            </div>
          )}
          {!missionId && (
            <button onClick={() => setPickMission(true)}
              className="text-[11px] text-cprimary underline underline-offset-2 hover:text-cprimary/80">
              ماموریت مرتبط
            </button>
          )}
        </div>
      </section>

      {/* ===== BUFFER & CHECKLIST ===== */}
      <section className="glass-card px-4 py-3.5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Timer size={14} className="text-cprimary" />
            <span className="text-[12px] font-bold">مهلت تنفس قبل از جلسه</span>
          </div>
          <div className="flex items-center gap-2">
            <Switch checked={buffer} onChange={setBuffer} />
            <span className="text-[12px] font-medium">۱۵ دقیقه</span>
          </div>
        </div>
        <div className="mt-3">
          <label className="mb-2 block text-[11px] font-bold text-cmuted">لیست‌کر (چک‌لیست)</label>
          <div className="flex gap-2">
            <input value={checkText} onChange={(e) => setCheckText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && checkText.trim()) {
                  setChecklist([...checklist, { id: String(Date.now()), text: checkText.trim(), done: false }]);
                  setCheckText("");
                }
              }}
              className="flex-1 rounded-xl border border-cborder bg-ccard2 px-3 py-2 text-[12px] focus:ring-2 focus:ring-cprimary/50"
              placeholder="مورد چک‌لیست را بنویسید و Enter بزنید" />
            <button onClick={() => {
              if (checkText.trim()) {
                setChecklist([...checklist, { id: String(Date.now()), text: checkText.trim(), done: false }]);
                setCheckText("");
              }
            }}
              className="rounded-xl border border-cborder bg-cprimary-soft px-3 py-2 text-[11px] font-bold text-cprimary hover:bg-cprimary">
              اضافه
            </button>
          </div>
          <div className="mt-2 space-y-1">
            {checklist.map((item) => (
              <div key={item.id} className="flex items-center gap-2">
                <input type="checkbox" checked={item.done}
                  onChange={() =>
                    setChecklist(checklist.map((c) => (c.id === item.id ? { ...c, done: !c.done } : c)))
                  }
                  className="rounded border-cborder text-cprimary focus:ring-cprimary" />
                <span className={"text-[11px] " + (item.done ? "line-through text-cmuted" : "text-csoft")}>{item.text}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ===== SUBMIT ===== */}
      <section className="glass-card px-4 py-3.5">
        <button onClick={handleSubmit}
          className="w-full rounded-xl border border-cprimary bg-cprimary px-4 py-3 text-white font-bold text-[13px] hover:opacity-95 transition-colors flex items-center justify-center gap-2">
          <SendIcon size={16} />
          {editing ? "به‌روزرسانی جلسه" : "ثبت جلسه و درج در تقویم"}
        </button>
      </section>

      {/* ===== SHEETS ===== */}
      <Sheet open={pickDate} onClose={() => setPickDate(false)} title="انتخاب تاریخ (تقویم شمسی)">
        <JalaliDatePicker open={pickDate} onClose={() => setPickDate(false)} value={dateKey} onChange={setDateKey} />
      </Sheet>

      <Sheet open={pickStart} onClose={() => setPickStart(false)} title="زمان شروع">
        <TimePickerSheet open={pickStart} onClose={() => setPickStart(false)} value={start} onChange={setStart} />
      </Sheet>

      <Sheet open={pickEnd} onClose={() => setPickEnd(false)} title="زمان پایان">
        <TimePickerSheet open={pickEnd} onClose={() => setPickEnd(false)} value={end} onChange={setEnd} />
      </Sheet>

      <Sheet open={pickLoc} onClose={() => setPickLoc(false)} title="محل برگزاری جلسه">
        <div className="space-y-2">
          {locations.map((loc) => (
            <button key={loc.name} onClick={() => { setLocation(loc.name); setPickLoc(false); }}
              className={"flex w-full items-center justify-between rounded-xl border px-4 py-3 transition-colors " +
                (location === loc.name ? "border-cprimary bg-cprimary-soft text-cprimary" : "border-cborder bg-ccard2 text-csoft hover:border-cprimary/40")}>
              <span>{loc.name}</span>
              {location === loc.name && <Check size={16} />}
            </button>
          ))}
        </div>
      </Sheet>

      <Sheet open={pickMission} onClose={() => setPickMission(false)} title="ماموریت مرتبط (سفر استانی / خارج از شهر)">
        <div className="slim-scroll max-h-[52dvh] space-y-2 overflow-y-auto pb-2">
          {missions.length === 0 ? (
            <p className="rounded-xl border border-dashed border-cborder px-4 py-4 text-center text-[11px] font-bold text-cmuted">هنوز ماموریتی ثبت نشده</p>
          ) : (
            missions.map((m) => (
              <button key={m.id} onClick={() => { setMissionId(m.id); setPickMission(false); }}
                className={"flex w-full items-center justify-between rounded-xl border px-4 py-3 text-right transition-colors " +
                  (m.id === missionId ? "border-cprimary bg-cprimary-soft text-cprimary" : "border-cborder bg-ccard2 text-csoft hover:border-cprimary/40")}>
                <span className="min-w-0">
                  <span className="block truncate text-[13px] font-bold">{m.title}</span>
                  <span className="num mt-0.5 block truncate text-[10px] text-cmuted">
                    {m.destination} — {fmtJDate(m.startDateKey, { withYear: false })} تا {fmtJDate(m.endDateKey, { withYear: false })}
                  </span>
                </span>
                {m.id === missionId && <CheckCircle2 size={16} />}
              </button>
            ))
          )}
        </div>
      </Sheet>

      <Sheet open={pickPeople} onClose={() => setPickPeople(false)} title="افزودن مدیران و اعضا">
        <div className="slim-scroll max-h-[52dvh] space-y-2 overflow-y-auto pb-2">
          {selectable.map((p) => {
            const sel = participants.includes(p.id);
            const hasConflict =
              conflictsFor(meetings, p.id, dateKey, start, end, buf, buf).length > 0 &&
              !(editing && conflictsFor(meetings, p.id, dateKey, start, end, buf, buf).every((m) => m.id === editing.id));
            const required = requiredParticipants.includes(p.id);
            return (
              <button key={p.id} onClick={() => setParticipants((ps) => (sel ? ps.filter((x) => x !== p.id) : [...ps, p.id]))}
                className={"flex w-full items-center justify-between rounded-xl border px-3.5 py-2.5 transition-colors " +
                  (sel ? "border-cprimary bg-cprimary-soft" : "border-cborder bg-ccard2 hover:border-cprimary/40")}>
                <span className="flex items-center gap-3">
                  <Avatar name={p.name} color={p.color} src={p.photo} size={36} />
                  <span className="text-right">
                    <span className="block text-[12.5px] font-bold">{p.name}</span>
                    <span className="block text-[10px] text-cmuted">{p.role}</span>
                  </span>
                </span>
                <span className="flex items-center gap-2">
                  {hasConflict && (
                    <span className="rounded-full bg-cwarn/15 px-2 py-1 text-[9px] font-bold text-cwarn">در این ساعت مشغول</span>
                  )}
                  {required && (
                    <span className="rounded-full bg-cprimary/15 px-2 py-1 text-[9px] font-bold text-cprimary">اجباری</span>
                  )}
                  <span className={"flex h-6 w-6 items-center justify-center rounded-full border-2 transition-colors " +
                    (sel ? "border-cprimary bg-cprimary text-white" : "border-cmuted/50 text-transparent")}>
                    <Check size={13} />
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      </Sheet>

      <Sheet open={pickClass} onClose={() => setPickClass(false)} title="انتخاب کلاس / رشته">
        <div className="space-y-2">
          {CLASS_NAMES.map((cls) => (
            <button key={cls} onClick={() => { setClassName(cls); setPickClass(false); }}
              className={"flex w-full items-center justify-between rounded-xl border px-4 py-3 transition-colors " +
                (className === cls ? "border-cprimary bg-cprimary-soft text-cprimary" : "border-cborder bg-ccard2 text-csoft hover:border-cprimary/40")}>
              <span>{cls}</span>
              {className === cls && <Check size={16} />}
            </button>
          ))}
        </div>
      </Sheet>

      <Sheet open={pickRecurring} onClose={() => setPickRecurring(false)} title="تاریخ پایان تکرار">
        <JalaliDatePicker open={pickRecurring} onClose={() => setPickRecurring(false)} value={recurEndDateKey} onChange={setRecurEndDateKey} />
      </Sheet>

    </div>
  );
}
