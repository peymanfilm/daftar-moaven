"use client";

// پنل «تاییدات» — کارتابل تاییدات مسئول دفتر (صفحه ۱۲ طرح، فاز ۲)
// دو بخش سگمنتی: درخواست‌های تمدید مهلت / تکالیف آماده اختتام
// طراحی تخت: بدون گرادیان و بدون سایه — فقط توکن‌های تم + رنگ‌های معنایی تخت

import { useState } from "react";
import { ArrowLeft, CalendarClock, CalendarDays, CheckCircle2, Info, User } from "lucide-react";
import { toast } from "sonner";
import { useApp } from "@/lib/store";
import { hasAnyPerm } from "@/lib/menu-registry";
import { useMe, usePersonLookup } from "@/hooks/use-people";
import { jD } from "@/lib/persian";
import { toFa } from "@/lib/format";
import { Sheet } from "@/components/app/Pickers";

type Seg = "ext" | "closure";

export function ApprovalsPane() {
  const assignments = useApp((s) => s.assignments);
  const resolveExtension = useApp((s) => s.resolveExtension);
  const resolveClosure = useApp((s) => s.resolveClosure);
  const personById = usePersonLookup();

  // کارتابل تاییدات مخصوص دفتر است؛ تصمیم تمدید فقط با معاون (هم‌خوان با سرور)
  const me = useMe();
  const isOffice = hasAnyPerm(me?.permissions, ["extensions.read"]); // مشاهدهٔ تاییدها — مجوزمحور
  const isBoss = hasAnyPerm(me?.permissions, ["extensions.approve"]); // تصمیم تمدید فقط با مجوز معاون

  const [seg, setSeg] = useState<Seg>("ext");
  const [defectFor, setDefectFor] = useState<string | null>(null);
  const [defectNote, setDefectNote] = useState("");

  const extReqs = assignments.filter((a) => a.status === "awaiting_ext");
  const closures = assignments.filter((a) => a.status === "awaiting_closure");

  const approveExt = (id: string) => {
    resolveExtension(id, true);
    toast.success("تمدید مهلت تایید شد");
  };
  const rejectExt = (id: string) => {
    resolveExtension(id, false);
    toast.error("درخواست تمدید رد شد");
  };
  const archiveClosure = (id: string) => {
    resolveClosure(id, true);
    toast.success("تکلیف بایگانی شد");
  };
  const submitDefect = () => {
    if (!defectFor) return;
    if (!defectNote.trim()) {
      toast.error("شرح نقص را وارد کنید");
      return;
    }
    resolveClosure(defectFor, false, defectNote.trim());
    toast.info("به چرخه اقدام بازگشت");
    setDefectFor(null);
    setDefectNote("");
  };

  // برای غیر دفتر — کارت اطلاع‌رسانی تخت به‌جای کل کارتابل
  if (!isOffice) {
    return (
      <div className="flex items-start gap-3 rounded-2xl border border-cborder bg-ccard2 px-4 py-4">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-cprimary-soft text-cprimary">
          <Info size={18} aria-hidden />
        </span>
        <div className="min-w-0">
          <h3 className="text-[15px] font-extrabold text-ctext">کارتابل تاییدات</h3>
          <p className="mt-1 text-[13px] leading-5 text-cmuted">
            تایید درخواست‌ها فقط برای معاون و مسئول دفتر قابل دسترسی است.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div>
      {/* کنترل سگمنتی دو بخشی */}
      <div className="flex gap-2 pb-3 pt-1">
        {(
          [
            { key: "ext" as Seg, label: "درخواست‌های تمدید مهلت", count: extReqs.length },
            { key: "closure" as Seg, label: "تکالیف آماده اختتام", count: closures.length },
          ]
        ).map((s) => {
          const sel = seg === s.key;
          return (
            <button
              key={s.key}
              onClick={() => setSeg(s.key)}
              className={
                "flex flex-1 items-center justify-center gap-1 rounded-full border px-2 py-2 text-[13px] font-bold transition-all active:scale-95 " +
                (sel ? "border-cprimary text-cprimary" : "border-transparent bg-ccard2 text-cmuted")
              }
              aria-pressed={sel}
            >
              <span className="leading-4">{s.label}</span>
              <span
                className={
                  "num flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[11px] font-bold " +
                  (sel ? "bg-cprimary-soft text-cprimary" : "bg-cmuted/15 text-cmuted")
                }
              >
                {toFa(s.count)}
              </span>
            </button>
          );
        })}
      </div>

      {/* کارت‌های درخواست تمدید */}
      {seg === "ext" && (
        <div className="space-y-2.5">
          {extReqs.map((a) => {
            const req = a.extRequest;
            if (!req) return null;
            const main = personById(a.mainDgId);
            return (
              <div key={a.id} className="rounded-2xl border border-cborder bg-ccard2 p-3.5">
                <div className="flex items-start justify-between gap-2">
                  <h3 className="text-[16px] font-bold leading-6">{a.title}</h3>
                  <CalendarClock size={18} className="mt-0.5 shrink-0 text-cwarn" aria-hidden />
                </div>

                <div className="mt-2 space-y-1.5">
                  <div className="flex items-center gap-1.5 text-[13.5px] text-csoft">
                    <User size={13} className="shrink-0 text-cmuted" aria-hidden />
                    <span>
                      درخواست‌کننده: <span className="font-semibold">{main.name}</span>
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 text-[13.5px] text-csoft">
                    <CalendarDays size={13} className="shrink-0 text-cmuted" aria-hidden />
                    <span className="num">
                      مهلت فعلی: {jD(a.deadlineDateKey)}
                      {/* RTL: فلش پیشروی به سمت چپ (مطابق طرح) */}
                      <ArrowLeft size={12} aria-hidden className="mx-0.5 inline-block align-middle text-cmuted" />{" "}
                      مهلت درخواستی:{" "}
                      <span className="font-bold text-cwarn">{jD(req.newDateKey)}</span>
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 text-[13.5px] text-csoft">
                    <Info size={13} className="shrink-0 text-cmuted" aria-hidden />
                    <span>علت: {req.reason}</span>
                  </div>
                </div>

                {/* تصمیم تمدید فقط با معاون — مسئول دفتر فقط می‌بیند */}
                {isBoss ? (
                  <div className="mt-3 flex items-center gap-2">
                    <button
                      onClick={() => approveExt(a.id)}
                      className="flex-1 rounded-xl bg-csuccess py-2.5 text-[14px] font-extrabold text-white transition-transform active:scale-[0.97]"
                    >
                      تایید تمدید مهلت
                    </button>
                    <button
                      onClick={() => rejectExt(a.id)}
                      className="rounded-xl border border-cdanger px-6 py-2.5 text-[14px] font-extrabold text-cdanger transition-transform active:scale-[0.97]"
                    >
                      رد
                    </button>
                  </div>
                ) : (
                  <p className="mt-3 rounded-xl border border-cborder bg-ccard px-3 py-2 text-[12.5px] leading-4.5 text-cmuted">
                    تصمیم دربارهٔ تمدید فقط با معاون است.
                  </p>
                )}
              </div>
            );
          })}

          {extReqs.length === 0 && <EmptyApprovals />}
        </div>
      )}

      {/* کارت‌های آماده اختتام */}
      {seg === "closure" && (
        <div className="space-y-2.5">
          {closures.map((a) => {
            const main = personById(a.mainDgId);
            return (
              <div key={a.id} className="rounded-2xl border border-cborder bg-ccard2 p-3.5">
                <h3 className="text-[16px] font-bold leading-6">{a.title}</h3>

                {/* نوار پیشرفت ٪۱۰۰ */}
                <div className="mt-2 flex items-center gap-2">
                  <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-cmuted/20">
                    <span className="block h-full w-full rounded-full bg-csuccess" />
                  </span>
                  <span className="num shrink-0 text-[12.5px] font-bold text-csuccess">پیشرفت: ٪{toFa(100)}</span>
                </div>

                <div className="num mt-2 text-[13px] text-cmuted">
                  شماره: {a.letterNo} | مجری: {main.name}
                </div>

                <div className="mt-3 flex items-center gap-2">
                  <button
                    onClick={() => archiveClosure(a.id)}
                    className="flex-1 rounded-xl bg-csuccess py-2.5 text-[14px] font-extrabold text-white transition-transform active:scale-[0.97]"
                  >
                    تایید و بایگانی نهایی
                  </button>
                  <button
                    onClick={() => {
                      setDefectFor(a.id);
                      setDefectNote("");
                    }}
                    className="rounded-xl border border-cdanger px-4 py-2.5 text-[13px] font-extrabold text-cdanger transition-transform active:scale-[0.97]"
                  >
                    رد و بازگشت به چرخه
                  </button>
                </div>
              </div>
            );
          })}

          {closures.length === 0 && <EmptyApprovals />}
        </div>
      )}

      {/* شیت ذکر نقص — رد اختتام و بازگشت به چرخه */}
      <Sheet
        open={defectFor !== null}
        onClose={() => setDefectFor(null)}
        title="ذکر نقص"
      >
        <textarea
          value={defectNote}
          onChange={(e) => setDefectNote(e.target.value)}
          className="min-h-24 w-full resize-none rounded-xl border border-cborder bg-ccard2 px-3.5 py-3 text-[14.5px] leading-6 outline-none transition-colors placeholder:text-cmuted focus:border-cprimary/60"
          placeholder="نقص یا کمبود گزارش را شرح دهید تا تکلیف به مدیرکل مجری بازگردد..."
        />
        <button
          onClick={submitDefect}
          className="mt-3 w-full rounded-xl bg-cprimary py-3 text-[15px] font-extrabold text-white transition-transform active:scale-[0.98]"
        >
          ثبت نقص و بازگشت به چرخه اقدام
        </button>
      </Sheet>
    </div>
  );
}

function EmptyApprovals() {
  return (
    <div className="flex flex-col items-center gap-3 py-16 text-center">
      <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-ccard2 text-csuccess">
        <CheckCircle2 size={26} />
      </span>
      <p className="text-[14px] text-cmuted">درخواستی برای بررسی وجود ندارد</p>
    </div>
  );
}
