"use client";

// پنل «آرشیو» — بانک سوابق و آرشیو مختومه (صفحه ۱۴ طرح، فاز ۲)
// جستجو (شماره/موضوع/مدیرکل) + بازهٔ تاریخ خاتمه + بازگشایی دو-مرحله‌ای تکلیف

import { useEffect, useMemo, useRef, useState } from "react";
import { Archive, CalendarDays, CheckCircle2, RotateCcw, Search } from "lucide-react";
import { toast } from "sonner";
import { useApp } from "@/lib/store";
import { personById } from "@/lib/data";
import { dateToKey, diffDaysKeys, fmtJDate } from "@/lib/jalali";
import { toEnDigits, toFa } from "@/lib/format";
import { JalaliDatePicker } from "@/components/app/Pickers";

/** تاریخ شمسی کوتاه «۳ آبان» */
const jD = (key: string) => fmtJDate(key, { withYear: false });

/** نرمال‌سازی جستجو: ارقام فارسی/عربی → انگلیسی، ي/ك فارسی، حذف نیم‌فاصله، حروف کوچک */
function norm(s: string): string {
  return toEnDigits(s)
    .replace(/ي/g, "ی")
    .replace(/ك/g, "ک")
    .replace(/\u200c/g, " ")
    .toLowerCase()
    .trim();
}

