"use client";

// بخش‌های بالای فرم «ثبت و ارجاع دستور جدید» — انتخاب نوع سند، موضوع و مشخصات اختصاصی هر نوع سند
// (جدا شده از NewAssignmentOverlay.tsx — فقط انتقال کد؛ نام props با شناسه‌های محلی اصلی یکسان است)

import type { Dispatch, ElementType, SetStateAction } from "react";
import { CalendarDays, Clock } from "lucide-react";
import { DOC_TYPE_LABEL, type DocType } from "@/lib/types";
import { fmtJFull } from "@/lib/jalali";
import { fmtTime } from "@/lib/format";
import { DOC_TYPES } from "./new/doc-types";
import type { DocField } from "./new-assignment-meta";

export function DocTypeSelectorSection({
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
    <section className="glass-card px-4 py-3.5">
      <div className="flex flex-wrap gap-2">
        {DOC_TYPES.map((t) => {
          const sel = docType === t.key;
          const Icon = t.icon;
          return (
            <button
              key={t.key}
              onClick={() => {
                if (t.key === docType) return;
                setDocType(t.key);
                setLetterNo("");
                setDocContext("");
                clearError("docContext");
                clearError("title");
              }}
              className={
                "flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-[13.5px] font-bold transition-all active:scale-95 " +
                (sel
                  ? "border-cprimary bg-cprimary-soft text-cprimary"
                  : "border-cborder bg-ccard2 text-csoft")
              }
            >
              <Icon size={14} aria-hidden />
              {DOC_TYPE_LABEL[t.key]}
            </button>
          );
        })}
      </div>
    </section>
  );
}

export function SubjectSection({
  isCouncil,
  councilTitles,
  docContext,
  title,
  setDocContext,
  setTitle,
  errors,
  clearError,
  field,
  TypeIcon,
}: {
  isCouncil: boolean;
  councilTitles: string[];
  docContext: string;
  title: string;
  setDocContext: Dispatch<SetStateAction<string>>;
  setTitle: Dispatch<SetStateAction<string>>;
  errors: Record<string, string>;
  clearError: (key: string) => void;
  field: DocField;
  TypeIcon: ElementType;
}) {
  return (
    <section className="glass-card px-4 py-3.5">
      <label
        htmlFor={isCouncil ? "f-context" : "f-title"}
        className="mb-2 flex items-center gap-2 text-[14.5px] font-bold"
      >
        <TypeIcon size={15} className="text-cprimary" aria-hidden />
        {isCouncil ? "عنوان جلسه" : "موضوع"}
        <span className="text-cdanger" aria-hidden>*</span>
        <span className="text-[11.5px] font-bold text-cdanger">ضروری</span>
      </label>
      {isCouncil && councilTitles.length > 0 && (
        <div className="mb-2 flex flex-wrap gap-2" role="group" aria-label="عناوین جلسات پرتکرار">
          {councilTitles.map((t) => (
            <button
              key={t}
              onClick={() => {
                setDocContext(docContext === t ? "" : t);
                clearError("docContext");
              }}
              aria-pressed={docContext === t}
              className={
                "min-h-[38px] max-w-full truncate rounded-full border px-3.5 py-2 text-[13.5px] font-bold transition-all active:scale-95 " +
                (docContext === t
                  ? "border-cprimary bg-cprimary-soft text-cprimary"
                  : "border-cborder bg-ccard2 text-csoft")
              }
            >
              {docContext === t ? "✓ " : ""}
              {t}
            </button>
          ))}
        </div>
      )}
      <input
        id={isCouncil ? "f-context" : "f-title"}
        value={isCouncil ? docContext : title}
        onChange={(e) => {
          if (isCouncil) {
            setDocContext(e.target.value);
            clearError("docContext");
          } else {
            setTitle(e.target.value);
            clearError("title");
          }
        }}
        aria-invalid={Boolean(isCouncil ? errors.docContext : errors.title)}
        aria-describedby={isCouncil ? (errors.docContext ? "err-context" : undefined) : errors.title ? "err-title" : undefined}
        className={
          "w-full rounded-xl border bg-ccard2 px-3.5 py-3 text-[15.5px] font-semibold outline-none transition-colors placeholder:text-cmuted " +
          ((isCouncil ? errors.docContext : errors.title) ? "border-cdanger/60" : "border-cborder focus:border-cprimary/60")
        }
        placeholder={isCouncil ? field.ctxPlaceholder : "مثال: بررسی فرآیند ارتقای رتبه کارکنان"}
      />
      {(isCouncil ? errors.docContext : errors.title) && (
        <p
          id={isCouncil ? "err-context" : "err-title"}
          role="alert"
          className="mt-1.5 text-[11.5px] font-bold text-cdanger"
        >
          {isCouncil ? errors.docContext : errors.title}
        </p>
      )}
      {isCouncil && (
        <p className="mt-1.5 text-[11.5px] text-cmuted">
          عناوین پرتکرار در «تنظیمات دفتر ← عناوین جلسات» مدیریت می‌شود.
        </p>
      )}
    </section>
  );
}

