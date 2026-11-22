"use client";

// ویرایشگرهای سازمانی تنظیمات — از SettingsScreen جدا شده (طرح تقسیم، ردیف ۱۲)
import { useState } from "react";
import { Clock, Plus, X } from "lucide-react";
import { toast } from "sonner";
import { useApp } from "@/lib/store";
import { fmtTime } from "@/lib/format";
import { J_WEEKDAYS } from "@/lib/jalali";
import { TimePickerSheet } from "../Pickers";
export function WorkHoursEditor({
  initial,
  onClose,
}: {
  initial: number[];
  onClose: () => void;
}) {
  const settings = useApp((s) => s.settings);
  const updateSettings = useApp((s) => s.updateSettings);
  const [days, setDays] = useState<number[]>(initial);
  const [start, setStart] = useState(settings.workStart);
  const [end, setEnd] = useState(settings.workEnd);
  const [pickStart, setPickStart] = useState(false);
  const [pickEnd, setPickEnd] = useState(false);

  return (
    <div className="space-y-4">
      <div>
        <p className="mb-2 text-[14px] font-bold text-csoft">روزهای کاری</p>
        <div className="flex flex-wrap gap-2">
          {J_WEEKDAYS.map((d, i) => {
            const sel = days.includes(i);
            return (
              <button
                key={d}
                onClick={() => setDays((ds) => (sel ? ds.filter((x) => x !== i) : [...ds, i]))}
                className={
                  "rounded-xl border px-3.5 py-2 text-[13.5px] font-bold transition-all active:scale-95 " +
                  (sel ? "border-cprimary bg-cprimary text-white" : "border-cborder bg-ccard2 text-cmuted")
                }
              >
                {d}
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex gap-2">
        <button
          onClick={() => setPickStart(true)}
          className="num flex flex-1 items-center justify-between rounded-xl border border-cborder bg-ccard2 px-3.5 py-3 transition-colors hover:border-cprimary/50"
        >
          <span className="text-[13px] text-cmuted">شروع کار</span>
          <span className="flex items-center gap-1.5 text-[15.5px] font-extrabold">
            <Clock size={13} className="text-cprimary" />
            {fmtTime(start)}
          </span>
        </button>
        <button
          onClick={() => setPickEnd(true)}
          className="num flex flex-1 items-center justify-between rounded-xl border border-cborder bg-ccard2 px-3.5 py-3 transition-colors hover:border-cprimary/50"
        >
          <span className="text-[13px] text-cmuted">پایان کار</span>
          <span className="flex items-center gap-1.5 text-[15.5px] font-extrabold">
            <Clock size={13} className="text-cprimary" />
            {fmtTime(end)}
          </span>
        </button>
      </div>

      <button
        onClick={() => {
          if (days.length === 0) {
            toast.error("حداقل یک روز کاری انتخاب کنید");
            return;
          }
          if (end - start < 120) {
            toast.error("بازه کاری حداقل ۲ ساعت باشد");
            return;
          }
          updateSettings({ workDays: days, workStart: start, workEnd: end });
          toast.success("ساعات کاری ذخیره شد");
          onClose();
        }}
        className="w-full rounded-xl bg-cprimary py-3 text-[15.5px] font-extrabold text-white transition-transform active:scale-[0.98]"
      >
        ذخیره تنظیمات
      </button>

      <TimePickerSheet open={pickStart} onClose={() => setPickStart(false)} value={start} onChange={setStart} />
      <TimePickerSheet open={pickEnd} onClose={() => setPickEnd(false)} value={end} onChange={setEnd} />
    </div>
  );
}

/** برگهٔ ویرایش عناوین جلسات مصوبه — چیپ‌های قابل حذف + افزودن؛ ذخیره با updateSettings */
export function CouncilTitlesEditor({
  initial,
  onClose,
}: {
  initial: string[];
  onClose: () => void;
}) {
  const updateSettings = useApp((s) => s.updateSettings);
  const [titles, setTitles] = useState<string[]>(initial);
  const [draft, setDraft] = useState("");

  const addTitle = () => {
    const t = draft.trim();
    if (!t) return;
    if (titles.includes(t)) {
      toast.info("این عنوان قبلاً ثبت شده است");
      return;
    }
    setTitles((list) => [...list, t]);
    setDraft("");
  };

  return (
    <div className="space-y-4">
      <p className="text-[12.5px] leading-5 text-cmuted">
        این عناوین هنگام ثبت «تکلیف جدید» با نوع سند مصوبه، بالای فیلد «عنوان جلسه» به‌صورت دکمهٔ انتخاب سریع نمایش
        داده می‌شوند؛ عنوان دلخواه هم قابل تایپ است.
      </p>

      {titles.length > 0 ? (
        <div className="flex flex-wrap gap-2">
          {titles.map((t) => (
            <span
              key={t}
              className="flex min-h-[38px] max-w-full items-center gap-1.5 rounded-full border border-cborder bg-ccard2 px-3 py-1.5 text-[13.5px] font-bold text-csoft"
            >
              <span className="truncate">{t}</span>
              <button
                onClick={() => setTitles((list) => list.filter((x) => x !== t))}
                aria-label={`حذف عنوان ${t}`}
                className="shrink-0 rounded-full p-0.5 text-cmuted transition-colors hover:text-cdanger"
              >
                <X size={13} aria-hidden />
              </button>
            </span>
          ))}
        </div>
      ) : (
        <p className="rounded-xl border border-dashed border-cborder px-3 py-3 text-center text-[12.5px] font-bold text-cmuted">
          هنوز عنوانی ثبت نشده است
        </p>
      )}

      <div className="flex gap-2">
        <input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              addTitle();
            }
          }}
          placeholder="عنوان جلسهٔ جدید (مثال: شورای مدیران معاونت)"
          aria-label="عنوان جلسهٔ جدید"
          className="min-w-0 flex-1 rounded-xl border border-cborder bg-ccard2 px-3 py-2.5 text-[14px] outline-none focus:border-cprimary/60"
        />
        <button
          onClick={addTitle}
          aria-label="افزودن عنوان"
          className="flex min-h-[42px] shrink-0 items-center gap-1 rounded-xl border border-cborder bg-ccard2 px-3 text-[13.5px] font-bold text-csoft transition-colors hover:border-cprimary/50 hover:text-cprimary"
        >
          <Plus size={14} aria-hidden />
          افزودن
        </button>
      </div>

      <button
        onClick={() => {
          updateSettings({ councilTitles: titles });
          toast.success("عناوین جلسات ذخیره شد");
          onClose();
        }}
        className="w-full rounded-xl bg-cprimary py-3 text-[15.5px] font-extrabold text-white transition-transform active:scale-[0.98]"
      >
        ذخیره عناوین جلسات
      </button>
    </div>
  );
}

/** زنگ هشدار رویدادها فوق‌العاده (WebAudio، بدون فایل صوتی) */
