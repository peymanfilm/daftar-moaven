"use client";

// فرم «ثبت و ارجاع دستور جدید» — اورلی تمام‌صفحه (صفحه ۱۰ طرح، فاز ۱)
// نوع دستور → موضوع → شماره/تاریخ ثبت → مجری اصلی → رونوشت → اهمیت → مهلت → شرح اقدام → ابلاغ

import { useState } from "react";
import {
  CalendarClock,
  CalendarDays,
  Check,
  ChevronDown,
  ChevronRight,
  Clock,
  FileText,
  Gavel,
  ListChecks,
  Mic,
  Send,
  StickyNote,
  UserPlus,
  UserCheck,
} from "lucide-react";
import { toast } from "sonner";
import { useApp } from "@/lib/store";
import { PEOPLE } from "@/lib/data";
import { DOC_TYPE_LABEL, IMPORTANCE_LABEL, type DocType, type Importance } from "@/lib/types";
import { IMPORTANCE_STYLE } from "@/lib/constants";
import { addDaysKey, dateToKey, fmtJDate } from "@/lib/jalali";
import { fmtTime, toFa } from "@/lib/format";
import { JalaliDatePicker, Sheet, TimePickerSheet } from "@/components/app/Pickers";
import { Avatar } from "@/components/app/Avatar";

const DOC_TYPES: { key: DocType; icon: React.ElementType }[] = [
  { key: "note", icon: StickyNote },
  { key: "verbal", icon: Mic },
  { key: "council", icon: Gavel },
];