export function DocSpecsSection({
  docType,
  field,
  TypeIcon,
  letterNo,
  setLetterNo,
  regDateKey,
  setPickRegDate,
  orderMin,
  setPickOrderTime,
  isCouncil,
  docContext,
  setDocContext,
}: {
  docType: DocType;
  field: DocField;
  TypeIcon: ElementType;
  letterNo: string;
  setLetterNo: Dispatch<SetStateAction<string>>;
  regDateKey: string;
  setPickRegDate: Dispatch<SetStateAction<boolean>>;
  orderMin: number;
  setPickOrderTime: Dispatch<SetStateAction<boolean>>;
  isCouncil: boolean;
  docContext: string;
  setDocContext: Dispatch<SetStateAction<string>>;
}) {
  return (
    <section className="glass-card px-4 py-3.5">
      <label className="mb-2 flex items-center gap-2 text-[14.5px] font-bold">
        <TypeIcon size={15} className="text-cprimary" aria-hidden />
        مشخصات {DOC_TYPE_LABEL[docType]}
      </label>
      {field.hasNum ? (
        <div className="flex items-stretch overflow-hidden rounded-xl border border-cborder bg-ccard2">
          <input
            value={letterNo}
            onChange={(e) => setLetterNo(e.target.value)}
            aria-label={`${field.numLabel} (اختیاری)`}
            className="num min-w-0 flex-[1] bg-transparent px-3 py-3 text-[15px] font-semibold outline-none placeholder:text-cmuted"
            placeholder={field.numPlaceholder}
          />
          <span className="h-7 w-px shrink-0 bg-cborder" aria-hidden />
          <button
            onClick={() => setPickRegDate(true)}
            className="flex min-w-0 flex-[2] items-center justify-center gap-1.5 px-2 py-3 text-[13px] font-bold text-csoft transition-colors hover:text-cprimary"
            aria-label={field.dateLabel}
          >
            <CalendarDays size={14} className="shrink-0 text-cprimary" aria-hidden />
            <span className="num whitespace-nowrap">{fmtJFull(regDateKey)}</span>
          </button>
        </div>
      ) : (
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => setPickRegDate(true)}
            className="num flex items-center gap-1.5 rounded-full border border-cborder bg-ccard2 px-3.5 py-2.5 text-[13px] font-bold text-csoft transition-colors hover:border-cprimary/50 hover:text-cprimary"
            aria-label={field.dateLabel}
          >
            <CalendarDays size={14} className="text-cprimary" aria-hidden />
            {fmtJFull(regDateKey)}
          </button>
          <button
            onClick={() => setPickOrderTime(true)}
            className="num flex items-center gap-1.5 rounded-full border border-cborder bg-ccard2 px-3.5 py-2.5 text-[14px] font-bold text-csoft transition-colors hover:border-cprimary/50 hover:text-cprimary"
          >
            <Clock size={14} className="text-cprimary" aria-hidden />
            ساعت {fmtTime(orderMin)}
          </button>
        </div>
      )}
      <p className="mt-1.5 text-[11.5px] text-cmuted">{field.hint}</p>

      {/* زمینهٔ اختصاصی — برای مصوبه عنوان جلسه بالاتر آمده و اینجا تکرار نمی‌شود */}
      {field.ctxLabel && !isCouncil && (
        <>
          <label htmlFor="f-ctx" className="mb-1.5 mt-3 block text-[13.5px] font-bold text-csoft">
            {field.ctxLabel} <span className="text-[11px] font-bold text-cmuted">(اختیاری)</span>
          </label>
          {field.ctxOptions ? (
            <div className="flex flex-wrap gap-2">
              {field.ctxOptions.map((opt) => {
                const sel = docContext === opt;
                return (
                  <button
                    key={opt}
                    onClick={() => setDocContext(sel ? "" : opt)}
                    aria-pressed={sel}
                    className={
                      "min-h-[38px] rounded-full border px-3.5 py-2 text-[13.5px] font-bold transition-all active:scale-95 " +
                      (sel ? "border-cprimary bg-cprimary-soft text-cprimary" : "border-cborder bg-ccard2 text-csoft")
                    }
                  >
                    {opt}
                  </button>
                );
              })}
            </div>
          ) : (
            <input
              id="f-ctx"
              value={docContext}
              onChange={(e) => setDocContext(e.target.value)}
              className="w-full rounded-xl border border-cborder bg-ccard2 px-3.5 py-3 text-[15px] font-semibold outline-none transition-colors placeholder:text-cmuted focus:border-cprimary/60"
              placeholder={field.ctxPlaceholder}
            />
          )}
        </>
      )}
    </section>
  );
}
