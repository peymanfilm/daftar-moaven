"use client";

// شناسنامه تکلیف و کنترل درصد — اورلی تمام‌صفحه (صفحه ۱۱ طرح، فاز ۲)
// نمایش بر اساس نقش واقعی کاربر: رئیس/مسئول دفتر → نمای «مدیریت دفتر»،
// مجری/رونوشت → نمای «مدیر اجرایی». اکشن‌های چرخه با همان قواعد سرور نمایش
// داده می‌شوند تا UI و کنترل دسترسی سرور هم‌خوان باشند.
// همهٔ تغییرات استور-محور است و رابط بلافاصله منعکس می‌شود

import { useEffect,  useState } from "react";
import { Archive } from "lucide-react";
import { useApp } from "@/lib/store";
import { type Assignment } from "@/lib/types";
import { fetchAssignmentDetail } from "@/lib/endpoints";
import { REFRESH_INTERVAL_NORMAL } from "@/lib/constants";
import { useLiveDate } from "@/hooks/use-live-date";
import { DetailView } from "./AssignmentDetailOverlay.parts";

export function AssignmentDetailOverlay({
  assignmentId,
  onEditAssignment,
  onDone,
}: {
  assignmentId: string;
  /** ویرایش اصل تکلیف — فرم ثبت با editId باز می‌شود (فقط دارندهٔ assignments.update) */
  onEditAssignment?: (id: string) => void;
  onDone: () => void;
}) {
  const storeA = useApp((s) => s.assignments.find((x) => x.id === assignmentId));
  // ردیف فهرستِ store متن‌های سنگین سند را ندارد (docContext/متن مصوبه/شرح
  // ابلاغیه/ساعت دستور) — جزئیات کامل از مسیر جزئیات واکشی و جایگزین نمایش
  // می‌شود؛ تا رسیدن پاسخ، همان ردیف store (سریع‌رند) نشان داده می‌شود.
  const [fullA, setFullA] = useState<Assignment | null>(null);
  // بازنشانی جزئیات هنگام تغییر شناسه یا به‌روزرسانی ردیف store — در زمان رندر
  // (الگوی رسمی React به‌جای setState همگام در بدنهٔ effect؛ واکشی جزئیات همان effect پیشین است)
  const [detailSync, setDetailSync] = useState({ id: assignmentId, at: storeA?.updatedAt });
  if (detailSync.id !== assignmentId || detailSync.at !== storeA?.updatedAt) {
    setDetailSync({ id: assignmentId, at: storeA?.updatedAt });
    setFullA(null);
  }
  useEffect(() => {
    let alive = true;
    void (async () => {
      try {
        const d = await fetchAssignmentDetail(assignmentId);
        if (alive) setFullA(d.assignment);
      } catch {
        /* نمایش با ردیف store ادامه می‌یابد */
      }
    })();
    return () => {
      alive = false;
    };
  }, [assignmentId, storeA?.updatedAt]);

  // «اکنون» زنده — چیپ مهلت و شمارشگر هر ۳۰ ثانیه تازه می‌شود
  const now = useLiveDate(REFRESH_INTERVAL_NORMAL);

  const a = fullA ?? storeA;

  if (!a) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-3 bg-cbg">
        <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-ccard2 text-cmuted">
          <Archive size={26} />
        </span>
        <p className="text-[15px] font-bold text-csoft">تکلیف یافت نشد</p>
        <button
          onClick={onDone}
          className="rounded-xl border border-cborder bg-ccard2 px-4 py-2 text-[14px] font-bold text-csoft"
        >
          بازگشت
        </button>
      </div>
    );
  }

  return <DetailView a={a} now={now} onDone={onDone} onEditAssignment={onEditAssignment} />;
}
