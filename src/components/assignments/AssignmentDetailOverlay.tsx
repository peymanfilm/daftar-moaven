"use client";

// شناسنامه تکلیف و کنترل درصد — اورلی تمام‌صفحه (صفحه ۱۱ طرح، فاز ۲)
// نمایش بر اساس نقش واقعی کاربر: رئیس/مسئول دفتر → نمای «مدیریت دفتر»،
// مجری/رونوشت → نمای «مدیر اجرایی». اکشن‌های چرخه با همان قواعد سرور نمایش
// داده می‌شوند تا UI و کنترل دسترسی سرور هم‌خوان باشند.
// همهٔ تغییرات استور-محور است و رابط بلافاصله منعکس می‌شود

import { useRef, useState } from "react";
import {
  Archive,
  ArrowLeft,
  CalendarClock,
  CalendarDays,
  Check,
  FileText,
  ChevronRight,
  Hourglass,
  ListChecks,
  Send,
  StickyNote,
  Timer,
} from "lucide-react";
import { toast } from "sonner";
import { useApp } from "@/lib/store";
<<<<<<< HEAD
import { useMe } from "@/hooks/use-people";
import { ASSIGNMENT_STATUS_LABEL, DOC_TYPE_LABEL, type Assignment } from "@/lib/types";
import { DOC_FIELD, IMPORTANCE_STYLE, REFRESH_INTERVAL_NORMAL, MINUTES_PER_DAY } from "@/lib/constants";
=======
import {
  ASSIGNMENT_STATUS_LABEL,
  CIRCULAR_ACK_LABEL,
  CIRCULAR_STATUS_LABEL,
  CORR_KIND_LABEL,
  CORR_REPLY_LABEL,
  DOC_TYPE_LABEL,
  type Assignment,
} from "@/lib/types";
import {
  circularAckCounts,
  circularProgressFromRecipients,
  circularStatusOf,
  verbalStateOf,
} from "@/lib/assignment-query";
import { IMPORTANCE_STYLE } from "@/lib/constants";
import { corrReplyLabel, corrReplyStateOf } from "@/lib/assignment-query";
>>>>>>> 01eeb77 (مرحله ۱۰: کنترل یکپارچه و رفع اشکالات — اصلاح برند از «کارساز» به «دفتر معاونت»، حذف ورود بیومتریک، به‌روزرسانی PROJECT_STATUS)
import { addDaysKey, dateToKey, diffDaysKeys, fmtJDate } from "@/lib/jalali";
import { fmtTime, toFa } from "@/lib/format";
import { useLiveDate } from "@/hooks/use-live-date";
import { usePersonLookup } from "@/hooks/use-people";
import { Avatar } from "@/components/app/Avatar";
import { JalaliDatePicker, Sheet } from "@/components/app/Pickers";
import { deadlineChipClass, deadlineInfo } from "@/lib/deadlines";
import { jD } from "@/lib/persian";
import { ReopenButton } from "@/components/shared/ReopenButton";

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
  const now = useLiveDate(REFRESH_INTERVAL_NORMAL);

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
  const personById = usePersonLookup();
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

  // نقش واقعی کاربر — منبع تصمیم برای نمایش اکشن‌ها (هم‌خوان با سرور)
  const me = useMe();
  const isDecisionMaker = me?.userRole === "boss" || me?.userRole === "secretary";
  // «مجری» = مدیرکل پاسخگو، «رونوشت» = هر کاربری که در فهرست cc است
  const isActor = !!me && (a.mainDgId === me.id || a.ccDgIds.includes(me.id));
  // نمای «مدیریت دفتر» برای رئیس/مسئول دفتر، نمای «مدیر اجرایی» برای مجری/رونوشت.
  // کاربر نامرتبط (ناظر) هیچ بخش اقدامی نمی‌بیند — مطابق کنترل دسترسی سرور.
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

