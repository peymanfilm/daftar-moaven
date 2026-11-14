"use client";

// مودال «تکلیف جدید» — بازطراحی‌شده با اسکیل UI UX Pro Max (فرم/مودال، گروه‌بندی، دسترس‌پذیری):
// - «مجری و رونوشت» در یک بخش مشترک: برای هر اداره کل (و دفتر) نقش «مجری» یا «رونوشت» انتخاب می‌شود
//   • چندمجری مجاز است (حتی همهٔ ادارات کل) و «دفتر» هم می‌تواند مجری باشد — کنترل سروری هم دارد
// - مهلت اقدام و موعد پیگیری یک باکس کاری‌اند: گزینه‌های سریع (بر مبنای امروز) بالای تاریخ و
//   با انتخاب هر گزینه، تاریخ مهلت خودکار جابه‌جا می‌شود؛ موعد پیگیری همان تاریخ مهلت است
// - شمارهٔ نامه و تاریخ وصول کنار هم با قالب کامل «روز هفته + روز + ماه + سال»
// - شرح اقدام چندخطی (textarea) و خطاهای درون‌خطی زیر هر فیلد (role=alert + aria-describedby)
// قواعد طراحی مطابق AGENTS.md: تخت، بدون گرادیان/سایه، رنگ فقط از توکن‌ها، RTL، وزیرمتن

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { CalendarDays, FileText, Megaphone, MessageSquareText, Stamp } from "lucide-react";
import { createAssignment, fetchSettings } from "@/lib/admin-api";
import { errorMessage } from "@/lib/api";
import { DOC_TYPE_LABEL, IMPORTANCE_LABEL, type DocType, type Importance } from "@/lib/types";
import { DOC_FIELD } from "@/lib/constants";
import { addDaysKey, addMonthsKey, dateToKey, fmtJDate, fmtJFull } from "@/lib/jalali";
import { toFa } from "@/lib/format";
import { JalaliDatePicker } from "@/components/app/Pickers";
import { Avatar } from "@/components/app/Avatar";
import type { ServerUser } from "@/lib/endpoints";
import {
  AdminButton,
  AdminDialog,
  AdminInput,
  AdminTextarea,
  Field,
  inputClass,
} from "../ui";
import { TimeField } from "../TimeField";

function toMinutes(t: string): number {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + m;
}

/** آیکن کارت نوع سند — دستور شفاهی / نامه / مصوبه / ابلاغیه */
const DOC_TYPE_ICON: Record<DocType, typeof FileText> = {
  verbal: MessageSquareText,
  note: FileText,
  council: Stamp,
  memo: Megaphone,
};

/** نقطهٔ رنگی درجه اهمیت — فقط از توکن‌های رنگ طرح */
const IMPORTANCE_DOT: Record<Importance, string> = {
  normal: "bg-cprimary",
  urgent: "bg-cwarn",
  critical: "bg-cdanger",
};

/** یک نامزد مجری/رونوشت — نمایش با «عنوان سمت» و تصویر */
interface Candidate {
  id: string;
  /** عنوان نمایشی — سمت سازمانی (یا «دفتر»)، نه نام شخص */
  label: string;
  /** نام واقعی برای حروف اولِ آواتار در نبود تصویر */
  avatarName: string;
  photo: string | null;
  color: string;
}

/**
 * ردیف «مجری و رونوشت» — هر نامزد دقیقاً یک نقش دارد: مجری، رونوشت یا هیچ‌کدام.
 * الگوی اصل/رونوشتِ ایمیل: انتخاب مجری، رونوشتِ همان نفر را باطل می‌کند و برعکس.
 */
