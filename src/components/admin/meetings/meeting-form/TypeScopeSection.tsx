"use client";

// مرحلهٔ «نوع و دامنه» + ثبت سریع با الگوها — از MeetingFormDialog جدا شده (طرح تقسیم، ردیف ۲)

import type { Dispatch, SetStateAction } from "react";
import { Bookmark, Building2, CheckCircle2, ChevronLeft, Globe, Tag } from "lucide-react";
import { fetchMeetingTemplates, type MeetingTemplate } from "@/lib/admin-api";
import { meetingBadgeLabel, type MeetingScope, type MeetingType } from "@/lib/types";
import { fmtTime, toFa } from "@/lib/format";
import {
  CATEGORIES,
  JALASEH_SUBTYPES,
  SUBTYPE_SHORT,
  type TopCategory,
} from "@/components/app/create-meeting/config";
import { ACCENTS, CATEGORY_TONES } from "./constants";
import { Section } from "./form-fields";

export function TypeScopeSection({
  step,
  type,
  topCategory,
  scope,
  templates,
  templatesLoading,
  setTemplates,
  setTemplatesLoading,
  applyTemplateToForm,
  applyCategory,
  applyScope,
  setType,
}: {
  step: number;
  type: MeetingType;
  topCategory: TopCategory;
  scope: MeetingScope;
  templates: MeetingTemplate[] | null;
  templatesLoading: boolean;
  setTemplates: Dispatch<SetStateAction<MeetingTemplate[] | null>>;
  setTemplatesLoading: Dispatch<SetStateAction<boolean>>;
  applyTemplateToForm: (t: MeetingTemplate) => void;
  applyCategory: (cat: TopCategory) => void;
  applyScope: (s: MeetingScope) => void;
  setType: Dispatch<SetStateAction<MeetingType>>;
}) {
  return (
    <Section
      id="type"
      open={step === 0}
      tone="primary"
      icon={<Tag size={15} />}
      title="نوع و دامنه"
      hint="دسته‌بندی رویداد و سطح برگزاری"
      status={meetingBadgeLabel(type)}
    >
      {/* ثبت سریع — الگوهای رویدادهای پرتکرار با تاریخ نامنظم */}
      <details
        className="rounded-xl border border-cborder bg-ccard2"
        onToggle={(e) => {
          const open = (e.target as HTMLDetailsElement).open;
          if (open && templates === null && !templatesLoading) {
            setTemplatesLoading(true);
            void fetchMeetingTemplates()
              .then(setTemplates)
              .catch(() => setTemplates([]))
              .finally(() => setTemplatesLoading(false));
          }
        }}
      >
        <summary className="flex cursor-pointer select-none items-center gap-2 px-3 py-2.5 text-[13px] font-extrabold text-csoft">
          <Bookmark size={15} className="text-cprimary" aria-hidden />
          استفاده از الگو — ثبت سریع رویدادهای پرتکرار
          <span className="ms-auto rounded-full bg-ccard px-2 py-0.5 text-[10.5px] font-bold text-cmuted">
            اختیاری
          </span>
        </summary>
        <div className="space-y-1.5 px-2.5 pb-2.5">
          {templatesLoading && (
            <p className="py-3 text-center text-[12px] font-bold text-cmuted">در حال بارگذاری الگوها…</p>
          )}
          {!templatesLoading && (templates?.length ?? 0) === 0 && (
            <p className="py-3 text-center text-[12px] leading-5 text-cmuted">
              هنوز الگویی ذخیره نشده است. پس از ثبت یک رویداد، از مرحلهٔ آخر فرم
              «ذخیره به‌عنوان الگو» را بزنید تا دفعهٔ بعد سریع ثبت شود.
            </p>
          )}
          {templates?.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => applyTemplateToForm(t)}
              className="flex w-full items-center gap-2 rounded-lg border border-cborder bg-ccard px-2.5 py-2 text-right transition-colors hover:border-cprimary/50"
            >
              <Bookmark size={14} className="shrink-0 text-cprimary" aria-hidden />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[13px] font-extrabold text-ctext">{t.name}</span>
                <span className="num block truncate text-[11px] font-bold text-cmuted">
                  {fmtTime(t.start)}–{fmtTime(t.end)} · {meetingBadgeLabel(t.type)} ·{" "}
                  {toFa(t.participants?.length ?? 0)} نفر
                </span>
              </span>
              <ChevronLeft size={14} className="shrink-0 text-cmuted" aria-hidden />
            </button>
          ))}
          <p className="px-1 pt-1 text-[10.5px] leading-4 text-cmuted">
            با اعمال الگو، همه‌چیز قابل ویرایش است؛ تاریخ اجرای جدید را خودتان تعیین می‌کنید.
          </p>
        </div>
      </details>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {CATEGORIES.map((c) => {
          const selected = c.key === topCategory;
          const tone = ACCENTS[CATEGORY_TONES[c.key]];
          const Icon = c.icon;
          return (
            <button
              key={c.key}
              type="button"
              onClick={() => applyCategory(c.key)}
              aria-pressed={selected}
              style={selected ? { borderColor: tone.color, background: tone.soft, color: tone.color } : undefined}
              className={`relative flex min-h-[62px] items-center justify-center gap-2 rounded-xl border px-2 text-[13px] font-bold transition-colors ${
                selected ? "shadow-sm" : "border-cborder bg-ccard text-csoft hover:border-cprimary/40 hover:text-ctext"
              }`}
            >
              <Icon size={16} aria-hidden />
              {c.label}
              {selected && (
                <CheckCircle2
                  size={13}
                  className="absolute top-1.5 end-1.5"
                  style={{ color: tone.color }}
                  aria-hidden
                />
              )}
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => applyScope("internal")}
          aria-pressed={scope === "internal"}
          style={
            scope === "internal"
              ? { borderColor: ACCENTS.primary.color, background: ACCENTS.primary.soft, color: ACCENTS.primary.color }
              : undefined
          }
          className={`flex min-h-[46px] items-center justify-center gap-2 rounded-xl border px-3 text-[13px] font-bold transition-colors ${
            scope === "internal" ? "shadow-sm" : "border-cborder bg-ccard text-csoft hover:border-cprimary/40"
          }`}
        >
          <Building2 size={15} aria-hidden />
          درون سازمانی
        </button>
        <button
          type="button"
          onClick={() => applyScope("external")}
          aria-pressed={scope === "external"}
          style={
            scope === "external"
              ? { borderColor: ACCENTS.info.color, background: ACCENTS.info.soft, color: ACCENTS.info.color }
              : undefined
          }
          className={`flex min-h-[46px] items-center justify-center gap-2 rounded-xl border px-3 text-[13px] font-bold transition-colors ${
            scope === "external" ? "shadow-sm" : "border-cborder bg-ccard text-csoft hover:border-cprimary/40"
          }`}
        >
          <Globe size={15} aria-hidden />
          برون سازمانی
        </button>
      </div>

      {topCategory === "jalaseh" && scope === "internal" && (
        <div>
          <p className="mb-1.5 text-[12px] font-bold text-cmuted">سطح برگزاری</p>
          <div className="flex flex-wrap gap-2">
            {JALASEH_SUBTYPES.map((t) => {
              const selected = type === t;
              return (
                <button
                  key={t}
                  type="button"
                  onClick={() => setType(t)}
                  aria-pressed={selected}
                  className={`min-h-[38px] rounded-xl border px-3.5 text-[12.5px] font-bold transition-colors ${
                    selected
                      ? "border-cprimary bg-cprimary-soft text-cprimary"
                      : "border-cborder bg-ccard text-csoft hover:border-cprimary/40"
                  }`}
                >
                  {SUBTYPE_SHORT[t]}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </Section>
  );
}
