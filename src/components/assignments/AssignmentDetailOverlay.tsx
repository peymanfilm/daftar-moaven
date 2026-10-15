"use client";

// شناسنامه تکلیف و کنترل درصد — اورلی تمام‌صفحه (صفحه ۱۱ طرح، فاز ۲)
// دو نمای پیش‌نمایش نقش: «مسئول دفتر» و «مدیرکل اجرایی» + همهٔ اکشن‌های چرخه:
// ثبت پیشرفت، درخواست/تایید تمدید، اعلام پایان، اختتام، تذکر، ذکر نقص و بازگشایی
// همهٔ تغییرات استور-محور است و رابط بلافاصله منعکس می‌شود

import { useEffect, useRef, useState } from "react";
import {
  Archive,
  ArrowLeft,
  CalendarClock,
  CalendarDays,
  Check,
  ChevronRight,
  Hourglass,
  ListChecks,
  Send,
  StickyNote,
  Timer,
} from "lucide-react";
import { toast } from "sonner";
import { useApp } from "@/lib/store";
import { ASSIGNMENT_STATUS_LABEL, DOC_TYPE_LABEL, type Assignment } from "@/lib/types";
import { IMPORTANCE_STYLE } from "@/lib/constants";
import { addDaysKey, dateToKey, diffDaysKeys, fmtJDate } from "@/lib/jalali";
import { fmtTime, toFa } from "@/lib/format";
import { personById } from "@/lib/data";
import { Avatar } from "@/components/app/Avatar";
import { JalaliDatePicker, Sheet } from "@/components/app/Pickers";
import { deadlineChipClass, deadlineInfo } from "./ActivePane";

/** تاریخ شمسی کوتاه «۳ آبان» */
const jD = (key: string) => fmtJDate(key, { withYear: false });

type Role = "office" | "dg";

function MetaRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3 border-b border-cborder/60 py-2 last:border-b-0">
      <span className="shrink-0 text-[11px] text-cmuted">{label}</span>
      {/* RTL: تراز پیش‌فرض (راست) — بدون text-left تا متن چندخطی فارسی درست بپیچد */}
      <span className="text-[12.5px] font-semibold">{children}</span>
    </div>
  );
}

export function AssignmentDetailOverlay({
  assignmentId,
  onDone,
}: {
  assignmentId: string;
  onDone: () => void;
}) {
  const a = useApp((s) => s.assignments.find((x) => x.id === assignmentId));

  // «اکنون» زنده — چیپ مهلت و شمارشگر هر ۳۰ ثانیه تازه می‌شود
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 30000);
    return () => clearInterval(t);
  }, []);

  if (!a) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-3 bg-cbg">
        <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-ccard2 text-cmuted">
          <Archive size={26} />
        </span>
        <p className="text-[13px] font-bold text-csoft">تکلیف یافت نشد</p>
        <button
          onClick={onDone}
          className="rounded-xl border border-cborder bg-ccard2 px-4 py-2 text-[12px] font-bold text-csoft"
        >
          بازگشت
        </button>
      </div>
    );
  }

  return <DetailView a={a} now={now} onDone={onDone} />;
}

