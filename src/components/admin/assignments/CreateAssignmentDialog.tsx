"use client";

// مودال «تکلیف جدید» — بازطراحی‌شده با اسکیل UI UX Pro Max (فرم/مودال، گروه‌بندی، دسترس‌پذیری):
// - شمارهٔ نامه و تاریخ وصول کنار هم (سهم عرض شماره کمتر) با قالب کامل «روز هفته + روز + ماه + سال»
// - مجری فقط مدیرکل‌های فعال با «عنوان سمت» و تصویر مدیرکل — معاون پژوهش قابل انتخاب نیست (کنترل سروری هم دارد)
// - رونوشت با تصویر مدیرکل + گزینهٔ واقعی «دفتر»
// - گزینه‌های سریع موعد پیگیری بر مبنای «امروز» + انتخاب تاریخ دلخواه
// - شرح اقدام چندخطی (textarea) و خطاهای درون‌خطی زیر هر فیلد (role=alert + aria-describedby)
// قواعد طراحی مطابق AGENTS.md: تخت، بدون گرادیان/سایه، رنگ فقط از توکن‌ها، RTL، وزیرمتن

import { useState } from "react";
import { toast } from "sonner";
import { CalendarDays } from "lucide-react";
import { createAssignment } from "@/lib/admin-api";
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
  AdminSelect,
  AdminTextarea,
  Field,
  inputClass,
} from "../ui";
import { TimeField } from "../TimeField";

function toMinutes(t: string): number {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + m;
}