function PersonRoleRow({
  label,
  avatarName,
  photo,
  color,
  isExecutor,
  isCc,
  onExecutor,
  onCc,
}: Candidate & {
  isExecutor: boolean;
  isCc: boolean;
  onExecutor: () => void;
  onCc: () => void;
}) {
  const chip = (on: boolean) =>
    "min-h-[34px] rounded-full border px-3 py-1 text-[12.5px] font-bold transition-colors " +
    (on
      ? "border-cprimary bg-cprimary-soft text-cprimary"
      : "border-cborder bg-ccard2 text-cmuted hover:border-cprimary/40 hover:text-csoft");
  return (
    <div
      className={
        "flex items-center justify-between gap-2 rounded-xl border px-2.5 py-2 transition-colors " +
        (isExecutor
          ? "border-cprimary/50 bg-cprimary-soft/50"
          : isCc
            ? "border-cborder bg-ccard2"
            : "border-cborder bg-ccard2")
      }
    >
      <span className="flex min-w-0 items-center gap-2">
        <Avatar name={avatarName} color={color} src={photo ?? undefined} size={28} />
        <span className="truncate text-[13.5px] font-bold">{label}</span>
      </span>
      <span className="flex shrink-0 items-center gap-1.5" role="group" aria-label={`نقش ${label}`}>
        <button type="button" aria-pressed={isExecutor} onClick={onExecutor} className={chip(isExecutor)}>
          {isExecutor ? "✓ مجری" : "مجری"}
        </button>
        <button type="button" aria-pressed={isCc} onClick={onCc} className={chip(isCc)}>
          {isCc ? "✓ رونوشت" : "رونوشت"}
        </button>
      </span>
    </div>
  );
}