function DetailView({ a, now, onDone }: { a: Assignment; now: Date; onDone: () => void }) {
  const updateAssignmentProgress = useApp((s) => s.updateAssignmentProgress);
  const requestExtension = useApp((s) => s.requestExtension);
  const resolveExtension = useApp((s) => s.resolveExtension);
  const submitClosure = useApp((s) => s.submitClosure);
  const resolveClosure = useApp((s) => s.resolveClosure);
  const terminateAssignment = useApp((s) => s.terminateAssignment);
  const reopenAssignment = useApp((s) => s.reopenAssignment);
  const sendReminder = useApp((s) => s.sendReminder);

  const imp = IMPORTANCE_STYLE[a.importance];
  const main = personById(a.mainDgId);
  const dl = deadlineInfo(a, now);

  // پیش‌نمایش نقش (دمو): پیش‌فرض نمای مسئول دفتر
  const [role, setRole] = useState<Role>("office");

  // اسلایدر پیشرفت + خلاصه اقدام — همگام با استور (الگوی «تنظیم وضعیت هنگام رندر»)
  const [slider, setSlider] = useState(a.progress);
  const [prevProgress, setPrevProgress] = useState(a.progress);
  if (prevProgress !== a.progress) {
    setPrevProgress(a.progress);
    setSlider(a.progress);
  }
  const [lastActionDraft, setLastActionDraft] = useState(a.lastAction);
  const [prevLast, setPrevLast] = useState(a.lastAction);
  if (prevLast !== a.lastAction) {
    setPrevLast(a.lastAction);
    setLastActionDraft(a.lastAction);
  }

  // شیت درخواست تمدید
  const [extOpen, setExtOpen] = useState(false);
  const [extDateKey, setExtDateKey] = useState(addDaysKey(a.deadlineDateKey, 3));
  const [extReason, setExtReason] = useState("");
  const [pickExtDate, setPickExtDate] = useState(false);

  // شیت ذکر نقص (رد اختتام از سوی دفتر)
  const [defectOpen, setDefectOpen] = useState(false);
  const [defectNote, setDefectNote] = useState("");

  const openExtSheet = () => {
    setExtDateKey(addDaysKey(a.deadlineDateKey, 3));
    setExtReason("");
    setExtOpen(true);
  };

  const submitProgress = () => {
    updateAssignmentProgress(a.id, slider, lastActionDraft.trim() || a.lastAction);
    toast.success("پیشرفت ثبت شد");
  };

  const submitExtRequest = () => {
    if (!extReason.trim()) {
      toast.error("دلیل درخواست را وارد کنید");
      return;
    }
    requestExtension(a.id, {
      newDateKey: extDateKey,
      newMin: a.deadlineMin,
      reason: extReason.trim(),
      requestedAt: Date.now(),
    });
    toast.success("درخواست تمدید ارسال شد");
    setExtOpen(false);
  };

  const declareEnd = () => {
    if (a.progress < 100) {
      updateAssignmentProgress(a.id, 100, lastActionDraft.trim() || a.lastAction);
    }
    submitClosure(a.id);
    toast.success("برای تایید نهایی ارسال شد");
  };

  const approveExt = () => {
    resolveExtension(a.id, true);
    toast.success("تمدید مهلت تایید شد");
  };
  const rejectExt = () => {
    resolveExtension(a.id, false);
    toast.error("درخواست تمدید رد شد");
  };
  const approveClosure = () => {
    resolveClosure(a.id, true);
    toast.success("تکلیف بایگانی شد");
  };
  const submitDefect = () => {
    if (!defectNote.trim()) {
      toast.error("شرح نقص را وارد کنید");
      return;
    }
    resolveClosure(a.id, false, defectNote.trim());
    toast.info("به چرخه اقدام بازگشت");
    setDefectOpen(false);
  };
  const terminate = () => {
    terminateAssignment(a.id);
    toast.success("تکلیف بایگانی شد");
    onDone();
  };

  // شمارشگر تا پایان مهلت — سبز بالای ۷۲ ساعت، کهربایی تا ۷۲ ساعت، قرمز در تاخیر
  const diffMin =
    diffDaysKeys(a.deadlineDateKey, dateToKey(now)) * 1440 + (a.deadlineMin - (now.getHours() * 60 + now.getMinutes()));
  const late = diffMin < 0;
  const soon = !late && diffMin <= 72 * 60;
  const bannerText = late ? dl.text : `${dl.text.replace(" مانده", "")} تا پایان مهلت`;

  const canEditProgress = a.status === "active" || a.status === "awaiting_ext";
  const canDeclareEnd = (a.progress === 100 || a.status === "awaiting_closure") && a.status !== "archived";

  return (
    <div className="slide-in flex h-full flex-col bg-cbg">
      {/* هدر */}
      <header className="flex items-center gap-2.5 border-b border-cborder px-4 py-3">
        <button
          onClick={onDone}
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-cborder bg-ccard2 text-csoft transition-colors hover:text-cprimary"
          aria-label="بازگشت"
        >
          <ChevronRight size={18} />
        </button>
        <h1 className="text-[15px] font-extrabold">شناسنامه تکلیف</h1>
      </header>

      <div className="slim-scroll min-h-0 flex-1 space-y-3 overflow-y-auto px-4 pb-10 pt-3">
        {/* پیش‌نمایش نقش (دمو) */}
        <div className="flex items-center gap-2">
          <span className="text-[10px] text-cmuted">پیش‌نمایش نقش:</span>
          <div className="flex gap-1.5">
            {(
              [
                { key: "office" as Role, label: "نمای مسئول دفتر" },
                { key: "dg" as Role, label: "نمای مدیرکل" },
              ]
            ).map((r) => (
              <button
                key={r.key}
                onClick={() => setRole(r.key)}
                aria-pressed={role === r.key}
                className={
                  "rounded-full border px-2.5 py-1 text-[10px] font-bold transition-all active:scale-95 " +
                  (role === r.key
                    ? "border-cprimary bg-cprimary-soft text-cprimary"
                    : "border-cborder bg-ccard2 text-cmuted")
                }
              >
                {r.label}
              </button>
            ))}
          </div>
        </div>

        {/* عنوان و وضعیت */}
        <section className="glass-card px-4 py-3.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <span
              className="rounded-full px-2 py-0.5 text-[9.5px] font-bold"
              style={{ background: imp.soft, color: imp.color }}
            >
              {imp.label}
            </span>
            <span className="rounded-full border border-cborder bg-ccard2 px-2 py-0.5 text-[9.5px] font-bold text-csoft">
              {DOC_TYPE_LABEL[a.docType]}
            </span>
            <span
              className={
                "rounded-full px-2 py-0.5 text-[9.5px] font-bold " +
                (a.status === "active"
                  ? "bg-csuccess/10 text-csuccess"
                  : a.status === "archived"
                    ? "bg-cmuted/15 text-cmuted"
                    : "bg-cwarn/10 text-cwarn")
              }
            >
              {ASSIGNMENT_STATUS_LABEL[a.status]}
            </span>
          </div>
          <h2 className="mt-2 text-[16.5px] font-extrabold leading-7">{a.title}</h2>
          <div className="num mt-1 flex items-center gap-1.5 text-[10.5px] text-cmuted">
            <StickyNote size={12} />
            شماره نامه: {a.letterNo}
          </div>
        </section>

        {/* شمارشگر معکوس مهلت / اطلاعات خاتمه */}
        {a.status !== "archived" ? (
          <div
            className={
              "flex items-center gap-2.5 rounded-2xl border p-3 " +
              (late
                ? "border-cdanger text-cdanger"
                : soon
                  ? "border-amber-600/40 text-amber-500"
                  : "border-emerald-600/40 text-emerald-500")
            }
            role="status"
          >
            <Timer size={18} className="shrink-0" aria-hidden />
            <span className="num text-[12.5px] font-extrabold">{bannerText}</span>
          </div>
        ) : (
          <div className="flex items-center gap-2.5 rounded-2xl border border-cborder bg-ccard2 p-3" role="status">
            <Archive size={16} className="shrink-0 text-cmuted" aria-hidden />
            <span className="num text-[11.5px] font-bold text-cmuted">
              خاتمه‌یافته و بایگانی‌شده{a.closedDateKey ? ` — ${fmtJDate(a.closedDateKey)}` : ""}
            </span>
          </div>
        )}

        {/* مشخصات */}
        <section className="glass-card px-4 py-2.5">
          <MetaRow label="تاریخ ثبت">
            <span className="num">{fmtJDate(a.regDateKey)}</span>
          </MetaRow>
          <MetaRow label="مجری اصلی (پاسخگو)">
            <span className="flex items-center gap-1.5">
              <Avatar name={main.name} color={main.color} src={main.photo} size={22} />
              {main.name}
            </span>
          </MetaRow>
          <MetaRow label="ادارات کل همکار">
            {a.ccDgIds.length > 0 ? (
              <span className="text-[11.5px]">{a.ccDgIds.map((id) => personById(id).name).join("، ")}</span>
            ) : (
              <span className="text-cmuted">ندارد</span>
            )}
          </MetaRow>
          <MetaRow label="مهلت اقدام">
            <span className={"num rounded-full px-2 py-0.5 text-[10px] font-bold " + deadlineChipClass(dl.tone)}>
              {dl.text}
            </span>
          </MetaRow>
          <MetaRow label="پایان مهلت">
            <span className="num">
              {fmtJDate(a.deadlineDateKey)} — ساعت {fmtTime(a.deadlineMin)}
            </span>
          </MetaRow>
          {a.status === "archived" && (
            <>
              <MetaRow label="تاریخ خاتمه">
                <span className="num">{a.closedDateKey ? fmtJDate(a.closedDateKey) : "—"}</span>
              </MetaRow>
              <MetaRow label="تاخیر/تعجیل">
                <span className="num">
                  {a.delayDays === undefined
                    ? "—"
                    : a.delayDays > 0
                      ? `${toFa(a.delayDays)} روز تاخیر`
                      : a.delayDays < 0
                        ? `${toFa(-a.delayDays)} روز تعجیل`
                        : "دقیقاً در موعد"}
                </span>
              </MetaRow>
              <MetaRow label="تاییدکننده نهایی">
                {a.finalApprover === "office" ? "مسئول دفتر معاونت" : "معاون"}
              </MetaRow>
            </>
          )}
          {a.extRequest && (
            <MetaRow label="درخواست تمدید">
              <span className="num text-cwarn">
                {fmtJDate(a.extRequest.newDateKey)} — ساعت {fmtTime(a.extRequest.newMin)}
              </span>
            </MetaRow>
          )}
          {a.extRejectedReason && (
            <MetaRow label="دلیل رد تمدید">
              <span className="text-cdanger">{a.extRejectedReason}</span>
            </MetaRow>
          )}
        </section>

        {/* شرح اقدام مورد انتظار */}
        <section className="glass-card px-4 py-3.5">
          <label className="mb-2 flex items-center gap-2 text-[12.5px] font-bold">
            <ListChecks size={15} className="text-cprimary" />
            شرح اقدام مورد انتظار معاونت
          </label>
          <p className="text-[12.5px] leading-6 text-csoft">{a.expectedAction}</p>
        </section>

        {/* پیشرفت جاری و آخرین اقدام ثبت‌شده */}
        <section className="glass-card px-4 py-3.5">
          <div className="mb-1 flex items-center justify-between">
            <span className="flex items-center gap-2 text-[12.5px] font-bold">
              <CalendarDays size={15} className="text-cprimary" />
              پیشرفت ثبت‌شده
            </span>
            <span className="num text-[13px] font-extrabold text-cprimary">٪{toFa(a.progress)}</span>
          </div>
          <div className="h-2.5 overflow-hidden rounded-full bg-cmuted/20">
            <div
              className="h-full rounded-full bg-cprimary transition-all"
              style={{ width: `${Math.min(100, Math.max(0, a.progress))}%` }}
            />
          </div>
          <div className="mt-3 rounded-xl border border-cborder bg-ccard2 px-3.5 py-2.5">
            <span className="text-[10px] text-cmuted">آخرین اقدام ثبت‌شده</span>
            <p className="mt-0.5 text-[12px] font-semibold leading-5">{a.lastAction}</p>
          </div>
          {a.defectNote && (
            <div className="mt-2 rounded-xl border border-cdanger/30 bg-cdanger/10 px-3.5 py-2.5">
              <span className="text-[10px] font-bold text-cdanger">نقص اعلام‌شده در رد اختتام</span>
              <p className="mt-0.5 text-[12px] font-semibold leading-5 text-cdanger">{a.defectNote}</p>
            </div>
          )}
        </section>

        {/* ============ بخش مدیر اجرایی (نمای مدیرکل) ============ */}
        {role === "dg" && (
          <section>
            <h3 className="mb-2 mt-1 text-xs font-bold text-cmuted">بخش مدیر اجرایی</h3>
            <div className="space-y-3">
              {/* کنترل درصد پیشرفت */}
              <div className="rounded-2xl border border-cborder bg-ccard2 p-4">
                <div className="num text-center text-[26px] font-extrabold leading-none text-ctext">
                  ٪{toFa(slider)}
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={10}
                  value={slider}
                  disabled={!canEditProgress}
                  onChange={(e) => setSlider(Number(e.target.value))}
                  className="mt-3 w-full accent-cprimary disabled:opacity-50"
                  aria-label="درصد پیشرفت اقدام"
                />
                <div className="num mt-1 flex justify-between text-[9px] text-cmuted">
                  <span>٪۰</span>
                  <span>٪۱۰۰</span>
                </div>
                <div className="mt-2.5 flex justify-center">
                  <button
                    onClick={submitProgress}
                    disabled={!canEditProgress}
                    className="rounded-lg bg-cprimary-soft px-3 py-1.5 text-[11.5px] font-extrabold text-cprimary transition-transform active:scale-95 disabled:opacity-50"
                  >
                    ثبت پیشرفت
                  </button>
                </div>
              </div>

              {/* خلاصه آخرین اقدام */}
              <div>
                <label className="mb-1.5 block text-[11.5px] font-bold text-csoft">
                  خلاصه آخرین اقدام انجام‌شده:
                </label>
                <textarea
                  value={lastActionDraft}
                  onChange={(e) => setLastActionDraft(e.target.value)}
                  disabled={!canEditProgress}
                  className="min-h-20 w-full resize-none rounded-xl border border-cborder bg-ccard2 px-3.5 py-3 text-[12.5px] leading-6 outline-none transition-colors placeholder:text-cmuted focus:border-cprimary/60 disabled:opacity-60"
                  placeholder="خلاصه اقدام انجام‌شده را ثبت کنید..."
                />
              </div>

              {/* اعلان انتظار بررسی تمدید */}
              {a.status === "awaiting_ext" && (
                <div className="rounded-xl border border-amber-600/40 bg-amber-600/10 px-3.5 py-2.5 text-[11.5px] font-bold text-amber-500">
                  درخواست تمدید شما در انتظار بررسی است
                </div>
              )}

              {/* درخواست تمدید مهلت */}
              <button
                onClick={openExtSheet}
                disabled={a.status === "awaiting_ext" || a.status === "archived"}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-amber-600 py-3 text-[13px] font-extrabold text-white transition-transform active:scale-[0.98] disabled:opacity-50"
              >
                <CalendarClock size={16} aria-hidden />
                درخواست تمدید مهلت
              </button>

              {/* اعلام پایان و ارسال جهت تایید اختتام */}
              <button
                onClick={declareEnd}
                disabled={!canDeclareEnd}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 py-3 text-[13px] font-extrabold text-white transition-transform active:scale-[0.98] disabled:opacity-50"
              >
                <Hourglass size={16} aria-hidden />
                اعلام پایان اقدام و ارسال جهت تایید اختتام
              </button>
              {!canDeclareEnd && (
                <p className="-mt-1.5 text-center text-[10px] text-cmuted">
                  برای اعلام پایان، پیشرفت را ٪۱۰۰ کنید
                </p>
              )}
            </div>
          </section>
        )}

        {/* ============ بخش مدیریت دفتر و کنترل عالی (نمای مسئول دفتر) ============ */}
        {role === "office" && (
          <section>
            <h3 className="mb-2 mt-1 text-xs font-bold text-cmuted">مدیریت دفتر و کنترل عالی</h3>
            <div className="space-y-2.5">
              {/* تذکر فوری به مدیرکل */}
              <div className="rounded-2xl border border-cborder bg-ccard2 p-3.5">
                <button
                  onClick={() => {
                    sendReminder(a.id);
                    toast.success("تذکر فوری برای مدیرکل ارسال شد");
                  }}
                  disabled={a.status !== "active"}
                  className="flex w-full items-center justify-center gap-2 rounded-xl border border-cdanger/50 py-2.5 text-[12.5px] font-extrabold text-cdanger transition-transform active:scale-[0.98] disabled:opacity-50"
                >
                  <Send size={15} className="-scale-x-100" aria-hidden />
                  ارسال تذکر فوری به مدیرکل
                </button>
                <p className="num mt-1.5 text-center text-[10.5px] text-cmuted">
                  تذکرهای ارسال‌شده: {toFa(a.remindersSent)}
                </p>
              </div>

              {/* کارت درخواست تمدید در انتظار تصمیم */}
              {a.status === "awaiting_ext" && a.extRequest && (
                <div className="rounded-2xl border border-amber-600/40 bg-amber-600/10 p-3.5">
                  <p className="text-[12px] font-extrabold text-amber-500">درخواست تمدید مهلت مدیرکل مجری</p>
                  <div className="mt-2 space-y-1 text-[11px] text-csoft">
                    <p>
                      درخواست‌کننده: <span className="font-semibold">{main.name}</span>
                    </p>
                    <p className="num">
                      مهلت فعلی: {jD(a.deadlineDateKey)}
                      {/* RTL: فلش پیشروی به سمت چپ (مطابق طرح) */}
                      <ArrowLeft size={12} aria-hidden className="mx-0.5 inline-block align-middle text-cmuted" />{" "}
                      مهلت درخواستی:{" "}
                      <span className="font-bold text-cwarn">{jD(a.extRequest.newDateKey)}</span>
                    </p>
                    <p>علت: {a.extRequest.reason}</p>
                  </div>
                  <div className="mt-3 flex items-center gap-2">
                    <button
                      onClick={approveExt}
                      className="flex-1 rounded-xl bg-emerald-600 py-2.5 text-[12px] font-extrabold text-white transition-transform active:scale-[0.97]"
                    >
                      تایید تمدید
                    </button>
                    <button
                      onClick={rejectExt}
                      className="rounded-xl border border-red-600/60 px-5 py-2.5 text-[12px] font-extrabold text-red-500 transition-transform active:scale-[0.97]"
                    >
                      رد
                    </button>
                  </div>
                </div>
              )}

              {/* ردیف تصمیم اختتام */}
              {a.status === "awaiting_closure" && (
                <div className="flex items-center gap-2">
                  <button
                    onClick={approveClosure}
                    className="flex-1 rounded-xl bg-emerald-600 py-3 text-[12.5px] font-extrabold text-white transition-transform active:scale-[0.98]"
                  >
                    تایید و بایگانی نهایی
                  </button>
                  <button
                    onClick={() => {
                      setDefectNote("");
                      setDefectOpen(true);
                    }}
                    className="rounded-xl border border-red-600/60 px-4 py-3 text-[11.5px] font-extrabold text-red-500 transition-transform active:scale-[0.98]"
                  >
                    رد و بازگشت به چرخه
                  </button>
                </div>
              )}

              {/* خاتمه و بایگانی مستقیم توسط دفتر */}
              <button
                onClick={terminate}
                disabled={a.status === "archived"}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-cprimary py-3 text-[13px] font-extrabold text-white transition-transform active:scale-[0.98] disabled:opacity-50"
              >
                <Check size={16} aria-hidden />
                تایید نهایی، اختتام و خروج از گردش
              </button>

              {/* بازگشایی تکلیف بایگانی‌شده (دو-مرحله‌ای) */}
              {a.status === "archived" && (
                <ReopenButton
                  onConfirm={() => {
                    reopenAssignment(a.id);
                    toast.success("تکلیف به چرخه اقدام بازگشت");
                  }}
                />
              )}
            </div>
          </section>
        )}
      </div>

      {/* ============ برگه‌ها ============ */}

      {/* شیت درخواست تمدید مهلت (نمای مدیرکل) */}
      <Sheet open={extOpen} onClose={() => setExtOpen(false)} title="درخواست تمدید مهلت">
        <button
          onClick={() => setPickExtDate(true)}
          className="flex w-full items-center justify-between rounded-xl border border-cborder bg-ccard2 px-4 py-3 text-[12.5px] font-semibold"
        >
          <span className="text-cmuted">مهلت جدید:</span>
          <span className="num font-bold text-cprimary">{jD(extDateKey)}</span>
        </button>
        <textarea
          value={extReason}
          onChange={(e) => setExtReason(e.target.value)}
          className="mt-3 min-h-20 w-full resize-none rounded-xl border border-cborder bg-ccard2 px-3.5 py-3 text-[12.5px] leading-6 outline-none transition-colors placeholder:text-cmuted focus:border-cprimary/60"
          placeholder="دلیل درخواست تمدید مهلت (ضروری)..."
          aria-label="دلیل درخواست تمدید"
        />
        <button
          onClick={submitExtRequest}
          className="mt-3 w-full rounded-xl bg-cprimary py-3 text-[13px] font-extrabold text-white transition-transform active:scale-[0.98]"
        >
          ارسال درخواست به مسئول دفتر
        </button>
      </Sheet>
      <JalaliDatePicker
        open={pickExtDate}
        onClose={() => setPickExtDate(false)}
        value={extDateKey}
        onChange={setExtDateKey}
      />

      {/* شیت ذکر نقص — رد اختتام از سوی دفتر */}
      <Sheet open={defectOpen} onClose={() => setDefectOpen(false)} title="ذکر نقص">
        <textarea
          value={defectNote}
          onChange={(e) => setDefectNote(e.target.value)}
          className="min-h-24 w-full resize-none rounded-xl border border-cborder bg-ccard2 px-3.5 py-3 text-[12.5px] leading-6 outline-none transition-colors placeholder:text-cmuted focus:border-cprimary/60"
          placeholder="نقص یا کمبود گزارش را شرح دهید تا تکلیف به مدیرکل مجری بازگردد..."
        />
        <button
          onClick={submitDefect}
          className="mt-3 w-full rounded-xl bg-cprimary py-3 text-[13px] font-extrabold text-white transition-transform active:scale-[0.98]"
        >
          ثبت نقص و بازگشت به چرخه اقدام
        </button>
      </Sheet>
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
        "flex w-full items-center justify-center gap-2 rounded-xl py-2.5 text-[12px] font-extrabold transition-all active:scale-[0.98] " +
        (armed ? "bg-amber-600 text-white" : "border border-amber-600/50 text-amber-600")
      }
    >
      <Archive size={14} aria-hidden />
      {armed ? "تایید بازگشایی تکلیف؟" : "بازگشایی مجدد و احیای تکلیف"}
    </button>
  );
}