export function ArchivePane() {
  const assignments = useApp((s) => s.assignments);
  const reopenAssignment = useApp((s) => s.reopenAssignment);

  const [q, setQ] = useState("");
  const [fromKey, setFromKey] = useState<string | null>(null);
  const [toKey, setToKey] = useState<string | null>(null);
  const [pickFrom, setPickFrom] = useState(false);
  const [pickTo, setPickTo] = useState(false);

  const anyFilter = q.trim() !== "" || fromKey !== null || toKey !== null;
  const clearAll = () => {
    setQ("");
    setFromKey(null);
    setToKey(null);
  };

  // مقدار پیش‌فرض شیت تقویم: جدیدترین تاریخ خاتمه یا امروز
  const latestClosed = useMemo(() => {
    const keys = assignments
      .filter((a) => a.status === "archived" && a.closedDateKey)
      .map((a) => a.closedDateKey!)
      .sort();
    return keys.length > 0 ? keys[keys.length - 1] : dateToKey(new Date());
  }, [assignments]);

  const list = useMemo(() => {
    const nq = norm(q);
    return assignments
      .filter((a) => a.status === "archived")
      .filter((a) => {
        if (fromKey && (!a.closedDateKey || diffDaysKeys(a.closedDateKey, fromKey) < 0)) return false;
        if (toKey && (!a.closedDateKey || diffDaysKeys(a.closedDateKey, toKey) > 0)) return false;
        if (!nq) return true;
        const hay = norm(`${a.title} ${a.letterNo} ${personById(a.mainDgId).name}`);
        return hay.includes(nq);
      })
      .sort((a, b) => (b.closedDateKey ?? "").localeCompare(a.closedDateKey ?? ""));
  }, [assignments, q, fromKey, toKey]);

  return (
    <div>
      {/* جستجو */}
      <div className="flex items-center gap-2 rounded-2xl border border-cborder bg-ccard2 px-3.5 py-3">
        <Search size={16} className="shrink-0 text-cmuted" aria-hidden />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          className="min-w-0 flex-1 bg-transparent text-[12.5px] outline-none placeholder:text-cmuted"
          placeholder="جستجو بر اساس شماره نامه، موضوع یا مدیرکل..."
          aria-label="جستجو در آرشیو تکالیف"
        />
      </div>

      {/* بازهٔ تاریخ خاتمه */}
      <div className="mt-2 flex items-center gap-2">
        <button
          onClick={() => setPickFrom(true)}
          className={
            "flex min-w-0 flex-1 items-center justify-center gap-1.5 rounded-full border px-3 py-2 text-[11px] font-bold transition-colors " +
            (fromKey ? "border-cprimary/60 bg-cprimary-soft text-cprimary" : "border-cborder bg-ccard2 text-cmuted")
          }
        >
          <CalendarDays size={13} className="shrink-0" aria-hidden />
          <span className="truncate">
            از تاریخ:{" "}
            <span className="num">{fromKey ? jD(fromKey) : "—"}</span>
          </span>
        </button>
        <button
          onClick={() => setPickTo(true)}
          className={
            "flex min-w-0 flex-1 items-center justify-center gap-1.5 rounded-full border px-3 py-2 text-[11px] font-bold transition-colors " +
            (toKey ? "border-cprimary/60 bg-cprimary-soft text-cprimary" : "border-cborder bg-ccard2 text-cmuted")
          }
        >
          <CalendarDays size={13} className="shrink-0" aria-hidden />
          <span className="truncate">
            تا تاریخ: <span className="num">{toKey ? jD(toKey) : "—"}</span>
          </span>
        </button>
        {anyFilter && (
          <button
            onClick={clearAll}
            className="shrink-0 rounded-full border border-cdanger/40 bg-cdanger/10 px-3 py-2 text-[10.5px] font-bold text-cdanger transition-transform active:scale-95"
          >
            پاک‌سازی
          </button>
        )}
      </div>

      {/* فهرست بایگانی */}
      <div className="space-y-2.5 pt-2.5">
        {list.map((a) => {
          const main = personById(a.mainDgId);
          const delay = a.delayDays ?? 0;
          return (
            <div key={a.id} className="rounded-2xl border border-cborder bg-ccard2 p-3.5">
              {/* نشان خاتمه */}
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-600/10 px-2 py-0.5 text-[9.5px] font-bold text-emerald-500">
                <CheckCircle2 size={12} aria-hidden />
                خاتمه‌یافته و بایگانی‌شده
              </span>

              <h3 className="mt-2 text-[15px] font-bold leading-6">{a.title}</h3>
              <div className="num mt-1 text-[11px] text-cmuted">
                شماره: {a.letterNo} | مجری: {main.name}
              </div>

              {/* باکس تاریخ صدور و اختتام */}
              <div className="mt-2.5 flex items-center justify-between gap-2 rounded-xl border border-cborder bg-ccard2/50 px-3 py-2">
                <span className="text-[10.5px] text-cmuted">
                  تاریخ صدور: <span className="num font-bold text-csoft">{fmtJDate(a.regDateKey)}</span>
                </span>
                <span className="text-[10.5px] text-cmuted">
                  تاریخ اختتام:{" "}
                  <span className="num font-bold text-csoft">{a.closedDateKey ? fmtJDate(a.closedDateKey) : "—"}</span>
                </span>
              </div>

              {/* نتیجهٔ خاتمه + تاییدکننده */}
              <div className="mt-2 flex items-center justify-between gap-2">
                <span
                  className={
                    "num rounded-full px-2 py-0.5 text-[9.5px] font-bold " +
                    (delay > 0 ? "bg-red-600/10 text-red-500" : "bg-emerald-600/10 text-emerald-500")
                  }
                >
                  {delay > 0
                    ? `خاتمه با ${toFa(delay)} روز تاخیر`
                    : delay < 0
                      ? `خاتمه با ${toFa(-delay)} روز تعجیل`
                      : "خاتمه به‌موقع"}
                </span>
                <span className="text-[10px] text-cmuted">
                  تاییدکننده نهایی: {a.finalApprover === "office" ? "مسئول دفتر معاونت" : "معاون"}
                </span>
              </div>

              {/* بازگشایی دو-مرحله‌ای */}
              <ReopenButton
                onConfirm={() => {
                  reopenAssignment(a.id);
                  toast.success("تکلیف به چرخه اقدام بازگشت");
                }}
              />
            </div>
          );
        })}

        {list.length === 0 && (
          <div className="flex flex-col items-center gap-3 py-16 text-center">
            <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-ccard2 text-cmuted">
              <Archive size={26} />
            </span>
            <p className="text-[12px] text-cmuted">سابقه مختومه‌ای یافت نشد</p>
          </div>
        )}
      </div>

      {/* برگه‌های انتخاب بازه */}
      <JalaliDatePicker
        open={pickFrom}
        onClose={() => setPickFrom(false)}
        value={fromKey ?? latestClosed}
        onChange={setFromKey}
      />
      <JalaliDatePicker
        open={pickTo}
        onClose={() => setPickTo(false)}
        value={toKey ?? latestClosed}
        onChange={setToKey}
      />
    </div>
  );
}



/** دکمهٔ بازگشایی دو-مرحله‌ای: تپ اول فعال‌سازی، تپ دوم اجرا — ریست با blur یا ۴ ثانیه */
function ReopenButton({ onConfirm }: { onConfirm: () => void }) {
  const [armed, setArmed] = useState(false);
  const timerRef = useRef<number | undefined>(undefined);

  const reset = () => {
    window.clearTimeout(timerRef.current);
    setArmed(false);
  };

  useEffect(() => () => window.clearTimeout(timerRef.current), []);

  return (
    <button
      onClick={() => {
        if (armed) {
          reset();
          onConfirm();
          return;
        }
        setArmed(true);
        window.clearTimeout(timerRef.current);
        timerRef.current = window.setTimeout(reset, 4000);
      }}
      onBlur={reset}
      className={
        "mt-3 flex w-full items-center justify-center gap-2 rounded-xl py-2.5 text-[12px] font-extrabold transition-all active:scale-[0.98] " +
        (armed ? "bg-amber-600 text-white" : "border border-amber-600/50 text-amber-600")
      }
    >
      <RotateCcw size={14} aria-hidden />
      {armed ? "تایید بازگشایی تکلیف؟" : "بازگشایی مجدد و احیای تکلیف"}
    </button>
  );
}