/** چیپ انتخاب تخت با تصویر و «عنوان سمت» — برای مجری (تک‌انتخاب) و رونوشت (چندانتخاب) */
function ExecutorChip({
  label,
  avatarName,
  photo,
  color,
  selected,
  onClick,
}: {
  /** عنوان نمایشی — سمت سازمانی، نه نام شخص */
  label: string;
  /** نام واقعی برای حروف اولِ آواتار در نبود تصویر */
  avatarName: string;
  photo: string | null;
  color: string;
  selected: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      className={
        "flex items-center gap-2 rounded-full border py-1 pl-3 pr-1.5 text-[13px] font-bold transition-colors " +
        (selected
          ? "border-cprimary bg-cprimary-soft text-cprimary"
          : "border-cborder bg-ccard2 text-csoft hover:border-cprimary/40")
      }
    >
      <Avatar name={avatarName} color={color} src={photo ?? undefined} size={24} />
      <span className="max-w-[240px] truncate leading-4">{label}</span>
      {selected && <span className="text-[11px] font-extrabold">انتخاب</span>}
    </button>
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
  // انتخاب مجری تصمیم آگاهانه است — پیش‌فرضی از فهرست برداشته نمی‌شود
  const [mainDgId, setMainDgId] = useState("");
  const [ccDgIds, setCcDgIds] = useState<string[]>([]);
  const [importance, setImportance] = useState<Importance>("normal");
  const [deadlineDate, setDeadlineDate] = useState(todayKey);
  const [deadlineTime, setDeadlineTime] = useState("12:00");
  const [followUpDate, setFollowUpDate] = useState("");
  const [expectedAction, setExpectedAction] = useState("");
  const [busy, setBusy] = useState(false);
  const [pickRegDate, setPickRegDate] = useState(false);
  const [pickDeadlineDate, setPickDeadlineDate] = useState(false);
  const [pickFollowUpDate, setPickFollowUpDate] = useState(false);
  // خطاهای درون‌خطی زیر همان فیلد — به‌جای toast
  const [errors, setErrors] = useState<Record<string, string>>({});

  const clearError = (key: string) =>
    setErrors((prev) => {
      if (!(key in prev)) return prev;
      const { [key]: _drop, ...rest } = prev;
      return rest;
    });

  // مجری فقط مدیرکل‌های فعال — «معاون پژوهش» و سایر نقش‌ها از فهرست حذف شده‌اند (کنترل سروری هم دارد)
  const directors = users.filter((u) => u.userRole === "director" && !u.deleted);
  // گزینهٔ «دفتر» به موجودیت واقعی متصل است: کاربر مسئول دفتر معاونت (رونوشت به کارتابل دفتر می‌رود)
  const office = users.find((u) => u.userRole === "secretary" && !u.deleted);
  const ccCandidates = directors.filter((d) => d.id !== mainDgId);

  const field = DOC_FIELD[docType];

  // گزینه‌های سریع موعد پیگیری — مبنای محاسبه «امروز» است و در رابط نشان داده می‌شود
  const followUpQuick = [
    { label: "۱ روز دیگر", key: addDaysKey(todayKey, 1) },
    { label: "۳ روز دیگر", key: addDaysKey(todayKey, 3) },
    { label: "۱ هفته دیگر", key: addDaysKey(todayKey, 7) },
    // یک ماهِ تقویمی شمسی — نه ۳۰ روز ثابت؛ روزِ مازاد بر طول ماه مقصد به پایان ماه گیر می‌افتد
    { label: "۱ ماه دیگر", key: addMonthsKey(todayKey, 1) },
  ];
  const activeQuick = followUpQuick.find((o) => o.key === followUpDate);

  const toggleCc = (id: string) =>
    setCcDgIds((ids) => (ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]));

  const submit = async () => {
    const next: Record<string, string> = {};
    if (!title.trim()) next.title = "موضوع تکلیف را وارد کنید";
    if (!mainDgId) next.mainDgId = "مدیرکل مجری را انتخاب کنید";
    if (!expectedAction.trim()) next.expectedAction = "شرح اقدام مورد انتظار را وارد کنید";
    setErrors(next);
    if (Object.keys(next).length > 0) return;
    setBusy(true);
    try {
      await createAssignment({
        docType,
        letterNo: (field.hasNum ? letterNo.trim() : "") || "—",
        regDate,
        title: title.trim(),
        mainDgId,
        importance,
        deadlineDate,
        deadlineMin: toMinutes(deadlineTime),
        expectedAction: expectedAction.trim(),
        cc: ccDgIds,
        ...(docContext.trim() ? { docContext: docContext.trim() } : {}),
        ...(docType === "verbal" ? { orderMin: toMinutes(orderTime) } : {}),
        ...(followUpDate ? { followUpDate, followUpLabel: `پاسخ تا ${fmtJDate(followUpDate)}` } : {}),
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
        {/* نوع سند و درجه اهمیت */}
        <div className="grid grid-cols-2 gap-3">
          <Field label="نوع سند">
            <AdminSelect
              value={docType}
              onChange={(e) => {
                setDocType(e.target.value as DocType);
                setLetterNo("");
                setDocContext("");
              }}
            >
              {Object.entries(DOC_TYPE_LABEL).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </AdminSelect>
          </Field>
          <Field label="درجه اهمیت">
            <AdminSelect value={importance} onChange={(e) => setImportance(e.target.value as Importance)}>
              {Object.entries(IMPORTANCE_LABEL).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </AdminSelect>
          </Field>
        </div>

        {/* موضوع */}
        <div>
          <label htmlFor="f-title" className="mb-1.5 block text-[13px] font-bold text-csoft">
            موضوع تکلیف <span className="text-cdanger" aria-hidden>*</span>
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

        {/* زمینهٔ اختصاصی نوع سند (فرستنده نامه / محل دستور / عنوان رویداد) */}
        {field.ctxLabel && (
          <Field label={field.ctxLabel}>
            <AdminInput
              value={docContext}
              onChange={(e) => setDocContext(e.target.value)}
              placeholder={field.ctxPlaceholder}
            />
          </Field>
        )}

        {/* ساعت دستور — فقط برای دستور شفاهی */}
        {docType === "verbal" && (
          <Field label="ساعت دستور" hint="لحظهٔ اعلام شفاهی دستور توسط رئیس">
            <TimeField value={orderTime} onChange={setOrderTime} ariaLabel="ساعت دستور" />
          </Field>
        )}

        {/* مدیرکل مجری اصلی — نمایش با «عنوان سمت» و تصویر مدیرکل */}
        <div>
          <span className="mb-1.5 block text-[13px] font-bold text-csoft">
            مدیرکل مجری اصلی (پاسخگو) <span className="text-cdanger" aria-hidden>*</span>
          </span>
          {directors.length === 0 ? (
            <p className="rounded-xl border border-dashed border-cborder px-4 py-3 text-center text-[13px] font-bold text-cmuted">
              مدیرکل فعالی ثبت نشده است — از بخش کاربران اضافه کنید
            </p>
          ) : (
            <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="مدیرکل مجری اصلی">
              {directors.map((d) => (
                <ExecutorChip
                  key={d.id}
                  label={d.roleTitle}
                  avatarName={d.name}
                  photo={d.photo}
                  color={d.color}
                  selected={mainDgId === d.id}
                  onClick={() => {
                    setMainDgId(d.id);
                    setCcDgIds((ids) => ids.filter((x) => x !== d.id));
                    clearError("mainDgId");
                  }}
                />
              ))}
            </div>
          )}
          {errors.mainDgId && (
            <p role="alert" className="mt-1.5 text-[12px] font-bold text-cdanger">
              {errors.mainDgId}
            </p>
          )}
        </div>

        {/* رونوشت — ادارات کل همکار با تصویر مدیرکل + گزینهٔ «دفتر» */}
        <Field
          label="رونوشت — ادارات کل همکار (اختیاری)"
          hint={ccDgIds.length > 0 ? `${toFa(ccDgIds.length)} مورد انتخاب شده` : undefined}
        >
          {ccCandidates.length === 0 && !office ? (
            <p className="rounded-xl border border-dashed border-cborder px-4 py-3 text-center text-[13px] font-bold text-cmuted">
              مدیرکل دیگری برای رونوشت وجود ندارد
            </p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {ccCandidates.map((d) => (
                <ExecutorChip
                  key={d.id}
                  label={d.roleTitle}
                  avatarName={d.name}
                  photo={d.photo}
                  color={d.color}
                  selected={ccDgIds.includes(d.id)}
                  onClick={() => toggleCc(d.id)}
                />
              ))}
              {office && (
                <ExecutorChip
                  label="دفتر"
                  avatarName={office.name}
                  photo={office.photo}
                  color={office.color}
                  selected={ccDgIds.includes(office.id)}
                  onClick={() => toggleCc(office.id)}
                />
              )}
            </div>
          )}
        </Field>

        {/* مهلت اقدام — تاریخ با همان قالب کامل تاریخ وصول */}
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

        {/* موعد پیگیری — گزینه‌های سریع بر مبنای امروز + تاریخ دلخواه */}
        <div>
          <span className="mb-1.5 block text-[13px] font-bold text-csoft">موعد پیگیری (اختیاری)</span>
          <div className="flex flex-wrap items-center gap-2">
            {followUpQuick.map((o) => {
              const on = followUpDate === o.key;
              return (
                <button
                  key={o.label}
                  type="button"
                  aria-pressed={on}
                  onClick={() => setFollowUpDate(on ? "" : o.key)}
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
            <button
              type="button"
              onClick={() => setPickFollowUpDate(true)}
              aria-haspopup="dialog"
              aria-pressed={Boolean(followUpDate) && !activeQuick}
              className={
                "flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[13px] font-bold transition-colors " +
                (followUpDate && !activeQuick
                  ? "border-cprimary bg-cprimary-soft text-cprimary"
                  : "border-cborder bg-ccard2 text-csoft hover:border-cprimary/40")
              }
            >
              <CalendarDays size={13} className="text-cprimary" />
              {followUpDate && !activeQuick ? `دلخواه: ${fmtJFull(followUpDate)}` : "تاریخ دلخواه"}
            </button>
            {followUpDate && (
              <button
                type="button"
                onClick={() => setFollowUpDate("")}
                className="rounded-full border border-cborder px-3 py-1.5 text-[12.5px] font-bold text-cmuted transition-colors hover:text-cdanger"
              >
                حذف
              </button>
            )}
          </div>
          <span className="mt-1 block text-[12px] text-cmuted">
            گزینه‌های آماده بر مبنای «امروز» ({fmtJFull(todayKey)}) محاسبه می‌شوند؛ انتخاب تاریخ دلخواه هم باقی است.
          </span>
        </div>

        {/* شرح اقدام مورد انتظار — چندخطی */}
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
          setDeadlineDate(k);
          setPickDeadlineDate(false);
        }}
      />
      <JalaliDatePicker
        open={pickFollowUpDate}
        onClose={() => setPickFollowUpDate(false)}
        value={followUpDate || todayKey}
        onChange={(k) => {
          setFollowUpDate(k);
          setPickFollowUpDate(false);
        }}
      />
    </AdminDialog>
  );
}
