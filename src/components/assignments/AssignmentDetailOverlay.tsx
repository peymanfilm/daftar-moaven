"use client";

// شناسنامه تکلیف و کنترل درصد — اورلی تمام‌صفحه (صفحه ۱۱ طرح، فاز ۲)
// نمایش بر اساس نقش واقعی کاربر: رئیس/مسئول دفتر → نمای «مدیریت دفتر»،
// مجری/رونوشت → نمای «مدیر اجرایی». اکشن‌های چرخه با همان قواعد سرور نمایش
// داده می‌شوند تا UI و کنترل دسترسی سرور هم‌خوان باشند.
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
  Pencil,
  Send,
  StickyNote,
  Timer,
} from "lucide-react";
import { toast } from "sonner";
import { useApp } from "@/lib/store";
import { useMe } from "@/hooks/use-people";
import { ASSIGNMENT_STATUS_LABEL, DOC_TYPE_LABEL, type Assignment } from "@/lib/types";
import { fetchAssignmentDetail } from "@/lib/endpoints";
import { DOC_FIELD, IMPORTANCE_STYLE, REFRESH_INTERVAL_NORMAL, MINUTES_PER_DAY } from "@/lib/constants";
import { addDaysKey, dateToKey, diffDaysKeys, fmtJDate } from "@/lib/jalali";
import { fmtTime, toFa } from "@/lib/format";
import { useLiveDate } from "@/hooks/use-live-date";
import { usePersonLookup } from "@/hooks/use-people";
import { Avatar } from "@/components/app/Avatar";
import { JalaliDatePicker, Sheet } from "@/components/app/Pickers";
import { deadlineChipClass, deadlineInfo } from "@/lib/deadlines";
import { jD } from "@/lib/persian";
import { ReopenButton } from "@/components/shared/ReopenButton";
import { ProgressRing } from "@/components/shared/ProgressRing";
import { MemoPlanSection } from "@/components/assignments/MemoPlanSection";
import { AttachmentsSection, FollowUpsSection } from "./AssignmentExtras";
import { CircularRecipientsSection } from "./CircularRecipientsSection";
import { AssignmentTimeline } from "./AssignmentTimeline";

function MetaRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3 border-b border-cborder/60 py-2 last:border-b-0">
      <span className="shrink-0 text-[13px] text-cmuted">{label}</span>
      {/* RTL: تراز پیش‌فرض (راست) — بدون text-left تا متن چندخطی فارسی درست بپیچد */}
      <span className="text-[14.5px] font-semibold">{children}</span>
    </div>
  );
}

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