<<<<<<< HEAD
=======
  // فرم پیوست/مستند مرجع (مرحله ۴) — فقط در نمای مسئول دفتر (کنترل دسترسی)
  // وظیفهٔ ابلاغیه
  const acknowledgeCircular = useApp((s) => s.acknowledgeCircular);
  const [myPersonId] = useState<string>("dg"); // کاربر فعلی برای DEMO
  const [attOpen, setAttOpen] = useState(false);
  const [attKind, setAttKind] = useState<AttachmentKind>("reference");
  const [attTitle, setAttTitle] = useState("");
  const [attValue, setAttValue] = useState("");
  const [attNote, setAttNote] = useState("");

  const submitAttachment = () => {
    const title = attTitle.trim();
    const value = attValue.trim();
    if (!title || !value) {
      toast.error("عنوان و مقدار مستند را وارد کنید");
      return;
    }
    if (attKind === "link" && !/^(https?:\/\/|\/?)/i.test(value)) {
      toast.error("آدرس لینک معتبر وارد کنید");
      return;
    }
    addAssignmentAttachment(a.id, {
      title,
      kind: attKind,
      ...(attKind === "link" ? { url: value } : { refNo: value }),
      note: attNote.trim() || undefined,
    });
    toast.success("مستند به پرونده اضافه شد");
    setAttTitle("");
    setAttValue("");
    setAttNote("");
  };

  const submitRemoveAttachment = (attId: string, title: string) => {
    removeAssignmentAttachment(a.id, attId);
    toast.info(`مستند «${title}» حذف شد`);
  };

