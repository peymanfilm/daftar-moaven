"use client";

// ستون اصلی فرم تکلیف — نوع سند، موضوع/عنوان جلسه، شماره/تاریخ/ساعت، زمینهٔ
// اختصاصی نوع سند و درجه اهمیت؛ جدا شده از CreateAssignmentDialog به‌صورت
// مکانیکی (فقط جابجایی کد). state در CreateAssignmentDialog می‌ماند و setterها
// با همان نام محلی قبلی به‌صورت Dispatch<SetStateAction<T>> پاس می‌شوند.

import { type Dispatch, type SetStateAction } from "react";
import { CalendarDays } from "lucide-react";
import {
  DOC_TYPE_LABEL,
  IMPORTANCE_LABEL,
  type DocType,
  type Importance,
} from "@/lib/types";
import { DOC_FIELD } from "@/lib/constants";
import { fmtJFull } from "@/lib/jalali";
import { AdminInput } from "../ui";
import { TimeField } from "../TimeField";
import { DOC_TYPE_ICON, IMPORTANCE_DOT } from "./create/doc-types";
import { dateButtonClass, labelCls, errCls } from "./create/form-classes";

export function AssignmentDocTypeFields({
  docType,
  setDocType,
  setLetterNo,
  setDocContext,
  clearError,
  isCouncil,
  field,
  councilTitles,
  docContext,
  councilSubject,
  setCouncilSubject,
  title,
  setTitle,
  errors,
  letterNo,
  setPickRegDate,
  regDate,
  orderTime,
  setOrderTime,
  importance,
  setImportance,
}: {
  docType: DocType;
  setDocType: Dispatch<SetStateAction<DocType>>;
  setLetterNo: Dispatch<SetStateAction<string>>;
  setDocContext: Dispatch<SetStateAction<string>>;
  clearError: (key: string) => void;
  isCouncil: boolean;
  field: (typeof DOC_FIELD)[DocType];
  councilTitles: string[];
  docContext: string;
  councilSubject: string;
  setCouncilSubject: Dispatch<SetStateAction<string>>;
  title: string;
  setTitle: Dispatch<SetStateAction<string>>;
  errors: Record<string, string>;
  letterNo: string;
  setPickRegDate: Dispatch<SetStateAction<boolean>>;
  regDate: string;
  orderTime: string;
  setOrderTime: Dispatch<SetStateAction<string>>;
  importance: Importance;
  setImportance: Dispatch<SetStateAction<Importance>>;
}) {
  return (
    <>
      <AssignmentDocTypeChooser
        docType={docType}
        setDocType={setDocType}
        setLetterNo={setLetterNo}
        setDocContext={setDocContext}
        clearError={clearError}
      />

      {isCouncil ? (
        /* مصوبه — عنوان جلسه نقش موضوع را دارد؛ انتخاب سریع از تنظیمات + متن آزاد */
        <div>
          <label htmlFor="f-context" className={labelCls}>
            {field.ctxLabel} <span className="text-cdanger" aria-hidden>*</span>
          </label>
          {councilTitles.length > 0 && (
            <div className="mb-2 flex flex-wrap gap-1.5" role="group" aria-label="عناوین جلسات پرتکرار">
              {councilTitles.map((t) => (
                <button
                  key={t}
                  type="button"
                  aria-pressed={docContext === t}
                  onClick={() => {
                    setDocContext(docContext === t ? "" : t);
                    clearError("docContext");
                  }}
                  className={
                    "max-w-full min-h-[32px] cursor-pointer truncate rounded-full border px-3 py-1 text-[12.5px] font-bold transition-colors " +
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
            onChange={(e) => {
              setDocContext(e.target.value);
              clearError("docContext");
            }}
            aria-invalid={Boolean(errors.docContext)}
            aria-describedby={errors.docContext ? "err-context" : undefined}
            placeholder={field.ctxPlaceholder}
            className={errors.docContext ? "border-cdanger/60" : ""}
          />
          {errors.docContext && (
            <p id="err-context" role="alert" className={errCls}>
              {errors.docContext}
            </p>
          )}
          <span className="mt-1 block text-[12px] text-cmuted">
            عناوین پرتکرار در «تنظیمات ← عناوین جلسات» مدیریت می‌شود.
          </span>

          {/* موضوع مصوبه — گزینهٔ جدید؛ اگر پر شود عنوان کارتابل همین است */}
          <div className="mt-3">
            <label htmlFor="f-council-subject" className={labelCls}>
              موضوع مصوبه
            </label>
            <AdminInput
              id="f-council-subject"
              value={councilSubject}
              onChange={(e) => setCouncilSubject(e.target.value)}
              placeholder="مثال: سامانه‌سازی فرآیند درخواست‌های پژوهشی"
            />
            <span className="mt-1 block text-[12px] text-cmuted">
              اختیاری — اگر پر شود، عنوان تکلیف در کارتابل و فهرست‌ها همین موضوع می‌شود و عنوان جلسه در «زمینهٔ سند» می‌ماند.
            </span>
          </div>
        </div>
      ) : (
        /* موضوع — برای سایر انواع سند */
        <div>
          <label htmlFor="f-title" className={labelCls}>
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
            <p id="err-title" role="alert" className={errCls}>
              {errors.title}
            </p>
          )}
        </div>
      )}

      {/* شماره + تاریخ (+ ساعت دستور شفاهی) — یک ردیف فشرده */}
      <div className={"grid grid-cols-1 gap-3 " + (docType === "verbal" ? "sm:grid-cols-2" : field.hasNum ? "sm:grid-cols-3" : "")}>
        {field.hasNum && (
          <div className={docType === "verbal" ? "sm:col-span-2" : ""}>
            <label htmlFor="f-letter" className={labelCls}>
              {field.numLabel} <span className="text-[11.5px] font-bold text-cmuted">(اختیاری)</span>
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
        <div className={docType === "verbal" ? "" : field.hasNum ? "sm:col-span-2" : ""}>
          <span className={labelCls}>{field.dateLabel}</span>
          <button
            type="button"
            onClick={() => setPickRegDate(true)}
            className={dateButtonClass}
            aria-haspopup="dialog"
          >
            <span className="text-cmuted">
              <CalendarDays size={14} className="text-cprimary" />
            </span>
            <span className="num truncate font-bold">{fmtJFull(regDate)}</span>
          </button>
          <span className="mt-1 block text-[12px] text-cmuted">{field.hint}</span>
        </div>
        {docType === "verbal" && (
          <div className="sm:col-span-2">
            <span className={labelCls}>ساعت دستور</span>
            <TimeField value={orderTime} onChange={setOrderTime} ariaLabel="ساعت دستور" />
          </div>
        )}
      </div>

      {/* زمینهٔ اختصاصی نوع سند — فقط برای غیرمصوبه (فرستنده نامه / محل دستور) */}
      {!isCouncil && field.ctxLabel && (
        <div>
          <label htmlFor="f-ctx2" className={labelCls}>
            {field.ctxLabel} <span className="text-[11.5px] font-bold text-cmuted">(اختیاری)</span>
          </label>
          <AdminInput
            id="f-ctx2"
            value={docContext}
            onChange={(e) => setDocContext(e.target.value)}
            placeholder={field.ctxPlaceholder}
          />
        </div>
      )}

      {/* درجه اهمیت — کاشی‌های کلیکی به‌جای کمبوباکس */}
      <div>
        <span className={labelCls}>درجه اهمیت</span>
        <div role="radiogroup" aria-label="درجه اهمیت" className="grid grid-cols-3 gap-2">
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
                  "flex min-h-[44px] cursor-pointer items-center justify-center gap-2 rounded-xl border px-2 py-2 text-[13px] font-extrabold transition-colors " +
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
    </>
  );
}

/** انتخاب‌گر نوع سند — چهار کارت رادیویی؛ در فرم جلسه‌محور مصوبات به‌تنهایی هم استفاده می‌شود */
export function AssignmentDocTypeChooser({
  docType,
  setDocType,
  setLetterNo,
  setDocContext,
  clearError,
}: {
  docType: DocType;
  setDocType: Dispatch<SetStateAction<DocType>>;
  setLetterNo: Dispatch<SetStateAction<string>>;
  setDocContext: Dispatch<SetStateAction<string>>;
  clearError: (key: string) => void;
}) {
  return (
    /* نوع سند — انتخاب با کلیک روی کارت */
    <div>
      <span className={labelCls}>نوع سند</span>
      <div role="radiogroup" aria-label="نوع سند" className="grid grid-cols-4 gap-2">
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
                clearError("docContext");
                clearError("title");
              }}
              className={
                "flex min-h-[52px] cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border px-1 py-2 text-[12.5px] font-extrabold transition-colors " +
                (on
                  ? "border-cprimary/60 bg-cprimary-soft text-cprimary"
                  : "border-cborder bg-ccard2 text-cmuted hover:border-cprimary/40 hover:text-csoft")
              }
            >
              <Icon size={15} aria-hidden />
              {v}
            </button>
          );
        })}
      </div>
    </div>
  );
}