function DetailView({
  a,
  now,
  onDone,
  onEditAssignment,
}: {
  a: Assignment;
  now: Date;
  onDone: () => void;
  /** ویرایش اصل تکلیف — دارندهٔ assignments.update (نمای دفتر) */
  onEditAssignment?: (id: string) => void;
}) {
  const updateAssignmentProgress = useApp((s) => s.updateAssignmentProgress);
  const personById = usePersonLookup();
  const requestExtension = useApp((s) => s.requestExtension);
  const resolveExtension = useApp((s) => s.resolveExtension);
  const submitClosure = useApp((s) => s.submitClosure);
  const resolveClosure = useApp((s) => s.resolveClosure);
  const terminateAssignment = useApp((s) => s.terminateAssignment);
  const reopenAssignment = useApp((s) => s.reopenAssignment);
  const sendReminder = useApp((s) => s.sendReminder);

  const imp = IMPORTANCE_STYLE[a.importance];
  // مجریان چندگانه — نام زمان ثبت برای مجری حذف‌شده هم حفظ می‌شود
  const executorIds = a.mainDgIds?.length ? a.mainDgIds : [a.mainDgId];
  const executors = executorIds.map((id, i) => {
    const p = personById(id);
    const stored = a.mainDgNames?.[i] ?? (i === 0 ? a.mainDgName : null);
    return p.name === id && stored ? { ...p, name: stored } : p;
  });
  const dl = deadlineInfo(a, now);

  // تصمیم نمایش اکشن‌ها فقط از allowed_actions سرور (فاز ۳) — رشتهٔ نقش منبع نیست
  const me = useMe();
  const actions = a.actions;
  // نمای مدیریت دفتر = مجوز ویرایش اصل تکلیف (assignments.update) — مدیرکل همیشه false
  const isDecisionMaker = actions?.canUpdate ?? false;
  // تصمیم تمدید فقط با مجوز extensions.approve (معاون)
  const isExtensionDecider = actions?.canDecideExtension ?? false;
  // «مجری» حق ثبت پاسخ دارد؛ رونوشت فقط مشاهده می‌کند — مجوز responses.create هم شرط است
  const isMainActor = !!me && executorIds.includes(me.id);
  const isActor = (actions?.canRespond ?? false) && isMainActor;
  // نمای «مدیریت دفتر» برای دارندهٔ مجوز ویرایش، نمای «مدیر اجرایی» برای مجری مجاز.
  // رونوشت و ناظر هیچ بخش اقدامی نمی‌بینند — مطابق کنترل دسترسی سرور.
  const role: "office" | "dg" | null = isDecisionMaker ? "office" : isActor ? "dg" : null;

  // اسلایدر پیشرفت + خلاصه اقدام — همگام با استور (الگوی رسمی ری‌اکت: تنظیم state هنگام رندر)
  const [slider, setSlider] = useState(a.progress);
  const [lastActionDraft, setLastActionDraft] = useState(a.lastAction);
  const [synced, setSynced] = useState(() => ({ progress: a.progress, lastAction: a.lastAction }));
  if (synced.progress !== a.progress) {
    setSynced((s) => ({ ...s, progress: a.progress }));
    setSlider(a.progress);
  }
  if (synced.lastAction !== a.lastAction) {
    setSynced((s) => ({ ...s, lastAction: a.lastAction }));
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
    diffDaysKeys(a.deadlineDateKey, dateToKey(now)) * MINUTES_PER_DAY + (a.deadlineMin - (now.getHours() * 60 + now.getMinutes()));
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
        <h1 className="text-[17px] font-extrabold">شناسنامه تکلیف</h1>
      </header>

      <div className="slim-scroll min-h-0 flex-1 space-y-3 overflow-y-auto px-4 pb-10 pt-3">
        {/* نمایش نقش واقعی کاربر — تعیین‌کنندهٔ بخش‌های قابل اقدام */}
        <div className="flex items-center gap-2">
          <span className="text-[12px] text-cmuted">نقش شما:</span>
          <span className="rounded-full border border-cprimary bg-cprimary-soft px-2.5 py-1 text-[12px] font-bold text-cprimary">
            {isDecisionMaker ? "مدیریت دفتر" : isActor ? "مدیر اجرایی" : "ناظر"}
          </span>
        </div>

        {/* عنوان و وضعیت */}
        <section className="glass-card px-4 py-3.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <span
              className="rounded-full px-2 py-0.5 text-[11.5px] font-bold"
              style={{ background: imp.soft, color: imp.color }}
            >
              {imp.label}
            </span>
            <span className="rounded-full border border-cborder bg-ccard2 px-2 py-0.5 text-[11.5px] font-bold text-csoft">
              {DOC_TYPE_LABEL[a.docType]}
            </span>
            <span
              className={
                "rounded-full px-2 py-0.5 text-[11.5px] font-bold " +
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
          <h2 className="mt-2 text-[18px] font-extrabold leading-7">{a.title}</h2>
          <div className="num mt-1 flex items-center gap-1.5 text-[12.5px] text-cmuted">
            <StickyNote size={12} />
            {a.docType === "verbal"
              ? `دستور شفاهی${a.orderMin != null ? ` — ساعت ${fmtTime(a.orderMin)}` : ""}`
              : `${DOC_FIELD[a.docType].numLabel}: ${a.letterNo}`}
          </div>
          {a.docContext && (
            <div className="flex items-center gap-1.5 text-[12.5px] text-cmuted">
              {DOC_FIELD[a.docType].ctxLabel}: {a.docContext}
            </div>
          )}
        </section>

        {/* شمارشگر معکوس مهلت / اطلاعات خاتمه */}
        {a.status !== "archived" ? (
          <div
            className={
              "flex items-center gap-2.5 rounded-2xl border p-3 " +
              (late
                ? "border-cdanger text-cdanger"
                : soon
                  ? "border-cwarn/40 text-cwarn"
                  : "border-csuccess/40 text-csuccess")
            }
            role="status"
          >
            <Timer size={18} className="shrink-0" aria-hidden />
            <span className="num text-[14.5px] font-extrabold">{bannerText}</span>
          </div>
        ) : (
          <div className="flex items-center gap-2.5 rounded-2xl border border-cborder bg-ccard2 p-3" role="status">
            <Archive size={16} className="shrink-0 text-cmuted" aria-hidden />
            <span className="num text-[13.5px] font-bold text-cmuted">
              خاتمه‌یافته و بایگانی‌شده{a.closedDateKey ? ` — ${fmtJDate(a.closedDateKey)}` : ""}
            </span>
          </div>
        )}

        {/* مشخصات */}
        <section className="glass-card px-4 py-2.5">
          <MetaRow label={DOC_FIELD[a.docType].dateLabel}>
            <span className="num">{fmtJDate(a.regDateKey)}</span>
          </MetaRow>
          <MetaRow label="ثبت‌کننده">
            <span className="text-[13.5px]">
              {a.createdByName ?? "—"}
              {a.createdByRole ? ` · ${a.createdByRole}` : ""}
            </span>
          </MetaRow>
          <MetaRow label="زمان ثبت">
            <span className="num text-[13.5px]">
              {fmtJDate(dateToKey(new Date(a.createdAt)))} — {fmtTime(new Date(a.createdAt).getHours() * 60 + new Date(a.createdAt).getMinutes())}
            </span>
          </MetaRow>
          <MetaRow label={executors.length > 1 ? "مجریان (پاسخگو)" : "مجری (پاسخگو)"}>
            <span className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
              {executors.map((p) => (
                <span key={p.id} className="flex items-center gap-1.5">
                  <Avatar name={p.name} color={p.color} src={p.photo} size={22} />
                  {p.name}
                </span>
              ))}
            </span>
          </MetaRow>
          <MetaRow label="ادارات کل همکار">
            {a.ccDgIds.length > 0 ? (
              <span className="text-[13.5px]">
                {a.ccDgIds
                  .map((id, i) => {
                    const p = personById(id);
                    return p.name === id ? a.ccDgNames?.[i] ?? id : p.name;
                  })
                  .join("، ")}
              </span>
            ) : (
              <span className="text-cmuted">ندارد</span>
            )}
          </MetaRow>
          <MetaRow label="مهلت اقدام">
            <span className={"num rounded-full px-2 py-0.5 text-[12px] font-bold " + deadlineChipClass(dl.tone)}>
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
          <label className="mb-2 flex items-center gap-2 text-[14.5px] font-bold">
            <ListChecks size={15} className="text-cprimary" />
            شرح اقدام مورد انتظار معاونت
          </label>
          <p className="whitespace-pre-line text-[14.5px] leading-6 text-csoft">{a.expectedAction}</p>
        </section>

        {/* پیشرفت جاری و آخرین اقدام ثبت‌شده — پیشرفت به‌صورت حلقهٔ دایره‌ای */}
        <section className="glass-card px-4 py-3.5">
          <div className="mb-2 flex items-center gap-2">
            <span className="flex items-center gap-2 text-[14.5px] font-bold">
              <CalendarDays size={15} className="text-cprimary" />
              پیشرفت ثبت‌شده
            </span>
          </div>
          <div className="flex items-center gap-3.5">
            <ProgressRing value={a.progress} size={78} stroke={8} />
            <div className="min-w-0 flex-1">
              <div className="rounded-xl border border-cborder bg-ccard2 px-3.5 py-2.5">
                <span className="text-[12px] text-cmuted">آخرین اقدام ثبت‌شده</span>
                <p className="mt-0.5 text-[14px] font-semibold leading-5">{a.lastAction}</p>
              </div>
              {a.defectNote && (
                <div className="mt-2 rounded-xl border border-cdanger/30 bg-cdanger/10 px-3.5 py-2.5">
                  <span className="text-[12px] font-bold text-cdanger">نقص اعلام‌شده در رد اختتام</span>
                  <p className="mt-0.5 text-[14px] font-semibold leading-5 text-cdanger">{a.defectNote}</p>
                </div>
              )}
            </div>
          </div>
        </section>

        {/* مخاطبان ابلاغیه — رؤیت و اقدام هر نفر جدا (فقط برای docType=memo) */}
        {a.docType === "memo" && <CircularRecipientsSection a={a} />}

        {/* طرح و مراحل ابلاغیه — فازبندی قابل نگارش توسط هر مدیرکل مجری (و دفتر) */}
        {a.docType === "memo" && (
          <MemoPlanSection a={a} canWrite={role === "dg" || (actions?.canUpdate ?? false)} />
        )}

        {/* مستندات و پیگیری‌ها — فقط برای ذی‌نفعان تکلیف (سرور هم همین را اعمال می‌کند) */}
        {role !== null && (
          <>
            {/* ویرایش مستندات = مجوز assignments.update (گیت سرور پیوست‌ها) */}
            <AttachmentsSection assignmentId={a.id} canEdit={actions?.canUpdate ?? false} />
            <FollowUpsSection assignmentId={a.id} canWrite={actions?.canUpdate ?? false} />
          </>
        )}

        {/* ============ بخش مدیر اجرایی (نمای مدیرکل) ============ */}
        {role === "dg" && (
          <section>
            <h3 className="mb-2 mt-1 text-xs font-bold text-cmuted">بخش مدیر اجرایی</h3>
            <div className="space-y-3">
              {/* کنترل درصد پیشرفت */}
              <div className="rounded-2xl border border-cborder bg-ccard2 p-4">
                <div className="num text-center text-[27px] font-extrabold leading-none text-ctext">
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
                <div className="num mt-1 flex justify-between text-[11px] text-cmuted">
                  <span>٪۰</span>
                  <span>٪۱۰۰</span>
                </div>
                <div className="mt-2.5 flex justify-center">
                  <button
                    onClick={submitProgress}
                    disabled={!canEditProgress}
                    className="rounded-lg bg-cprimary-soft px-3 py-1.5 text-[13.5px] font-extrabold text-cprimary transition-transform active:scale-95 disabled:opacity-50"
                  >
                    ثبت پیشرفت
                  </button>
                </div>
              </div>

              {/* خلاصه آخرین اقدام */}
              <div>
                <label className="mb-1.5 block text-[13.5px] font-bold text-csoft">
                  خلاصه آخرین اقدام انجام‌شده:
                </label>
                <textarea
                  value={lastActionDraft}
                  onChange={(e) => setLastActionDraft(e.target.value)}
                  disabled={!canEditProgress}
                  className="min-h-20 w-full resize-none rounded-xl border border-cborder bg-ccard2 px-3.5 py-3 text-[14.5px] leading-6 outline-none transition-colors placeholder:text-cmuted focus:border-cprimary/60 disabled:opacity-60"
                  placeholder="خلاصه اقدام انجام‌شده را ثبت کنید..."
                />
              </div>

              {/* اعلان انتظار بررسی تمدید */}
              {a.status === "awaiting_ext" && (
                <div className="rounded-xl border border-cwarn/40 bg-cwarn/10 px-3.5 py-2.5 text-[13.5px] font-bold text-cwarn">
                  درخواست تمدید شما در انتظار بررسی است
                </div>
              )}

              {/* درخواست تمدید مهلت — مجوز extensions.request (مجری یا دفتر) */}
              {(actions?.canRequestExtension ?? false) && (
                <button
                  onClick={openExtSheet}
                  disabled={a.status === "awaiting_ext" || a.status === "archived"}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-cwarn py-3 text-[15px] font-extrabold text-white transition-transform active:scale-[0.98] disabled:opacity-50"
                >
                  <CalendarClock size={16} aria-hidden />
                  درخواست تمدید مهلت
                </button>
              )}

              {/* اعلام پایان و ارسال جهت تایید اختتام */}
              <button
                onClick={declareEnd}
                disabled={!canDeclareEnd}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-csuccess py-3 text-[15px] font-extrabold text-white transition-transform active:scale-[0.98] disabled:opacity-50"
              >
                <Hourglass size={16} aria-hidden />
                اعلام پایان اقدام و ارسال جهت تایید اختتام
              </button>
              {!canDeclareEnd && (
                <p className="-mt-1.5 text-center text-[12px] text-cmuted">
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
              {/* ویرایش اصل تکلیف — همان فرم بازطراحی‌شدهٔ ثبت با مقداردهی از تکلیف موجود */}
              {isDecisionMaker && onEditAssignment && (
                <button
                  onClick={() => onEditAssignment(a.id)}
                  className="flex w-full items-center justify-center gap-2 rounded-xl border border-cprimary/50 bg-cprimary-soft py-2.5 text-[14.5px] font-extrabold text-cprimary transition-transform active:scale-[0.98]"
                >
                  <Pencil size={15} aria-hidden />
                  ویرایش تکلیف با فرم ثبت
                </button>
              )}

              {/* تذکر فوری به مدیرکل */}
              <div className="rounded-2xl border border-cborder bg-ccard2 p-3.5">
                <button
                  onClick={() => {
                    sendReminder(a.id);
                    toast.success("تذکر فوری برای مدیرکل ارسال شد");
                  }}
                  disabled={a.status !== "active"}
                  className="flex w-full items-center justify-center gap-2 rounded-xl border border-cdanger/50 py-2.5 text-[14.5px] font-extrabold text-cdanger transition-transform active:scale-[0.98] disabled:opacity-50"
                >
                  <Send size={15} className="-scale-x-100" aria-hidden />
                  ارسال تذکر فوری به مدیرکل
                </button>
                <p className="num mt-1.5 text-center text-[12.5px] text-cmuted">
                  تذکرهای ارسال‌شده: {toFa(a.remindersSent)}
                </p>
              </div>

              {/* کارت درخواست تمدید در انتظار تصمیم */}
              {a.status === "awaiting_ext" && a.extRequest && (
                <div className="rounded-2xl border border-cwarn/40 bg-cwarn/10 p-3.5">
                  <p className="text-[14px] font-extrabold text-cwarn">
              {isExtensionDecider ? "درخواست تمدید مهلت مدیرکل مجری" : "درخواست تمدید در انتظار تصمیم معاون"}
            </p>
                  <div className="mt-2 space-y-1 text-[13px] text-csoft">
                    <p>
                      درخواست‌کننده: <span className="font-semibold">{executors[0]?.name ?? "—"}</span>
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
                  {isExtensionDecider ? (
                    <div className="mt-3 flex items-center gap-2">
                      <button
                        onClick={approveExt}
                        className="flex-1 rounded-xl bg-csuccess py-2.5 text-[14px] font-extrabold text-white transition-transform active:scale-[0.97]"
                      >
                        تایید تمدید
                      </button>
                      <button
                        onClick={rejectExt}
                        className="rounded-xl border border-cdanger px-5 py-2.5 text-[14px] font-extrabold text-cdanger transition-transform active:scale-[0.97]"
                      >
                        رد
                      </button>
                    </div>
                  ) : (
                    <p className="mt-3 rounded-xl border border-cborder bg-ccard2 px-3 py-2 text-[12.5px] text-cmuted">
                      تصمیم دربارهٔ تمدید فقط با معاون است؛ این درخواست برای پیگیری به ایشان ارجاع داده شده است.
                    </p>
                  )}
                </div>
              )}

              {/* ردیف تصمیم اختتام */}
              {a.status === "awaiting_closure" && (
                <div className="flex items-center gap-2">
                  <button
                    onClick={approveClosure}
                    className="flex-1 rounded-xl bg-csuccess py-3 text-[14.5px] font-extrabold text-white transition-transform active:scale-[0.98]"
                  >
                    تایید و بایگانی نهایی
                  </button>
                  <button
                    onClick={() => {
                      setDefectNote("");
                      setDefectOpen(true);
                    }}
                    className="rounded-xl border border-cdanger px-4 py-3 text-[13.5px] font-extrabold text-cdanger transition-transform active:scale-[0.98]"
                  >
                    رد و بازگشت به چرخه
                  </button>
                </div>
              )}

              {/* خاتمه و بایگانی مستقیم توسط دفتر */}
              <button
                onClick={terminate}
                disabled={a.status === "archived"}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-cprimary py-3 text-[15px] font-extrabold text-white transition-transform active:scale-[0.98] disabled:opacity-50"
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

        {/* سوابق تغییرات — خط زمانی audit trail؛ برای همهٔ نقش‌ها زیر بخش‌های اقدامی.
            سرور رویدادهای مجاز هر نقش را فیلتر می‌کند؛ پاسخ خالی/بدون events → حالت خالی.
            refreshKey = updatedAt تکلیف: پس از هر موفقیّتِ اکشن‌ها سابقه خودکار تازه می‌شود. */}
        <AssignmentTimeline assignmentId={a.id} refreshKey={a.updatedAt} />
      </div>

      {/* ============ برگه‌ها ============ */}

      {/* شیت درخواست تمدید مهلت (نمای مدیرکل) */}
      <Sheet open={extOpen} onClose={() => setExtOpen(false)} title="درخواست تمدید مهلت">
        <button
          onClick={() => setPickExtDate(true)}
          className="flex w-full items-center justify-between rounded-xl border border-cborder bg-ccard2 px-4 py-3 text-[14.5px] font-semibold"
        >
          <span className="text-cmuted">مهلت جدید:</span>
          <span className="num font-bold text-cprimary">{jD(extDateKey)}</span>
        </button>
        <textarea
          value={extReason}
          onChange={(e) => setExtReason(e.target.value)}
          className="mt-3 min-h-20 w-full resize-none rounded-xl border border-cborder bg-ccard2 px-3.5 py-3 text-[14.5px] leading-6 outline-none transition-colors placeholder:text-cmuted focus:border-cprimary/60"
          placeholder="دلیل درخواست تمدید مهلت (ضروری)..."
          aria-label="دلیل درخواست تمدید"
        />
        <button
          onClick={submitExtRequest}
          className="mt-3 w-full rounded-xl bg-cprimary py-3 text-[15px] font-extrabold text-white transition-transform active:scale-[0.98]"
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


