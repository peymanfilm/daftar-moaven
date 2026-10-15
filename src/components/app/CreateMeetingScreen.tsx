"use client";

// صفحه ۳: ثبت و تنظیم جلسه جدید (Quick Create) با بررسی هوشمند لحظه‌ای تداخل

import { useMemo, useState } from "react";
import {
  CalendarDays,
  ChevronDown,
  ChevronRight,
  Clock,
  FileText,
  UserPlus,
  X,
  MapPin,
  Timer,
  ListChecks,
  AlertTriangle,
  CheckCircle2,
  Send,
  Users,
  Check,
  Plane,
} from "lucide-react";
import { toast } from "sonner";
import { useApp, conflictsFor, findCommonFreeSlot, newId } from "@/lib/store";
import { PEOPLE, personById } from "@/lib/data";
import { LOCATIONS, type Meeting, type Person } from "@/lib/types";
import { dateToKey, fmtJDate, fmtJFull } from "@/lib/jalali";
import { fmtTime, fmtDuration, toFa } from "@/lib/format";
import { JalaliDatePicker, TimePickerSheet, Sheet } from "./Pickers";
import { Avatar } from "./Avatar";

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
  const addMeeting = useApp((s) => s.addMeeting);
  const updateMeeting = useApp((s) => s.updateMeeting);

  const editing = editId ? meetings.find((m) => m.id === editId) : undefined;

  const [title, setTitle] = useState(editing?.title ?? "جلسه بررسی برنامه‌های اجرایی");
  const [dateKey, setDateKey] = useState(editing?.dateKey ?? dateToKey(new Date()));
  const [start, setStart] = useState(editing?.start ?? 10 * 60);
  const [end, setEnd] = useState(editing?.end ?? 11 * 60 + 30);
  const [participants, setParticipants] = useState<string[]>(editing?.participants.map((p) => p.personId) ?? ["dg", "ali"]);
  const [location, setLocation] = useState(editing?.location ?? LOCATIONS[0]);
  const [missionId, setMissionId] = useState(editing?.missionId ?? initialMissionId ?? "");
  const [buffer, setBuffer] = useState((editing?.bufferBefore ?? 15) > 0);
  const [checklist, setChecklist] = useState(editing?.checklist ?? []);
  const [checkText, setCheckText] = useState("");

  const [pickDate, setPickDate] = useState(false);
  const [pickStart, setPickStart] = useState(false);
  const [pickEnd, setPickEnd] = useState(false);
  const [pickLoc, setPickLoc] = useState(false);
  const [pickPeople, setPickPeople] = useState(false);
  const [pickMission, setPickMission] = useState(false);

  const selectedMission = missions.find((m) => m.id === missionId);

  const duration = Math.max(15, end - start);

  // ---- بررسی هوشمند و لحظه‌ای تداخل (Inline Conflict Check) ----
  const buf = buffer ? 15 : 0;
  const conflicts = useMemo(() => {
    const ids = [...participants, "boss"];
    const out: { personId: string; meeting: Meeting }[] = [];
    for (const pid of ids) {
      for (const m of conflictsFor(meetings, pid, dateKey, start, end, buf, buf)) {
        if (editing && m.id === editing.id) continue;
        out.push({ personId: pid, meeting: m });
      }
    }
    // حذف تکراری‌ها (یک جلسه که همزمان با چند نفر تداخل دارد)
    const seen = new Set<string>();
    return out.filter((c) => {
      if (seen.has(c.meeting.id)) return false;
      seen.add(c.meeting.id);
      return true;
    });
  }, [meetings, participants, dateKey, start, end, buf, editing]);

  const suggested = useMemo(
    () =>
      conflicts.length > 0
        ? findCommonFreeSlot(
            meetings.filter((m) => !editing || m.id !== editing.id),
            [...participants, "boss"],
            dateKey,
            duration,
            settings.workStart,
            settings.workEnd,
          )
        : null,
    [conflicts, meetings, participants, dateKey, duration, settings, editing],
  );

  const selectable: Person[] = PEOPLE.filter((p) => p.id !== "boss");

  const submit = () => {
    if (!title.trim()) {
      toast.error("عنوان جلسه را وارد کنید");
      return;
    }
    if (end - start < 15) {
      toast.error("بازه زمانی نامعتبر است", { description: "مدت جلسه حداقل ۱۵ دقیقه باشد." });
      return;
    }
    const payload: Meeting = {
      id: editing?.id ?? newId("m"),
      title: title.trim(),
      dateKey,
      start,
      end,
      type: conflicts.length > 0 ? "urgent" : "internal",
      owners: editing?.owners ?? ["boss", "me"],
      location,
      bufferBefore: buf,
      bufferAfter: buf,
      participants: [
        { personId: "boss", status: "accepted" as const },
        ...participants.map((pid) => ({ personId: pid, status: "pending" as const })),
      ],
      checklist,
      note: editing?.note ?? "",
      missionId: missionId || undefined,
      createdAt: Date.now(),
    };
    if (editing) {
      updateMeeting(editing.id, payload);
      toast.success("جلسه ویرایش و اطلاع‌رسانی شد");
    } else {
      addMeeting(payload);
      toast.success(
        missionId ? "جلسه ثبت و به ماموریت پیوند خورد" : "جلسه ثبت شد",
        { description: missionId ? "در برنامه سفر قرار گرفت و دعوت‌نامه‌ها ارسال شد." : "دعوت‌نامه‌ها برای شرکت‌کنندگان ارسال شد." },
      );
    }
    onDone();
  };

  return (
    <div className="slide-in flex h-full flex-col bg-cbg">
      {/* هدر */}
      <header className="relative flex items-center justify-between border-b border-cborder px-4 py-3.5">
        <h1 className="text-[15px] font-extrabold">ثبت و تنظیم جلسه جدید</h1>
        <button
          onClick={onDone}
          className="flex h-9 w-9 items-center justify-center rounded-xl border border-cborder bg-ccard2 text-csoft transition-colors hover:text-cprimary"
          aria-label="بازگشت"
        >
          {/* RTL: بازگشت به سمت راست */}
          <ChevronRight size={18} />
        </button>
      </header>

      <div className="slim-scroll flex-1 space-y-3 overflow-y-auto px-4 pb-40 pt-3">
        {/* عنوان جلسه */}
        <section className="glass-card px-4 py-3.5">
          <label className="mb-2 flex items-center gap-2 text-[12.5px] font-bold">
            <FileText size={15} className="text-cprimary" />
            عنوان جلسه
          </label>
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="w-full rounded-xl border border-cborder bg-ccard2 px-3.5 py-3 text-[13.5px] font-semibold outline-none transition-colors placeholder:text-cmuted focus:border-cprimary/60"
            placeholder="مثال: جلسه بررسی برنامه‌های اجرایی"
          />
        </section>

        {/* تاریخ جلسه */}
        <section className="glass-card px-4 py-3.5">
          <label className="mb-2 flex items-center gap-2 text-[12.5px] font-bold">
            <CalendarDays size={15} className="text-cprimary" />
            تاریخ جلسه
          </label>
          <button
            onClick={() => setPickDate(true)}
            className="flex w-full items-center justify-between rounded-xl border border-cborder bg-ccard2 px-3.5 py-3 transition-colors hover:border-cprimary/50"
          >
            <span className="flex items-center gap-2 text-[13.5px] font-semibold">
              <CalendarDays size={15} className="text-cprimary" />
              {fmtJFull(dateKey)}
            </span>
            <ChevronDown size={16} className="text-cmuted" />
          </button>
        </section>

        {/* زمان جلسه */}
        <section className="glass-card px-4 py-3.5">
          <label className="mb-2 flex items-center gap-2 text-[12.5px] font-bold">
            <Clock size={15} className="text-cprimary" />
            زمان جلسه
          </label>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setPickStart(true)}
              className="num flex flex-1 items-center justify-between rounded-xl border border-cborder bg-ccard2 px-3 py-3 transition-colors hover:border-cprimary/50"
            >
              <span className="text-[10px] text-cmuted">از</span>
              <span className="flex items-center gap-1.5 text-[14px] font-extrabold">
                <Clock size={14} className="text-cprimary" />
                {fmtTime(start)}
              </span>
              <ChevronDown size={14} className="text-cmuted" />
            </button>
            <span className="text-[11px] font-bold text-cmuted">تا</span>
            <button
              onClick={() => setPickEnd(true)}
              className="num flex flex-1 items-center justify-between rounded-xl border border-cborder bg-ccard2 px-3 py-3 transition-colors hover:border-cprimary/50"
            >
              <span className="flex items-center gap-1.5 text-[14px] font-extrabold">
                <Clock size={14} className="text-cprimary" />
                {fmtTime(end)}
              </span>
              <ChevronDown size={14} className="text-cmuted" />
            </button>
          </div>
          <p className="num mt-2 text-[10.5px] text-cmuted">مدت جلسه: {fmtDuration(end - start)}</p>
        </section>

        {/* اعضای جلسه */}
        <section className="glass-card px-4 py-3.5">
          <label className="mb-2.5 flex items-center gap-2 text-[12.5px] font-bold">
            <Users size={15} className="text-cprimary" />
            مدیران و اعضای جلسه
          </label>
          <div className="flex flex-wrap items-center gap-2">
            {/* رئیس همیشه حاضر */}
            <span className="flex items-center gap-2 rounded-full border border-cprimary/40 bg-cprimary-soft py-1 pl-1.5 pr-3">
              <Avatar name="مهندس رحیمی" color="var(--primary)" src="/avatars/boss.jpg" size={26} />
              <span className="text-[11.5px] font-bold">رئیس (معاون)</span>
              <span className="rounded-full bg-cprimary/20 px-1.5 py-0.5 text-[9px] font-bold text-cprimary">ثابت</span>
            </span>
            {participants.map((pid) => {
              const p = personById(pid);
              return (
                <span
                  key={pid}
                  className="flex items-center gap-2 rounded-full border border-cborder bg-ccard2 py-1 pl-1.5 pr-3"
                >
                  <Avatar name={p.name} color={p.color} src={p.photo} size={26} />
                  <span className="text-[11.5px] font-bold">{p.name}</span>
                  <button
                    onClick={() => setParticipants((ps) => ps.filter((x) => x !== pid))}
                    className="flex h-5 w-5 items-center justify-center rounded-full text-cmuted transition-colors hover:text-cdanger"
                    aria-label={`حذف ${p.name}`}
                  >
                    <X size={12} />
                  </button>
                </span>
              );
            })}
            <button
              onClick={() => setPickPeople(true)}
              className="flex items-center gap-1.5 rounded-full border border-dashed border-cprimary/60 px-3.5 py-2 text-[11.5px] font-bold text-cprimary transition-colors hover:bg-cprimary-soft"
            >
              <UserPlus size={14} />
              افزودن مدیر
            </button>
          </div>

          {/* نتیجه بررسی تداخل */}
          <div className="mt-3">
            {conflicts.length === 0 ? (
              <div className="flex items-start gap-2.5 rounded-xl border border-csuccess/35 bg-csuccess/10 px-3.5 py-3">
                <CheckCircle2 size={17} className="mt-0.5 shrink-0 text-csuccess" />
                <div className="text-[11.5px] font-semibold leading-5 text-csuccess">
                  ساعت انتخابی برای همه اعضای جلسه آزاد است.
                  <span className="block text-[10px] font-medium text-cmuted">
                    رئیس، {participants.map((p) => personById(p).name).join("، ") || "—"} و شما بدون تداخل در دسترس هستند.
                  </span>
                </div>
              </div>
            ) : (
              <div className="rounded-xl border border-cwarn/40 bg-cwarn/10 px-3.5 py-3">
                {conflicts.slice(0, 2).map((c, i) => (
                  <div key={i} className="flex items-start gap-2.5">
                    <AlertTriangle size={17} className="mt-0.5 shrink-0 text-cwarn" />
                    <p className="text-[11.5px] font-semibold leading-5" style={{ color: "var(--warn)" }}>
                      هشدار تداخل: {personById(c.personId).name} در این ساعت جلسه دارد
                      <span className="num block text-[10px] font-medium text-cmuted">
                        «{c.meeting.title}» از {fmtTime(c.meeting.start)} تا {fmtTime(c.meeting.end)}
                      </span>
                    </p>
                  </div>
                ))}
                {conflicts.length > 2 && (
                  <p className="num mt-1 pr-7 text-[10px] text-cmuted">
                    و {toFa(conflicts.length - 2)} تداخل دیگر...
                  </p>
                )}
                {suggested && (
                  <button
                    onClick={() => {
                      setStart(suggested.start);
                      setEnd(suggested.end);
                      toast.success("ساعت خالی مشترک اعمال شد");
                    }}
                    className="num mt-2.5 flex w-full items-center justify-between rounded-lg border border-cprimary/40 bg-cprimary-soft px-3 py-2.5 text-[11.5px] font-bold text-cprimary transition-colors hover:bg-cprimary/20"
                  >
                    <span className="flex items-center gap-1.5">
                      <Check size={13} />
                      پیشنهاد ساعت خالی مشترک: {fmtTime(suggested.start)} تا {fmtTime(suggested.end)}
                    </span>
                    <span className="text-[10px]">انتخاب</span>
                  </button>
                )}
              </div>
            )}
          </div>
        </section>

        {/* محل برگزاری */}
        <section className="glass-card px-4 py-3.5">
          <label className="mb-2 flex items-center gap-2 text-[12.5px] font-bold">
            <MapPin size={15} className="text-cprimary" />
            محل برگزاری
          </label>
          <button
            onClick={() => setPickLoc(true)}
            className="flex w-full items-center justify-between rounded-xl border border-cborder bg-ccard2 px-3.5 py-3 transition-colors hover:border-cprimary/50"
          >
            <span className="flex items-center gap-2 text-[13.5px] font-semibold">
              <MapPin size={15} className="text-cprimary" />
              {location}
            </span>
            <ChevronDown size={16} className="text-cmuted" />
          </button>
        </section>

        {/* ماموریت مرتبط (سفر استانی / خارج از شهر) */}
        <section className="glass-card px-4 py-3.5">
          <label className="mb-2 flex items-center gap-2 text-[12.5px] font-bold">
            <Plane size={15} style={{ color: "var(--violet)" }} />
            ماموریت مرتبط
          </label>
          <button
            onClick={() => setPickMission(true)}
            className="flex w-full items-center justify-between rounded-xl border border-cborder bg-ccard2 px-3.5 py-3 transition-colors hover:border-cprimary/50"
          >
            <span className="flex min-w-0 items-center gap-2 text-[13px] font-semibold">
              <Plane size={15} className="shrink-0" style={{ color: selectedMission ? "var(--violet)" : "var(--muted)" }} />
              <span className="truncate">
                {selectedMission ? `${selectedMission.title} — ${selectedMission.destination}` : "بدون ماموریت"}
              </span>
            </span>
            <ChevronDown size={16} className="shrink-0 text-cmuted" />
          </button>
          <p className="mt-2 text-[10px] font-bold leading-4 text-cmuted">
            اگر این جلسه بخشی از یک سفر کاری است، به ماموریت پیوند بزنید تا در برنامه همان سفر دیده شود.
          </p>
        </section>

        {/* مهلت تنفس */}
        <section className="glass-card flex items-center justify-between px-4 py-3.5">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-cprimary-soft text-cprimary">
              <Timer size={18} />
            </span>
            <div>
              <div className="text-[12.5px] font-bold">زمان تنفس و استراحت (۱۵ دقیقه)</div>
              <div className="text-[10px] text-cmuted">فاصله حفاظتی قبل و بعد از جلسه رزرو می‌شود</div>
            </div>
          </div>
          <Switch checked={buffer} onChange={setBuffer} />
        </section>

        {/* چک‌لیست */}
        <section className="glass-card px-4 py-3.5">
          <label className="mb-2 flex items-center gap-2 text-[12.5px] font-bold">
            <ListChecks size={15} className="text-cprimary" />
            چک‌لیست و پیش‌نیازهای جلسه
          </label>
          {checklist.length > 0 && (
            <div className="mb-2 flex flex-wrap gap-2">
              {checklist.map((c) => (
                <span key={c.id} className="flex items-center gap-1.5 rounded-full border border-cborder bg-ccard2 py-1 pl-1.5 pr-3 text-[11px] font-semibold">
                  <button
                    onClick={() => setChecklist((cs) => cs.map((x) => (x.id === c.id ? { ...x, done: !x.done } : x)))}
                    className={c.done ? "text-csuccess" : "text-cmuted"}
                    aria-label="تغییر وضعیت"
                  >
                    <CheckCircle2 size={13} />
                  </button>
                  <span className={c.done ? "line-through opacity-60" : ""}>{c.text}</span>
                  <button
                    onClick={() => setChecklist((cs) => cs.filter((x) => x.id !== c.id))}
                    className="text-cmuted hover:text-cdanger"
                    aria-label="حذف"
                  >
                    <X size={12} />
                  </button>
                </span>
              ))}
            </div>
          )}
          <div className="flex items-center gap-2">
            <input
              value={checkText}
              onChange={(e) => setCheckText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && checkText.trim()) {
                  setChecklist((cs) => [...cs, { id: newId("c"), text: checkText.trim(), done: false }]);
                  setCheckText("");
                }
              }}
              className="flex-1 rounded-xl border border-cborder bg-ccard2 px-3.5 py-2.5 text-[12.5px] outline-none transition-colors placeholder:text-cmuted focus:border-cprimary/60"
              placeholder="کاتالوگ، پرونده ارباب‌رجوع، فایل پیوست..."
            />
            <button
              onClick={() => {
                if (!checkText.trim()) return;
                setChecklist((cs) => [...cs, { id: newId("c"), text: checkText.trim(), done: false }]);
                setCheckText("");
              }}
              className="flex h-10 w-10 items-center justify-center rounded-xl bg-cprimary text-white transition-transform active:scale-90"
              aria-label="افزودن به چک‌لیست"
            >
              <Check size={17} />
            </button>
          </div>
        </section>
      </div>

      {/* دکمه ثبت ثابت */}
      <div className="absolute inset-x-0 bottom-0 border-t border-cborder bg-cbg/95 px-4 pb-5 pt-3 backdrop-blur-xl" style={{ paddingBottom: "calc(env(safe-area-inset-bottom) + 16px)" }}>
        <button
          onClick={submit}
          className="flex w-full items-center justify-center gap-2.5 rounded-2xl bg-cprimary py-3.5 text-[15px] font-extrabold text-white transition-transform active:scale-[0.98]"
        >
          <Send size={17} className="-scale-x-100" />
          {editing ? "ذخیره تغییرات و اطلاع‌رسانی" : "ثبت و ارسال دعوت‌نامه‌ها"}
        </button>
      </div>

      {/* برگه‌های انتخاب */}
      <JalaliDatePicker open={pickDate} onClose={() => setPickDate(false)} value={dateKey} onChange={setDateKey} />
      <TimePickerSheet open={pickStart} onClose={() => setPickStart(false)} value={start} onChange={setStart} />
      <TimePickerSheet open={pickEnd} onClose={() => setPickEnd(false)} value={end} onChange={setEnd} />

      <Sheet open={pickLoc} onClose={() => setPickLoc(false)} title="محل برگزاری جلسه">
        <div className="space-y-2">
          {LOCATIONS.map((l) => (
            <button
              key={l}
              onClick={() => {
                setLocation(l);
                setPickLoc(false);
              }}
              className={
                "flex w-full items-center justify-between rounded-xl border px-4 py-3 text-[13px] font-semibold transition-colors " +
                (l === location
                  ? "border-cprimary bg-cprimary-soft text-cprimary"
                  : "border-cborder bg-ccard2 text-csoft hover:border-cprimary/40")
              }
            >
              <span className="flex items-center gap-2">
                <MapPin size={15} />
                {l}
              </span>
              {l === location && <CheckCircle2 size={16} />}
            </button>
          ))}
        </div>
      </Sheet>

      <Sheet open={pickMission} onClose={() => setPickMission(false)} title="ماموریت مرتبط جلسه">
        <div className="space-y-2">
          <button
            onClick={() => {
              setMissionId("");
              setPickMission(false);
            }}
            className={
              "flex w-full items-center justify-between rounded-xl border px-4 py-3 text-[13px] font-semibold transition-colors " +
              (missionId === ""
                ? "border-cprimary bg-cprimary-soft text-cprimary"
                : "border-cborder bg-ccard2 text-csoft hover:border-cprimary/40")
            }
          >
            <span className="flex items-center gap-2">
              <X size={15} />
              بدون ماموریت
            </span>
            {missionId === "" && <CheckCircle2 size={16} />}
          </button>
          {missions.length === 0 && (
            <p className="rounded-xl border border-dashed border-cborder px-4 py-4 text-center text-[11px] font-bold text-cmuted">
              هنوز ماموریتی ثبت نشده — از کاشی «ماموریت‌ها» می‌توانید سفر جدید ثبت کنید.
            </p>
          )}
          {missions.map((m) => (
            <button
              key={m.id}
              onClick={() => {
                setMissionId(m.id);
                setPickMission(false);
              }}
              className={
                "flex w-full items-center justify-between rounded-xl border px-4 py-3 text-right transition-colors " +
                (m.id === missionId
                  ? "border-cprimary bg-cprimary-soft text-cprimary"
                  : "border-cborder bg-ccard2 text-csoft hover:border-cprimary/40")
              }
            >
              <span className="min-w-0">
                <span className="block truncate text-[13px] font-bold">{m.title}</span>
                <span className="num mt-0.5 block truncate text-[10px] text-cmuted">
                  {m.destination} — {fmtJDate(m.startDateKey, { withYear: false })} تا {fmtJDate(m.endDateKey, { withYear: false })}
                </span>
              </span>
              {m.id === missionId && <CheckCircle2 size={16} />}
            </button>
          ))}
        </div>
      </Sheet>

      <Sheet open={pickPeople} onClose={() => setPickPeople(false)} title="افزودن مدیران و اعضا">
        <div className="slim-scroll max-h-[52dvh] space-y-2 overflow-y-auto pb-2">
          {selectable.map((p) => {
            const sel = participants.includes(p.id);
            const hasConflict =
              conflictsFor(meetings, p.id, dateKey, start, end, buf, buf).length > 0 &&
              !(editing && conflictsFor(meetings, p.id, dateKey, start, end, buf, buf).every((m) => m.id === editing.id));
            return (
              <button
                key={p.id}
                onClick={() =>
                  setParticipants((ps) => (sel ? ps.filter((x) => x !== p.id) : [...ps, p.id]))
                }
                className={
                  "flex w-full items-center justify-between rounded-xl border px-3.5 py-2.5 transition-colors " +
                  (sel ? "border-cprimary bg-cprimary-soft" : "border-cborder bg-ccard2 hover:border-cprimary/40")
                }
              >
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
                  <span
                    className={
                      "flex h-6 w-6 items-center justify-center rounded-full border-2 transition-colors " +
                      (sel ? "border-cprimary bg-cprimary text-white" : "border-cmuted/50 text-transparent")
                    }
                  >
                    <Check size={13} />
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      </Sheet>
    </div>
  );
}

export function Switch({ checked, onChange }: { checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <button
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className={
        "relative shrink-0 rounded-full transition-colors " +
        (checked ? "bg-cprimary" : "bg-cmuted/40")
      }
      style={{ height: 26, width: 44 }}
    >
      {/* RTL: حالت خاموش = گوی سمت راست (ابتدای خواندن)، روشن = حرکت به چپ */}
      <span
        className="absolute top-1/2 h-5 w-5 -translate-y-1/2 rounded-full bg-white transition-all"
        style={{ right: checked ? 21 : 3 }}
      />
    </button>
  );
}