>>>>>>> 01eeb77 (مرحله ۱۰: کنترل یکپارچه و رفع اشکالات — اصلاح برند از «کارساز» به «دفتر معاونت»، حذف ورود بیومتریک، به‌روزرسانی PROJECT_STATUS)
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
        <h1 className="text-[15px] font-extrabold">شناسنامه تکلیف</h1>
      </header>

      <div className="slim-scroll min-h-0 flex-1 space-y-3 overflow-y-auto px-4 pb-10 pt-3">
        {/* نمایش نقش واقعی کاربر — تعیین‌کنندهٔ بخش‌های قابل اقدام */}
        <div className="flex items-center gap-2">
          <span className="text-[10px] text-cmuted">نقش شما:</span>
          <span className="rounded-full border border-cprimary bg-cprimary-soft px-2.5 py-1 text-[10px] font-bold text-cprimary">
            {isDecisionMaker ? "مدیریت دفتر" : isActor ? "مدیر اجرایی" : "ناظر"}
          </span>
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
            {a.docType === "verbal"
              ? `دستور شفاهی${a.orderMin != null ? ` — ساعت ${fmtTime(a.orderMin)}` : ""}`
              : `${DOC_FIELD[a.docType].numLabel}: ${a.letterNo}`}
          </div>
          {a.docContext && (
            <div className="flex items-center gap-1.5 text-[10.5px] text-cmuted">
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
          <MetaRow label={DOC_FIELD[a.docType].dateLabel}>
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

<<<<<<< HEAD
=======
        {/* ---------- پیوست و مستندات (مرحله ۴) — کنترل دسترسی: فقط در نمای مسئول دفتر قابل ویرایش ---------- */}
        {role === "office" && (
          <section className="glass-card px-4 py-3.5">
            <div className="mb-2 flex items-center justify-between">
              <span className="flex items-center gap-2 text-[12.5px] font-bold">
                <Paperclip size={15} className="text-cprimary" />
                پیوست و مستندات
              </span>
              <button
                onClick={() => setAttOpen((v) => !v)}
                className="flex items-center gap-1 rounded-lg bg-cprimary-soft px-2.5 py-1.5 text-[11px] font-extrabold text-cprimary transition-transform active:scale-95"
                aria-expanded={attOpen}
              >
                {attOpen ? <X size={13} /> : <Plus size={13} />}
                {attOpen ? "انصراف" : "افزودن"}
              </button>
            </div>

            {/* فرم افزودن مستند مرجع/لینک — آپلود فایل به‌خاطر نبود زیرساخت سرور انجام نمی‌شود */}
            {attOpen && (
              <div className="mb-3 space-y-2 rounded-xl border border-cborder bg-ccard2 p-3">
                <div className="flex items-center gap-2">
                  <select
                    value={attKind}
                    onChange={(e) => setAttKind(e.target.value as AttachmentKind)}
                    className="shrink-0 rounded-lg border border-cborder bg-ccard px-2 py-2 text-[11px] font-bold text-csoft outline-none"
                    aria-label="نوع مستند"
                  >
                    <option value="reference">ارجا به سند</option>
                    <option value="link">لینک</option>
                  </select>
                  <input
                    value={attTitle}
                    onChange={(e) => setAttTitle(e.target.value)}
                    className="min-w-0 flex-1 rounded-lg border border-cborder bg-ccard px-3 py-2 text-[12px] outline-none placeholder:text-cmuted"
                    placeholder="عنوان مدرک..."
                    aria-label="عنوان مستند"
                  />
                </div>
                <input
                  dir={attKind === "link" ? "ltr" : "rtl"}
                  value={attValue}
                  onChange={(e) => setAttValue(e.target.value)}
                  className="w-full rounded-lg border border-cborder bg-ccard px-3 py-2 text-[12px] outline-none placeholder:text-cmuted"
                  placeholder={attKind === "link" ? "آدرس لینک..." : "شماره یا اشارهٔ حاکم سند..."}
                  aria-label={attKind === "link" ? "آدرس لینک" : "مرجع مستند"}
                />
                <input
                  value={attNote}
                  onChange={(e) => setAttNote(e.target.value)}
                  className="w-full rounded-lg border border-cborder bg-ccard px-3 py-2 text-[12px] outline-none placeholder:text-cmuted"
                  placeholder="توضیح (اختیاری)..."
                  aria-label="توضیح مستند"
                />
                <button
                  onClick={submitAttachment}
                  className="w-full rounded-lg bg-cprimary py-2 text-[12px] font-extrabold text-white transition-transform active:scale-[0.98]"
                >
                  افزودن به پرونده
                </button>
                <p className="text-[9.5px] leading-4 text-cmuted">
                  دسترسی: فقط ذینفعان تکلیف (مسئول دفتر، مجری اصلی و رونوشت‌ها). محتوای حساس در سیگناز وارد نشود.
                </p>
              </div>
            )}

            {(a.attachments ?? []).length === 0 ? (
              <p className="py-2 text-center text-[11px] font-bold text-cmuted">مستندی ثبت نشده است</p>
            ) : (
              <div className="space-y-2">
                {(a.attachments ?? []).map((att) => (
                  <div key={att.id} className="flex items-center gap-2 rounded-xl border border-cborder bg-ccard2 px-3 py-2">
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[12px] font-bold">{att.title}</span>
                      <span
                        className={"num block truncate text-[10px] " + (att.kind === "link" ? "text-cprimary" : "text-cmuted")}
                        dir={att.kind === "link" ? "ltr" : "rtl"}
                      >
                        {att.kind === "link" ? (att.url ?? "—") : (att.refNo ?? "ارجا")}
                        {att.note ? ` · ${att.note}` : ""}
                      </span>
                    </span>
                    <button
                      onClick={() => submitRemoveAttachment(att.id, att.title)}
                      className="shrink-0 text-cmuted transition-colors hover:text-cdanger"
                      aria-label={`حذف مستند ${att.title}`}
                    >
                      <X size={14} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        {/* ---------- بخش مصوبه (مرحله ۶) ---------- */}
        {a.docType === "council" && a.council && (
          <section className="glass-card px-4 py-3.5">
            <span className="mb-2 flex items-center gap-2 text-[12.5px] font-bold">
              <ListChecks size={15} className="text-cprimary" />
              مصوبه
            </span>
            <p className="rounded-xl border border-cborder bg-ccard2 px-3.5 py-2.5 text-[12.5px] leading-6">{a.council.text}</p>
            <div className="mt-2 space-y-0">
              <MetaRow label="مرجع تصویب">
                <span>{a.council.authority}</span>
              </MetaRow>
              <MetaRow label="تاریخ تصویب">
                <span className="num">{fmtJDate(a.council.adoptedDateKey)}</span>
              </MetaRow>
              <MetaRow label="جلسهٔ مرتبط">
                {linkedMeeting ? (
                  <span className="text-[11.5px]" title={fmtJDate(linkedMeeting.dateKey)}>
                    {linkedMeeting.title} — <span className="num">{fmtJDate(linkedMeeting.dateKey, { withYear: false })}</span>
                  </span>
                ) : (
                  <span className="text-cmuted">بدون پیوند با جلسه</span>
                )}
              </MetaRow>
              {a.status === "archived" && (
                <MetaRow label="تاریخ تکمیل">
                  <span className="num">{a.closedDateKey ? fmtJDate(a.closedDateKey) : "—"}</span>
                </MetaRow>
              )}
            </div>

            {/* مراحل اجرا — پیشرفت از نسبت مراحل هماهنگ می‌شود (منبع واحد: progress تکلیف) */}
            {(a.council.steps?.length ?? 0) > 0 && (
              <div className="mt-3">
                <span className="text-[11.5px] font-bold text-ctext">مراحل اجرای مصوبه</span>
                <div className="mt-1.5 space-y-1">
                  {a.council.steps!.map((st) => {
                    const editable = role === "office" && a.status !== "archived";
                    return (
                      <button
                        key={st.id}
                        onClick={() => editable && toggleCouncilStep(a.id, st.id)}
                        disabled={!editable}
                        className={
                          "flex w-full items-center gap-2 rounded-xl border px-3 py-2 text-right transition-colors " +
                          (st.done ? "border-csuccess/50 bg-csuccess/10" : "border-cborder bg-ccard2 ") +
                          (editable ? " active:scale-[0.99]" : " opacity-70")
                        }
                      >
                        <span
                          className={
                            "flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 " +
                            (st.done ? "border-csuccess bg-csuccess text-white" : "border-cmuted/40 text-transparent")
                          }
                        >
                          <Check size={12} />
                        </span>
                        <span className={"min-w-0 flex-1 truncate text-[12px] font-semibold " + (st.done ? "text-csuccess" : "")}>
                          {st.title}
                        </span>
                      </button>
                    );
                  })}
                </div>
                <p className="mt-1 text-[9.5px] text-cmuted">درصد پیشرفت از نسبت مراحل انجام‌شده محاسبه می‌شود؛ مستندات تحقق در بخش «پیوست و مستندات» ثبت می‌شود.</p>
              </div>
            )}

            {/* موانع اجرا — ثبت/ویرایش فقط نمای مسئول دفتر */}
            {role === "office" && a.status !== "archived" && (
              <div className="mt-3">
                <span className="text-[11.5px] font-bold text-ctext">موانع اجرا و توضیحات پیگیری</span>
                <div className="mt-1.5 flex items-start gap-2">
                  <textarea
                    value={councilObstaclesDraft}
                    onChange={(e) => setCouncilObstaclesDraft(e.target.value)}
                    className="min-h-16 w-full resize-none rounded-xl border border-cborder bg-ccard2 px-3 py-2 text-[12px] leading-6 outline-none placeholder:text-cmuted focus:border-cprimary/60"
                    placeholder="مانع، آب‌بندی یا توضیح پیگیری..."
                    aria-label="موانع اجرا"
                  />
                </div>
                <button
                  onClick={() => {
                    updateAssignment(a.id, { council: { ...a.council!, obstacles: councilObstaclesDraft.trim() || undefined } });
                    toast.success("توضیحات موانع ذخیره شد");
                  }}
                  className="mt-1.5 w-full rounded-lg bg-cprimary-soft py-2 text-[11.5px] font-extrabold text-cprimary transition-transform active:scale-[0.98]"
                >
                  ذخیرهٔ موانع
                </button>
              </div>
            )}
            {role !== "office" && a.council.obstacles && (
              <div className="mt-3 rounded-xl border border-cwarn/30 bg-cwarn/10 px-3.5 py-2.5">
                <span className="text-[10px] font-bold text-cwarn">موانع اجرای اعلام‌شده</span>
                <p className="mt-0.5 text-[12px] font-semibold leading-5 text-cwarn">{a.council.obstacles}</p>
              </div>
            )}

            {/* نتیجه نهایی — همراه خاتمه ثبت می‌شود؛ تاریخ تکمیل از چرخهٔ عمومی */}
            {role === "office" && a.status !== "archived" && (
              <div className="mt-3">
                <span className="text-[11.5px] font-bold text-ctext">نتیجهٔ نهایی (با اختتام ثبت تاریخ تکمیل)</span>
                <textarea
                  value={councilFinalDraft}
                  onChange={(e) => setCouncilFinalDraft(e.target.value)}
                  className="mt-1.5 min-h-14 w-full resize-none rounded-xl border border-cborder bg-ccard2 px-3 py-2 text-[12px] leading-6 outline-none placeholder:text-cmuted focus:border-cprimary/60"
                  placeholder="نتیجهٔ نهایی مصوبه برای بایگانی..."
                  aria-label="نتیجه نهایی"
                />
                <button
                  onClick={() => {
                    updateAssignment(a.id, { council: { ...a.council!, finalResult: councilFinalDraft.trim() || undefined } });
                    toast.success("نتیجهٔ نهایی ذخیره شد");
                  }}
                  className="mt-1.5 w-full rounded-lg bg-cprimary-soft py-2 text-[11.5px] font-extrabold text-cprimary transition-transform active:scale-[0.98]"
                >
                  ذخیرهٔ نتیجهٔ نهایی
                </button>
              </div>
            )}
            {a.council.finalResult && (
              <div className="mt-3 rounded-xl border border-csuccess/30 bg-csuccess/10 px-3.5 py-2.5">
                <span className="text-[10px] font-bold text-csuccess">نتیجه نهایی</span>
                <p className="mt-0.5 text-[12px] font-semibold leading-5 text-csuccess">{a.council.finalResult}</p>
              </div>
            )}
          </section>
        )}

        {/* ---------- بخش ابلاغیه (مرحله ۷) ---------- */}
        {a.docType === "circular" && a.circular && (
          <section className="glass-card px-4 py-3.5">
            <span className="mb-2 flex items-center gap-2 text-[12.5px] font-bold">
              <FileText size={15} className="text-cprimary" />
              ابلاغیه
            </span>
            <div className="rounded-xl border border-cborder bg-ccard2 px-3.5 py-2.5 text-[12.5px] leading-6">
              {a.circular.description}
            </div>
            <div className="mt-2 space-y-0">
              <MetaRow label="مرجع صادرکننده">
                <span>{a.circular.source}</span>
              </MetaRow>
              <MetaRow label="تاریخ ابلاغ">
                <span className="num">{fmtJDate(a.circular.publishDateKey)}</span>
              </MetaRow>
              <MetaRow label="وضعیت کلی">
                <span
                  className={
                    "rounded-full px-2.5 py-0.5 text-[10.5px] font-bold " +
                    (circularStatusOf(a, now) === "pending" ? "bg-cwarn/10 text-cwarn" : circularStatusOf(a, now) === "in_progress" ? "bg-cprimary-soft text-cprimary" : "bg-csuccess/10 text-csuccess")
                  }
                >
                  {CIRCULAR_STATUS_LABEL[circularStatusOf(a, now)]}
                </span>
              </MetaRow>
              {a.status === "archived" && a.circular.completionDateKey && (
                <MetaRow label="تاریخ تکمیل">
                  <span className="num">{fmtJDate(a.circular.completionDateKey)}</span>
                </MetaRow>
              )}
            </div>

            {/* مخاطبان و وضعیت رؤیت */}
            <div className="mt-3">
              <span className="text-[11.5px] font-bold text-ctext">مخاطبان و وضعیت رؤیت</span>
              <div className="mt-1.5 space-y-1.5">
                {a.circular.recipients.map((r, idx) => {
                  const p = personById(r.personId);
                  const isMyRecipient = r.personId === myPersonId;
                  return (
                    <div
                      key={idx}
                      className={
                        "flex items-center gap-2.5 rounded-xl border px-3 py-2 transition-colors " +
                        (isMyRecipient ? "border-cprimary/50 bg-cprimary-soft" : "border-cborder bg-ccard2")
                      }
                    >
                      <Avatar name={r.name ?? p.name} color={p.color} src={p.photo} size={22} />
                      <div className="min-w-0 flex-1">
                        <span className="block text-[11.5px] font-semibold">{r.name ?? p.name}</span>
                        <span className="block text-[10px] text-cmuted">{r.role ?? (r.personId ? p.role : "پیش‌فرض")}</span>
                      </div>
                      <span
                        className={
                          "rounded-full px-2.5 py-0.5 text-[9.5px] font-bold " +
                          (r.ackStatus === "acknowledged" ? "bg-emerald-600/10 text-emerald-500" : r.ackStatus === "declined" ? "bg-red-600/10 text-red-500" : "bg-cwarn/10 text-cwarn")
                        }
                      >
                        {CIRCULAR_ACK_LABEL[r.ackStatus]}
                      </span>
                      {isMyRecipient && role === "office" && a.status !== "archived" && r.ackStatus === "not_acknowledged" && (
                        <div className="flex gap-1.5">
                          <button
                            onClick={() => {
                              acknowledgeCircular(a.id, r.personId, "رؤیت شد");
                              toast.success("ابلاغیه رؤیت شد");
                            }}
                            className="rounded-lg bg-emerald-600 px-2.5 py-1 text-[9.5px] font-extrabold text-white transition-transform active:scale-95"
                          >
                            رؤیت
                          </button>
                          <button
                            onClick={() => {
                              acknowledgeCircular(a.id, r.personId, "رد شد");
                              toast.info("ابلاغیه رد شد");
                            }}
                            className="rounded-lg border border-red-600/60 px-2.5 py-1 text-[9.5px] font-extrabold text-red-500 transition-transform active:scale-95"
                          >
                            رد
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
              <p className="mt-1 text-[9.5px] text-cmuted">
                رؤیت و رد hanya dapat dilakukan oleh مخاطب خود (کاربر من)، و فقط در صورت визначити в діяльності.
              </p>
            </div>

            {/* پیش‌خوان مخاطبان — فقط نمای مسئول دفتر */}
            {role === "office" && a.status !== "archived" && (
              <div className="mt-3 rounded-xl border border-cborder bg-ccard2 px-3.5 py-2.5">
                <span className="text-[11px] font-bold text-ctext">نمایش مخاطبان (مسئول دفتر)</span>
                <div className="mt-1.5 text-[11px] text-cmuted">
                  {circularAckCounts(a).acknowledged} رؤیت‌شده،
                  {circularAckCounts(a).declined} رد‌شده،
                  {circularAckCounts(a).total - circularAckCounts(a).acknowledged - circularAckCounts(a).declined} در انتظار
                </div>
              </div>
            )}

            {/* نتیجه و مستندات اجرا */}
            {a.circular.result && (
              <div className="mt-3 rounded-xl border border-csuccess/30 bg-csuccess/10 px-3.5 py-2.5">
                <span className="text-[10px] font-bold text-csuccess">نتیجه و مستندات اجرا</span>
                <p className="mt-0.5 text-[12px] font-semibold leading-5 text-csuccess">{a.circular.result}</p>
              </div>
            )}
          </section>
        )}

        {/* ---------- بخش دستور شفاهی (مرحله ۸) ---------- */}
        {a.docType === "verbal" && a.verbal && (
          <section className="glass-card px-4 py-3.5">
            <span className="mb-2 flex items-center gap-2 text-[12.5px] font-bold">
              <FileText size={15} className="text-cprimary" />
              دستور شفاهی
            </span>
            <div className="rounded-xl border border-cborder bg-ccard2 px-3.5 py-2.5 text-[12.5px] leading-6">
              {a.expectedAction}
            </div>
            <div className="mt-2 space-y-0">
              <MetaRow label="صادرکننده">
                <span>{a.verbal.issuerLabel} {a.verbal.issuerPersonId ? ` — ${personById(a.verbal.issuerPersonId).name}` : ""}</span>
              </MetaRow>
              <MetaRow label="دریافت‌کننده">
                <span>{a.verbal.receiverLabel} {a.verbal.receiverPersonId ? ` — ${personById(a.verbal.receiverPersonId).name}` : ""}</span>
              </MetaRow>
              <MetaRow label="ثبت‌کننده">
                <span>{personById(a.verbal.registrantPersonId).name}</span>
              </MetaRow>
              <MetaRow label="تاریخ و ساعت صدور">
                <span className="num">{fmtJDate(a.verbal.issueDateKey)} ساعت {fmtTime(a.verbal.issueTime)}</span>
              </MetaRow>
              <MetaRow label="وضعیت">
                <span
                  className={
                    "rounded-full px-2.5 py-0.5 text-[10.5px] font-bold " +
                    (a.status === "archived" ? "bg-csuccess/10 text-csuccess" : verbalStateOf(a, now) === "late" ? "bg-cdanger/10 text-cdanger" : verbalStateOf(a, now) === "in_progress" ? "bg-cprimary-soft text-cprimary" : "bg-cwarn/10 text-cwarn")
                  }
                >
                  {a.status === "archived" ? "تکمیل‌شده" : verbalStateOf(a, now) === "late" ? "تأخیر" : verbalStateOf(a, now) === "in_progress" ? "در حال انجام" : "باز"}
                </span>
              </MetaRow>
              {a.status === "archived" && a.verbal.completionDateKey && (
                <MetaRow label="تاریخ تکمیل/تأیید نهایی">
                  <span className="num">{fmtJDate(a.verbal.completionDateKey)}</span>
                </MetaRow>
              )}
            </div>

            {/* نتیجه و مستندات اجرا */}
            {a.verbal.executionResult && (
              <div className="mt-3 rounded-xl border border-csuccess/30 bg-csuccess/10 px-3.5 py-2.5">
                <span className="text-[10px] font-bold text-csuccess">نتیجه و مستندات اجرا</span>
                <p className="mt-0.5 text-[12px] font-semibold leading-5 text-csuccess">{a.verbal.executionResult}</p>
              </div>
            )}
          </section>
        )}

        {/* ---------- تاریخچهٔ اقدامات و تغییرات مهم (مرحله ۴) ---------- */}
        <section className="glass-card px-4 py-3.5">
          <span className="mb-2 flex items-center gap-2 text-[12.5px] font-bold">
            <History size={15} className="text-cprimary" />
            تاریخچهٔ اقدامات
          </span>
          {(a.history ?? []).length === 0 ? (
            <p className="py-1.5 text-[11px] leading-5 text-cmuted">
              رویدادی در تاریخچه ثبت نشده{a.lastAction ? ` — آخرین اقدام ثبت‌شده در گذشته: «${a.lastAction}»` : ""}
            </p>
          ) : (
            <div className="space-y-0">
              {[...a.history!].reverse().map((h, idx, arr) => (
                <div key={h.id} className="border-b border-cborder/50 py-2 last:border-b-0">
                  <div className="flex items-center gap-1.5 text-[10px] text-cmuted">
                    <span className="num font-bold">
                      {fmtJDate(dateToKey(new Date(h.at)))} — {toFa(
                        `${new Date(h.at).getHours().toString().padStart(2, "0")}:${new Date(h.at).getMinutes().toString().padStart(2, "0")}`,
                      )}
                    </span>
                    {idx === arr.length - 1 && (
                      <span className="rounded-full bg-cprimary-soft px-1.5 py-0.5 text-[8.5px] font-bold text-cprimary">آخرین</span>
                    )}
                  </div>
                  <p className="mt-0.5 text-[12px] font-semibold leading-5">{h.text}</p>
                </div>
              ))}
            </div>
          )}
        </section>

>>>>>>> 01eeb77 (مرحله ۱۰: کنترل یکپارچه و رفع اشکالات — اصلاح برند از «کارساز» به «دفتر معاونت»، حذف ورود بیومتریک، به‌روزرسانی PROJECT_STATUS)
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
                <div className="rounded-xl border border-cwarn/40 bg-cwarn/10 px-3.5 py-2.5 text-[11.5px] font-bold text-cwarn">
                  درخواست تمدید شما در انتظار بررسی است
                </div>
              )}

              {/* درخواست تمدید مهلت */}
              <button
                onClick={openExtSheet}
                disabled={a.status === "awaiting_ext" || a.status === "archived"}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-cwarn py-3 text-[13px] font-extrabold text-white transition-transform active:scale-[0.98] disabled:opacity-50"
              >
                <CalendarClock size={16} aria-hidden />
                درخواست تمدید مهلت
              </button>

              {/* اعلام پایان و ارسال جهت تایید اختتام */}
              <button
                onClick={declareEnd}
                disabled={!canDeclareEnd}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-csuccess py-3 text-[13px] font-extrabold text-white transition-transform active:scale-[0.98] disabled:opacity-50"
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
                <div className="rounded-2xl border border-cwarn/40 bg-cwarn/10 p-3.5">
                  <p className="text-[12px] font-extrabold text-cwarn">درخواست تمدید مهلت مدیرکل مجری</p>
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
                      className="flex-1 rounded-xl bg-csuccess py-2.5 text-[12px] font-extrabold text-white transition-transform active:scale-[0.97]"
                    >
                      تایید تمدید
                    </button>
                    <button
                      onClick={rejectExt}
                      className="rounded-xl border border-cdanger px-5 py-2.5 text-[12px] font-extrabold text-cdanger transition-transform active:scale-[0.97]"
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
                    className="flex-1 rounded-xl bg-csuccess py-3 text-[12.5px] font-extrabold text-white transition-transform active:scale-[0.98]"
                  >
                    تایید و بایگانی نهایی
                  </button>
                  <button
                    onClick={() => {
                      setDefectNote("");
                      setDefectOpen(true);
                    }}
                    className="rounded-xl border border-cdanger px-4 py-3 text-[11.5px] font-extrabold text-cdanger transition-transform active:scale-[0.98]"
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