export function NewAssignmentOverlay({ onDone }: { onDone: () => void }) {
  const addAssignment = useApp((s) => s.addAssignment);
  const directors = PEOPLE.filter((p) => p.kind === "director");

  const todayKey = dateToKey(new Date());
  const [docType, setDocType] = useState<DocType>("note");
  const [title, setTitle] = useState("");
  const [letterNo, setLetterNo] = useState("");
  const [regDateKey, setRegDateKey] = useState(todayKey);
  const [mainDgId, setMainDgId] = useState("");
  const [ccDgIds, setCcDgIds] = useState<string[]>([]);
  const [importance, setImportance] = useState<Importance>("normal");
  const [deadlineDateKey, setDeadlineDateKey] = useState(addDaysKey(todayKey, 7));
  const [deadlineMin, setDeadlineMin] = useState(12 * 60);
  const [expectedAction, setExpectedAction] = useState("");

  const [pickRegDate, setPickRegDate] = useState(false);
  const [pickDeadlineDate, setPickDeadlineDate] = useState(false);
  const [pickDeadlineTime, setPickDeadlineTime] = useState(false);
  const [pickMainDg, setPickMainDg] = useState(false);

  const mainDg = directors.find((p) => p.id === mainDgId);
  const ccCandidates = directors.filter((p) => p.id !== mainDgId);

  const toggleCc = (id: string) =>
    setCcDgIds((ids) => (ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]));

  const submit = () => {
    if (!title.trim()) {
      toast.error("موضوع تکلیف را وارد کنید");
      return;
    }
    if (!mainDgId) {
      toast.error("مدیرکل مجری اصلی (پاسخگو) را انتخاب کنید");
      return;
    }
    if (!expectedAction.trim()) {
      toast.error("شرح اقدام مورد انتظار را وارد کنید");
      return;
    }
    addAssignment({
      docType,
      letterNo: letterNo.trim() || "—",
      regDateKey,
      title: title.trim(),
      mainDgId,
      ccDgIds,
      importance,
      deadlineDateKey,
      deadlineMin,
      expectedAction: expectedAction.trim(),
    });
    toast.success("دستور به کارتابل مدیرکل ابلاغ شد", { description: title.trim() });
    onDone();
  };

  return (
    <div className="slide-in flex h-full flex-col bg-cbg">
      {/* هدر — بازگشت + عنوان */}
      <header className="flex items-center gap-2.5 border-b border-cborder px-4 py-3">
        <button
          onClick={onDone}
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-cborder bg-ccard2 text-csoft transition-colors hover:text-cprimary"
          aria-label="بازگشت"
        >
          <ChevronRight size={18} />
        </button>
        <div className="min-w-0">
          <h1 className="truncate text-[15px] font-extrabold">ثبت و ارجاع دستور جدید</h1>
          <p className="truncate text-[10px] text-cmuted">فرم ثبت و صدور دستور / پی‌نوشت نامه</p>
        </div>
      </header>

      <div className="slim-scroll min-h-0 flex-1 space-y-3 overflow-y-auto px-4 pb-44 pt-3">
        {/* نوع دستور */}
        <section className="glass-card px-4 py-3.5">
          <div className="flex flex-wrap gap-2">
            {DOC_TYPES.map((t) => {
              const sel = docType === t.key;
              const Icon = t.icon;
              return (
                <button
                  key={t.key}
                  onClick={() => setDocType(t.key)}
                  className={
                    "flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-[11.5px] font-bold transition-all active:scale-95 " +
                    (sel
                      ? "border-cprimary bg-cprimary-soft text-cprimary"
                      : "border-cborder bg-ccard2 text-csoft")
                  }
                >
                  <Icon size={14} />
                  {DOC_TYPE_LABEL[t.key]}
                </button>
              );
            })}
          </div>
        </section>

        {/* موضوع تکلیف */}
        <section className="glass-card px-4 py-3.5">
          <label className="mb-2 flex items-center gap-2 text-[12.5px] font-bold">
            <FileText size={15} className="text-cprimary" />
            موضوع تکلیف
            <span className="text-[9.5px] font-bold text-cdanger">ضروری</span>
          </label>
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="w-full rounded-xl border border-cborder bg-ccard2 px-3.5 py-3 text-[13.5px] font-semibold outline-none transition-colors placeholder:text-cmuted focus:border-cprimary/60"
            placeholder="مثال: بررسی فرآیند ارتقای رتبه کارکنان"
          />
        </section>

        {/* شماره نامه / اندیکاتور + تاریخ ثبت */}
        <section className="glass-card px-4 py-3.5">
          <label className="mb-2 flex items-center gap-2 text-[12.5px] font-bold">
            <StickyNote size={15} className="text-cprimary" />
            مشخصات نامه
          </label>
          <div className="flex items-center overflow-hidden rounded-xl border border-cborder bg-ccard2">
            <input
              value={letterNo}
              onChange={(e) => setLetterNo(e.target.value)}
              className="num min-w-0 flex-1 bg-transparent px-3.5 py-3 text-[13px] font-semibold outline-none placeholder:text-cmuted"
              placeholder="شماره نامه / اندیکاتور"
            />
            <span className="h-7 w-px bg-cborder" aria-hidden />
            <button
              onClick={() => setPickRegDate(true)}
              className="flex shrink-0 items-center gap-1.5 px-3 py-3 text-[11.5px] font-bold text-csoft transition-colors hover:text-cprimary"
              aria-label="انتخاب تاریخ ثبت"
            >
              <CalendarDays size={14} className="text-cprimary" />
              <span className="num">{fmtJDate(regDateKey)}</span>
            </button>
          </div>
          <p className="mt-1.5 text-[9.5px] text-cmuted">تاریخ ثبت: روز دریافت دستور یا وصول نامه</p>
        </section>

        {/* مدیرکل مجری اصلی */}
        <section className="glass-card px-4 py-3.5">
          <label className="mb-2 flex items-center gap-2 text-[12.5px] font-bold">
            <UserCheck size={15} className="text-cprimary" />
            مدیرکل مجری اصلی (پاسخگو)
            <span className="text-[9.5px] font-bold text-cdanger">ضروری</span>
          </label>
          <button
            onClick={() => setPickMainDg(true)}
            className={
              "flex w-full items-center justify-between rounded-xl border px-3.5 py-2.5 transition-colors " +
              (mainDg
                ? "border-cprimary/50 bg-cprimary-soft"
                : "border-cborder bg-ccard2 hover:border-cprimary/50")
            }
          >
            {mainDg ? (
              <span className="flex items-center gap-2.5">
                <Avatar name={mainDg.name} color={mainDg.color} src={mainDg.photo} size={32} />
                <span className="text-right">
                  <span className="block text-[12.5px] font-bold">{mainDg.name}</span>
                  <span className="block text-[10px] text-cmuted">{mainDg.role}</span>
                </span>
              </span>
            ) : (
              <span className="text-[12.5px] text-cmuted">انتخاب مدیرکل مجری...</span>
            )}
            <ChevronDown size={16} className="text-cmuted" />
          </button>
        </section>

        {/* ادارات کل همکار / رونوشت */}
        <section className="glass-card px-4 py-3.5">
          <label className="mb-2.5 flex items-center gap-2 text-[12.5px] font-bold">
            <UserPlus size={15} className="text-cprimary" />
            ادارات کل همکار / رونوشت
            {ccDgIds.length > 0 && (
              <span className="num rounded-full bg-cprimary-soft px-1.5 py-0.5 text-[9.5px] font-bold text-cprimary">
                {toFa(ccDgIds.length)} همکار
              </span>
            )}
          </label>
          <div className="flex flex-wrap gap-2">
            {ccCandidates.map((p) => {
              const sel = ccDgIds.includes(p.id);
              return (
                <button
                  key={p.id}
                  onClick={() => toggleCc(p.id)}
                  className={
                    "flex items-center gap-1.5 rounded-full border py-1 pl-3 pr-1.5 text-[11px] font-bold transition-all active:scale-95 " +
                    (sel ? "border-cprimary bg-cprimary-soft text-cprimary" : "border-cborder bg-ccard2 text-csoft")
                  }
                >
                  <Avatar name={p.name} color={p.color} src={p.photo} size={22} />
                  {p.name}
                </button>
              );
            })}
          </div>
        </section>

        {/* درجه اهمیت */}
        <section className="glass-card px-4 py-3.5">
          <label className="mb-2.5 text-[12.5px] font-bold">درجه اهمیت:</label>
          <div className="flex flex-wrap gap-2">
            {(Object.keys(IMPORTANCE_STYLE) as Importance[]).map((k) => {
              const st = IMPORTANCE_STYLE[k];
              const sel = importance === k;
              return (
                <button
                  key={k}
                  onClick={() => setImportance(k)}
                  className={
                    "rounded-full px-3.5 py-2 text-[11.5px] font-bold transition-all active:scale-95 " +
                    (sel ? "text-white" : "")
                  }
                  style={sel ? { background: st.color } : { background: st.soft, color: st.color }}
                >
                  {st.label}
                </button>
              );
            })}
          </div>
        </section>

        {/* مهلت اقدام */}
        <section className="glass-card px-4 py-3.5">
          <label className="mb-2.5 flex items-center gap-2 text-[12.5px] font-bold">
            <CalendarClock size={15} className="text-cprimary" />
            مهلت اقدام:
          </label>
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => setPickDeadlineDate(true)}
              className="num flex items-center gap-1.5 rounded-full border border-cborder bg-ccard2 px-3.5 py-2.5 text-[12px] font-bold text-csoft transition-colors hover:border-cprimary/50 hover:text-cprimary"
            >
              <CalendarClock size={14} className="text-cprimary" />
              {fmtJDate(deadlineDateKey)}
            </button>
            <button
              onClick={() => setPickDeadlineTime(true)}
              className="num flex items-center gap-1.5 rounded-full border border-cborder bg-ccard2 px-3.5 py-2.5 text-[12px] font-bold text-csoft transition-colors hover:border-cprimary/50 hover:text-cprimary"
            >
              <Clock size={14} className="text-cprimary" />
              ساعت {fmtTime(deadlineMin)}
            </button>
          </div>
        </section>

        {/* شرح اقدام مورد انتظار */}
        <section className="glass-card px-4 py-3.5">
          <label className="mb-2 flex items-center gap-2 text-[12.5px] font-bold">
            <ListChecks size={15} className="text-cprimary" />
            شرح اقدام مورد انتظار معاونت
            <span className="text-[9.5px] font-bold text-cdanger">ضروری</span>
          </label>
          <textarea
            value={expectedAction}
            onChange={(e) => setExpectedAction(e.target.value)}
            className="min-h-28 w-full resize-none rounded-2xl border border-cborder bg-ccard2 px-3.5 py-3 text-[13px] leading-6 outline-none transition-colors placeholder:text-cmuted focus:border-cprimary/60"
            placeholder="اقدام مشخص، خروجی مورد انتظار و محدوده پاسخگویی اداره کل مجری را شرح دهید..."
          />
        </section>
      </div>

      {/* دکمه ابلاغ ثابت */}
      <div
        className="absolute inset-x-0 bottom-0 border-t border-cborder bg-cbg/95 px-4 pt-3 backdrop-blur-xl"
        style={{ paddingBottom: "calc(env(safe-area-inset-bottom) + 14px)" }}
      >
        <button
          onClick={submit}
          className="flex w-full items-center justify-center gap-2.5 rounded-2xl bg-cprimary py-3.5 text-[14px] font-extrabold text-white transition-transform active:scale-[0.98]"
        >
          <Send size={17} className="-scale-x-100" />
          ثبت و ابلاغ دستور به کارتابل مدیران
        </button>
      </div>

      {/* برگه‌های انتخاب */}
      <JalaliDatePicker
        open={pickRegDate}
        onClose={() => setPickRegDate(false)}
        value={regDateKey}
        onChange={setRegDateKey}
      />
      <JalaliDatePicker
        open={pickDeadlineDate}
        onClose={() => setPickDeadlineDate(false)}
        value={deadlineDateKey}
        onChange={setDeadlineDateKey}
      />
      <TimePickerSheet
        open={pickDeadlineTime}
        onClose={() => setPickDeadlineTime(false)}
        value={deadlineMin}
        onChange={setDeadlineMin}
      />

      {/* انتخاب مدیرکل مجری اصلی */}
      <Sheet open={pickMainDg} onClose={() => setPickMainDg(false)} title="مدیرکل مجری اصلی (پاسخگو)">
        <div className="slim-scroll max-h-[52dvh] space-y-2 overflow-y-auto pb-2">
          {directors.map((p) => {
            const sel = p.id === mainDgId;
            return (
              <button
                key={p.id}
                onClick={() => {
                  setMainDgId(p.id);
                  setCcDgIds((ids) => ids.filter((x) => x !== p.id));
                  setPickMainDg(false);
                }}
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
                <span
                  className={
                    "flex h-6 w-6 items-center justify-center rounded-full border-2 transition-colors " +
                    (sel ? "border-cprimary bg-cprimary text-white" : "border-cmuted/50 text-transparent")
                  }
                >
                  <Check size={13} />
                </span>
              </button>
            );
          })}
        </div>
      </Sheet>
    </div>
  );
}