export function CreateAssignmentDialog({
  users,
  onClose,
  onDone,
}: {
  users: ServerUser[];
  onClose: () => void;
  onDone: () => void;
}) {
  const todayKey = dateToKey(new Date());
  const [docType, setDocType] = useState<DocType>("note");
  // ثبت جدید همیشه با شمارهٔ خالی شروع می‌شود — بدون شمارهٔ نمونه یا مقدار ساختگی
  const [letterNo, setLetterNo] = useState("");
  const [docContext, setDocContext] = useState("");
  const [orderTime, setOrderTime] = useState("10:00");
  const [regDate, setRegDate] = useState(todayKey);
  const [title, setTitle] = useState("");
  // انتخاب مجریان تصمیم آگاهانه است — پیش‌فرضی از فهرست برداشته نمی‌شود؛ چندمجری مجاز است
  const [mainDgIds, setMainDgIds] = useState<string[]>([]);
  const [ccDgIds, setCcDgIds] = useState<string[]>([]);
  const [importance, setImportance] = useState<Importance>("normal");
  const [deadlineDate, setDeadlineDate] = useState(todayKey);
  const [deadlineTime, setDeadlineTime] = useState("12:00");
  const [expectedAction, setExpectedAction] = useState("");
  const [busy, setBusy] = useState(false);
  const [pickRegDate, setPickRegDate] = useState(false);
  const [pickDeadlineDate, setPickDeadlineDate] = useState(false);
  // خطاهای درون‌خطی زیر همان فیلد — به‌جای toast
  const [errors, setErrors] = useState<Record<string, string>>({});

  // عناوین جلسات پرتکرار از تنظیمات — برای انتخاب سریع در نوع سند «مصوبه»
  const [councilTitles, setCouncilTitles] = useState<string[]>([]);
  useEffect(() => {
    void (async () => {
      try {
        const s = await fetchSettings();
        setCouncilTitles(s.councilTitles ?? []);
      } catch {
        // تنظیمات در دسترس نیست — فیلد عنوان جلسه متن آزاد می‌ماند
      }
    })();
  }, []);

  const isCouncil = docType === "council";

  const clearError = (key: string) =>
    setErrors((prev) => {
      if (!(key in prev)) {
        return prev;
      }
      const { [key]: _drop, ...rest } = prev;
      return rest;
    });

  // مجریان فقط مدیرکل‌های فعال + دفتر — «معاون پژوهش» و سایر نقش‌ها از فهرست حذف شده‌اند (کنترل سروری هم دارد)
  const directors = users.filter((u) => u.userRole === "director" && !u.deleted);
  // گزینهٔ «دفتر» به موجودیت واقعی متصل است: کاربر مسئول دفتر معاونت — مجری یا رونوشت
  const office = users.find((u) => u.userRole === "secretary" && !u.deleted);
  // یک بخش مشترک «مجری و رونوشت» — به‌جای نوشتن دوبارهٔ ادارات کل در دو فهرست
  const candidates: Candidate[] = [
    ...directors.map((d) => ({ id: d.id, label: d.roleTitle, avatarName: d.name, photo: d.photo, color: d.color })),
    ...(office ? [{ id: office.id, label: "دفتر", avatarName: office.name, photo: office.photo, color: office.color }] : []),
  ];

  const field = DOC_FIELD[docType];

  // گزینه‌های سریع موعد/مهلت — مبنای محاسبه «امروز» است و در رابط نشان داده می‌شود
  const deadlineQuick = [
    { label: "۱ روز دیگر", key: addDaysKey(todayKey, 1) },
    { label: "۳ روز دیگر", key: addDaysKey(todayKey, 3) },
    { label: "۱ هفته دیگر", key: addDaysKey(todayKey, 7) },
    // یک ماهِ تقویمی شمسی — نه ۳۰ روز ثابت؛ روزِ مازاد بر طول ماه مقصد به پایان ماه گیر می‌افتد
    { label: "۱ ماه دیگر", key: addMonthsKey(todayKey, 1) },
  ];

  /** انتخاب نقش: یک نفر در هر لحظه یا مجری است یا رونوشت یا هیچ‌کدام */
  const toggleExecutor = (id: string) => {
    setMainDgIds((ids) => (ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]));
    setCcDgIds((ids) => ids.filter((x) => x !== id));
    clearError("mainDgIds");
  };
  const toggleCc = (id: string) => {
    setCcDgIds((ids) => (ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]));
    setMainDgIds((ids) => ids.filter((x) => x !== id));
  };

  /** گزینهٔ سریع — تاریخ مهلت و موعد پیگیری با هم جابه‌جا می‌شوند (یک باکس کاری) */
  const applyQuickDeadline = (key: string) => {
    setDeadlineDate((cur) => (cur === key ? todayKey : key));
  };

  const submit = async () => {
    const next: Record<string, string> = {};
    // نوع سند «مصوبه» موضوع ندارد — عنوان جلسه (docContext) نقش موضوع را می‌گیرد
    if (!isCouncil && !title.trim()) next.title = "موضوع را وارد کنید";
    if (mainDgIds.length === 0) next.mainDgIds = "حداقل یک مجری انتخاب کنید";
    if (!expectedAction.trim()) next.expectedAction = "شرح اقدام مورد انتظار را وارد کنید";
    setErrors(next);
    if (Object.keys(next).length > 0) return;
    setBusy(true);
    try {
      await createAssignment({
        docType,
        letterNo: (field.hasNum ? letterNo.trim() : "") || "—",
        regDate,
        // مصوبه: عنوان جلسه به‌عنوان موضوع ثبت می‌شود تا کارتابل و فهرست‌ها عنوان معنادار داشته باشند
        title: isCouncil ? docContext.trim() || DOC_TYPE_LABEL.council : title.trim(),
        mainDgIds,
        importance,
        deadlineDate,
        deadlineMin: toMinutes(deadlineTime),
        expectedAction: expectedAction.trim(),
        cc: ccDgIds,
        ...(docContext.trim() ? { docContext: docContext.trim() } : {}),
        ...(docType === "verbal" ? { orderMin: toMinutes(orderTime) } : {}),
        // موعد پیگیری همان تاریخ مهلت است — هر دو یک کار را در یک باکس انجام می‌دهند
        followUpDate: deadlineDate,
        followUpLabel: `پاسخ تا ${fmtJDate(deadlineDate)}`,
      });
      toast.success("تکلیف ثبت شد");
      onDone();
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setBusy(false);
    }
  };

  const dateButtonClass = `${inputClass} flex items-center justify-between`;

  // شرح اقدام مورد انتظار — برای «مصوبه» پیش از «مجری و رونوشت» می‌آید و برای بقیه انواع در پایان فرم است
  const expectedActionBlock = (
    <div>
      <label htmlFor="f-action" className="mb-1.5 block text-[13px] font-bold text-csoft">
        شرح اقدام مورد انتظار <span className="text-cdanger" aria-hidden>*</span>
      </label>
      <AdminTextarea
        id="f-action"
        value={expectedAction}
        onChange={(e) => {
          setExpectedAction(e.target.value);
          clearError("expectedAction");
        }}
        rows={4}
        aria-invalid={Boolean(errors.expectedAction)}
        aria-describedby={errors.expectedAction ? "err-action" : undefined}
        className={errors.expectedAction ? "border-cdanger/60" : ""}
        placeholder="اقدام مشخص، خروجی مورد انتظار و محدوده پاسخگویی اداره کل مجری را شرح دهید..."
      />
      {errors.expectedAction && (
        <p id="err-action" role="alert" className="mt-1.5 text-[12px] font-bold text-cdanger">
          {errors.expectedAction}
        </p>
      )}
    </div>
  );

  return (
    <AdminDialog
      open
      onClose={onClose}
      wide
      title="تکلیف جدید"
      subtitle="ثبت و ارجاع تکلیف به کارتابل مدیران"
      footer={
        <>
          <AdminButton onClick={onClose}>انصراف</AdminButton>
          <AdminButton tone="primary" busy={busy} onClick={() => void submit()}>
            ثبت تکلیف
          </AdminButton>
        </>
      }
    >
      <div className="space-y-4">
        {/* نوع سند — انتخاب با کلیک روی کارت، به‌جای کمبوباکس */}
        <div>
          <span className="mb-1.5 block text-[13px] font-bold text-csoft">نوع سند</span>
          <div role="radiogroup" aria-label="نوع سند" className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {(Object.entries(DOC_TYPE_LABEL) as [DocType, string][]).map(([k, v]) => {
              const on = docType === k;
              const Icon = DOC_TYPE_ICON[k];
              return (
                <button
                  key={k}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  onClick={() => {
                    setDocType(k);
                    setLetterNo("");
                    setDocContext("");
                  }}
                  className={
                    "flex min-h-[58px] cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border px-2 py-2 text-[13px] font-extrabold transition-colors " +
                    (on
                      ? "border-cprimary/60 bg-cprimary-soft text-cprimary"
                      : "border-cborder bg-ccard2 text-cmuted hover:border-cprimary/40 hover:text-csoft")
                  }
                >
                  <Icon size={16} aria-hidden />
                  {v}
                </button>
              );
            })}
          </div>
        </div>

        {isCouncil ? (
          <>
            {/* مصوبه — عنوان جلسه به‌جای موضوع؛ انتخاب سریع از تنظیمات + متن آزاد */}
            <div>
              <label htmlFor="f-context" className="mb-1.5 block text-[13px] font-bold text-csoft">
                {field.ctxLabel}
              </label>
              {councilTitles.length > 0 && (
                <div className="mb-2 flex flex-wrap gap-1.5" role="group" aria-label="عناوین جلسات پرتکرار">
                  {councilTitles.map((t) => (
                    <button
                      key={t}
                      type="button"
                      aria-pressed={docContext === t}
                      onClick={() => setDocContext(docContext === t ? "" : t)}
                      className={
                        "max-w-full cursor-pointer truncate rounded-full border px-3 py-1 text-[12.5px] font-bold transition-colors " +
                        (docContext === t
                          ? "border-cprimary bg-cprimary-soft text-cprimary"
                          : "border-cborder bg-ccard2 text-cmuted hover:border-cprimary/40 hover:text-csoft")
                      }
                    >
                      {docContext === t ? "✓ " : ""}
                      {t}
                    </button>
                  ))}
                </div>
              )}
              <AdminInput
                id="f-context"
                value={docContext}
                onChange={(e) => setDocContext(e.target.value)}
                placeholder={field.ctxPlaceholder}
              />
              <span className="mt-1 block text-[12px] text-cmuted">
                عناوین پرتکرار در «تنظیمات ← عناوین جلسات» مدیریت می‌شود.
              </span>
            </div>

            {/* مصوبه — تاریخ پیش از شماره مصوبه */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="sm:col-span-2">
                <span className="mb-1.5 block text-[13px] font-bold text-csoft">{field.dateLabel}</span>
                <button
                  type="button"
                  onClick={() => setPickRegDate(true)}
                  className={dateButtonClass}
                  aria-haspopup="dialog"
                >
                  <span className="text-cmuted">
                    <CalendarDays size={14} className="text-cprimary" />
                  </span>
                  <span className="num font-bold">{fmtJFull(regDate)}</span>
                </button>
                <span className="mt-1 block text-[12px] text-cmuted">{field.hint}</span>
              </div>
              <div>
                <label htmlFor="f-letter" className="mb-1.5 block text-[13px] font-bold text-csoft">
                  {field.numLabel}
                </label>
                <AdminInput
                  id="f-letter"
                  value={letterNo}
                  onChange={(e) => setLetterNo(e.target.value)}
                  placeholder={field.numPlaceholder}
                  dir="ltr"
                  className="num"
                />
              </div>
            </div>
          </>
        ) : (
          <>
            {/* موضوع */}
            <div>
              <label htmlFor="f-title" className="mb-1.5 block text-[13px] font-bold text-csoft">
                موضوع <span className="text-cdanger" aria-hidden>*</span>
              </label>
              <AdminInput
                id="f-title"
                value={title}
                onChange={(e) => {
                  setTitle(e.target.value);
                  clearError("title");
                }}
                aria-invalid={Boolean(errors.title)}
                aria-describedby={errors.title ? "err-title" : undefined}
                placeholder="مثال: بررسی فرآیند ارتقای رتبه کارکنان"
                className={errors.title ? "border-cdanger/60" : ""}
              />
              {errors.title && (
                <p id="err-title" role="alert" className="mt-1.5 text-[12px] font-bold text-cdanger">
                  {errors.title}
                </p>
              )}
            </div>

            {/* شماره نامه + تاریخ وصول نامه — یک ردیف، سهم شماره کمتر و تاریخ بیشتر */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              {field.hasNum && (
                <div>
                  <label htmlFor="f-letter" className="mb-1.5 block text-[13px] font-bold text-csoft">
                    {field.numLabel}
                  </label>
                  <AdminInput
                    id="f-letter"
                    value={letterNo}
                    onChange={(e) => setLetterNo(e.target.value)}
                    placeholder={field.numPlaceholder}
                    dir="ltr"
                    className="num"
                  />
                </div>
              )}
              <div className={field.hasNum ? "sm:col-span-2" : "sm:col-span-3"}>
                <span className="mb-1.5 block text-[13px] font-bold text-csoft">{field.dateLabel}</span>
                <button
                  type="button"
                  onClick={() => setPickRegDate(true)}
                  className={dateButtonClass}
                  aria-haspopup="dialog"
                >
                  <span className="text-cmuted">
                    <CalendarDays size={14} className="text-cprimary" />
                  </span>
                  <span className="num font-bold">{fmtJFull(regDate)}</span>
                </button>
                <span className="mt-1 block text-[12px] text-cmuted">{field.hint}</span>
              </div>
            </div>

            {/* زمینهٔ اختصاصی نوع سند (فرستنده نامه / محل دستور) */}
            {field.ctxLabel && (
              <Field label={field.ctxLabel}>
                <AdminInput
                  value={docContext}
                  onChange={(e) => setDocContext(e.target.value)}
                  placeholder={field.ctxPlaceholder}
                />
              </Field>
            )}
          </>
        )}

        {/* درجه اهمیت — کاشی‌های کلیکی به‌جای کمبوباکس */}
        <div>
          <span className="mb-1.5 block text-[13px] font-bold text-csoft">درجه اهمیت</span>
          <div role="radiogroup" aria-label="درجه اهمیت" className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            {(Object.entries(IMPORTANCE_LABEL) as [Importance, string][]).map(([k, v]) => {
              const on = importance === k;
              return (
                <button
                  key={k}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  onClick={() => setImportance(k)}
                  className={
                    "flex min-h-[46px] cursor-pointer items-center justify-center gap-2 rounded-xl border px-3 py-2 text-[13.5px] font-extrabold transition-colors " +
                    (on
                      ? "border-cprimary/60 bg-cprimary-soft text-cprimary"
                      : "border-cborder bg-ccard2 text-cmuted hover:border-cprimary/40 hover:text-csoft")
                  }
                >
                  <span className={"h-2 w-2 shrink-0 rounded-full " + IMPORTANCE_DOT[k]} aria-hidden />
                  {v}
                </button>
              );
            })}
          </div>
        </div>

        {/* مصوبه — شرح اقدام مورد انتظار جای موضوع را می‌گیرد و پیش از «مجری و رونوشت» می‌آید */}
        {isCouncil && expectedActionBlock}

        {/* ساعت دستور — فقط برای دستور شفاهی */}
        {docType === "verbal" && (
          <Field label="ساعت دستور" hint="لحظهٔ اعلام شفاهی دستور توسط رئیس">
            <TimeField value={orderTime} onChange={setOrderTime} ariaLabel="ساعت دستور" />
          </Field>
        )}

        {/* مجری و رونوشت — یک بخش مشترک: برای هر اداره کل نقش «مجری» یا «رونوشت» انتخاب می‌شود */}
        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <span className="text-[13px] font-bold text-csoft">
              مجری و رونوشت <span className="text-cdanger" aria-hidden>*</span>
            </span>
            <span className="num text-[12px] font-bold text-cmuted">
              مجری: {toFa(mainDgIds.length)} · رونوشت: {toFa(ccDgIds.length)}
            </span>
          </div>
          <p className="mb-2 text-[12px] leading-5 text-cmuted">
            می‌توانید چند اداره کل را هم‌زمان مجری کنید و «دفتر» هم می‌تواند مجری باشد؛ هر نفر در هر لحظه یا مجری است
            یا رونوشت.
          </p>
          {candidates.length === 0 ? (
            <p className="rounded-xl border border-dashed border-cborder px-4 py-3 text-center text-[13px] font-bold text-cmuted">
              مدیرکل فعالی ثبت نشده است — از بخش کاربران اضافه کنید
            </p>
          ) : (
            <div className="space-y-1.5">
              {candidates.map((c) => (
                <PersonRoleRow
                  key={c.id}
                  id={c.id}
                  label={c.label}
                  avatarName={c.avatarName}
                  photo={c.photo}
                  color={c.color}
                  isExecutor={mainDgIds.includes(c.id)}
                  isCc={ccDgIds.includes(c.id)}
                  onExecutor={() => toggleExecutor(c.id)}
                  onCc={() => toggleCc(c.id)}
                />
              ))}
            </div>
          )}
          {errors.mainDgIds && (
            <p role="alert" className="mt-1.5 text-[12px] font-bold text-cdanger">
              {errors.mainDgIds}
            </p>
          )}
        </div>

        {/* مهلت اقدام و موعد پیگیری — یک باکس کاری: گزینه‌های سریع بالا، تاریخ/ساعت پایین */}
        <div className="space-y-3 rounded-2xl border border-cborder bg-ccard px-3.5 py-3.5">
          <div>
            <span className="mb-1.5 block text-[13px] font-bold text-csoft">موعد پیگیری (گزینه‌های سریع)</span>
            <div className="flex flex-wrap items-center gap-2">
              {deadlineQuick.map((o) => {
                const on = deadlineDate === o.key;
                return (
                  <button
                    key={o.label}
                    type="button"
                    aria-pressed={on}
                    onClick={() => applyQuickDeadline(o.key)}
                    className={
                      "rounded-full border px-3 py-1.5 text-[13px] font-bold transition-colors " +
                      (on
                        ? "border-cprimary bg-cprimary-soft text-cprimary"
                        : "border-cborder bg-ccard2 text-csoft hover:border-cprimary/40")
                    }
                  >
                    {o.label}
                  </button>
                );
              })}
            </div>
            <span className="mt-1 block text-[12px] text-cmuted">
              گزینه‌ها بر مبنای «امروز» ({fmtJFull(todayKey)}) محاسبه می‌شوند؛ با انتخاب هر گزینه، تاریخ مهلت اقدام
              نیز خودکار به همان روز می‌رود.
            </span>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <span className="mb-1.5 block text-[13px] font-bold text-csoft">مهلت اقدام (تاریخ)</span>
              <button
                type="button"
                onClick={() => setPickDeadlineDate(true)}
                className={dateButtonClass}
                aria-haspopup="dialog"
              >
                <span className="text-cmuted">
                  <CalendarDays size={14} className="text-cprimary" />
                </span>
                <span className="num font-bold">{fmtJFull(deadlineDate)}</span>
              </button>
            </div>
            <Field label="مهلت اقدام (ساعت)">
              <TimeField value={deadlineTime} onChange={setDeadlineTime} ariaLabel="ساعت مهلت" />
            </Field>
          </div>
          <span className="block text-[12px] text-cmuted">
            موعد پیگیری همان تاریخ مهلت ثبت می‌شود — انتخاب تاریخ دلخواه هم از همین دکمه انجام می‌شود.
          </span>
        </div>

        {/* شرح اقدام مورد انتظار — چندخطی؛ برای سایر انواع سند در پایان فرم */}
        {!isCouncil && expectedActionBlock}
      </div>

      <JalaliDatePicker
        open={pickRegDate}
        onClose={() => setPickRegDate(false)}
        value={regDate}
        onChange={(k) => {
          setRegDate(k);
          setPickRegDate(false);
        }}
      />
      <JalaliDatePicker
        open={pickDeadlineDate}
        onClose={() => setPickDeadlineDate(false)}
        value={deadlineDate}
        onChange={(k) => {
          // تاریخ دلخواه مهلت — موعد پیگیری هم با آن همگام می‌شود (یک باکس کاری)
          setDeadlineDate(k);
          setPickDeadlineDate(false);
        }}
      />
    </AdminDialog>
  );
}
