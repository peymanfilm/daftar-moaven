"use client";

// نوار «ذخیره و انتشار» + «پیش‌نمایش از دید کاربر» — از StatisticsTemplateDesigner جدا شده (طرح تقسیم).
// فقط نمایش‌اند؛ وضعیت و کنش‌ها از مؤلفهٔ اصلی با همان نام‌های محلی قبلی می‌آیند.

import type { Dispatch, SetStateAction } from "react";
import type { TemplateNode } from "@/lib/statistics-template";
import { ChevronLeft, RefreshCw, Save, Send } from "lucide-react";
import {
  uiCard,
  uiField,
  uiLabel,
  uiPrimary,
  uiSecondary } from "@/components/shared/statistics-ui";
import type { DraftNode, TemplateDto } from "./meta";

type SavePublishBarProps = {
  template: TemplateDto;
  writable: boolean;
  dirty: boolean;
  publishReady: boolean;
  saveDraft: (quiet?: boolean) => Promise<boolean>;
  publish: () => Promise<void>;
  busy: boolean;
  nodes: DraftNode[];
};

export function SavePublishBar({
  template, writable, dirty, publishReady, saveDraft, publish, busy, nodes,
}: SavePublishBarProps) {
  return (
    <section className={uiCard}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-[11px] font-semibold leading-5 text-muted">
          {dirty ? "تغییرات ذخیره نشده است." : "همهٔ تغییرات ذخیره شده است."}
          {publishReady && dirty && " انتشار نسخهٔ جدید، گزارش‌های قبلی را دست‌نخورده نگه می‌دارد."}
        </p>
        <div className="flex flex-wrap gap-2">
          <button type="button" className={uiSecondary} onClick={() => void saveDraft()} disabled={busy || !dirty}>
            {busy ? <RefreshCw size={15} className="animate-spin" aria-hidden /> : <Save size={15} aria-hidden />}
            ذخیرهٔ پیش‌نویس
          </button>
          <button type="button" className={uiPrimary} onClick={() => void publish()} disabled={busy || nodes.length === 0}>
            <Send size={15} aria-hidden />
            {template.version > 0 ? "انتشار نسخهٔ جدید" : "انتشار برای کاربران"}
          </button>
        </div>
      </div>
    </section>
  );
}

type PreviewPanelProps = {
  template: TemplateDto;
  previewPath: string[];
  setPreviewPath: Dispatch<SetStateAction<string[]>>;
  nodes: DraftNode[];
  previewSelected: DraftNode | null;
  previewIsLeaf: boolean;
  previewOptions: TemplateNode[];
  setPreviewOpen: Dispatch<SetStateAction<boolean>>;
};

export function PreviewPanel({
  template, previewPath, setPreviewPath, nodes, previewSelected, previewIsLeaf,
  previewOptions, setPreviewOpen,
}: PreviewPanelProps) {
  return (
    <section className={`${uiCard} border-cprimary/40`} aria-label="پیش‌نمایش فرم ثبت">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-cborder pb-3">
        <div>
          <p className="text-xs font-bold text-cprimary">پیش‌نمایش از دید کاربر</p>
          <h2 className="mt-0.5 text-base font-extrabold text-ctext">{template.title}</h2>
        </div>
        <button type="button" className={uiSecondary} onClick={() => setPreviewOpen(false)}>بستن پیش‌نمایش</button>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-1.5 text-xs">
        <span className="font-bold text-cmuted">مسیر:</span>
        {previewPath.map((id, index) => {
          const node = nodes.find((item) => item.id === id);
          return node ? (
            <button key={id} type="button" className="min-h-9 rounded-lg border border-cborder px-2.5 font-bold text-ctext" onClick={() => setPreviewPath(previewPath.slice(0, index + 1))}>
              {node.title}
            </button>
          ) : null;
        })}
      </div>
      {!previewSelected || !previewIsLeaf ? (
        <div className="mt-4 space-y-3">
          <h3 className="text-sm font-bold text-ctext">{previewSelected ? `زیرعنوان‌های «${previewSelected.title}»` : "چه گزارشی را می‌خواهید ثبت کنید؟"}</h3>
          {previewOptions.length === 0 ? (
            <p className="rounded-xl border border-cborder bg-ccard2 p-4 text-sm text-cmuted">برای پیش‌نمایش، ابتدا عنوان‌های گزارش را کامل کنید.</p>
          ) : (
            <div className="grid gap-2 sm:grid-cols-2">
              {previewOptions.map((option) => (
                <button key={option.id} type="button" className="flex min-h-12 items-center justify-between rounded-xl border border-cborder px-4 text-right text-sm font-bold text-ctext hover:bg-ccard2" onClick={() => setPreviewPath((current) => [...current, option.id])}>
                  {option.title}<ChevronLeft size={16} aria-hidden />
                </button>
              ))}
            </div>
          )}
        </div>
      ) : (
        <div className="mt-4 max-w-xl space-y-3">
          <div>
            <h3 className="text-base font-extrabold text-ctext">ثبت اطلاعات برای «{previewSelected.title}»</h3>
            <p className="mt-1 text-xs text-cmuted">{template.title} / {previewPath.map((id) => nodes.find((node) => node.id === id)?.title).filter(Boolean).join(" / ")}</p>
          </div>
          {previewSelected.fields.length === 0 ? (
            <p className="rounded-xl border border-cwarn/30 bg-cwarn/10 p-3 text-sm text-cwarn">برای این عنوان هنوز فیلدی تعریف نشده است.</p>
          ) : previewSelected.fields.map((field) => (
            <label key={field.key} className="block">
              <span className={uiLabel}>{field.label}{field.required ? " *" : ""}</span>
              <input className={uiField} type={field.kind === "number" ? "number" : "text"} placeholder={field.hint || field.label} />
            </label>
          ))}
          <button type="button" disabled className={uiPrimary}>ثبت آمار (پیش‌نمایش)</button>
        </div>
      )}
      {previewPath.length > 0 && !previewIsLeaf && (
        <button type="button" className={`${uiSecondary} mt-3`} onClick={() => setPreviewPath((current) => current.slice(0, -1))}>بازگشت به زیرعنوان‌های قبلی</button>
      )}
    </section>
  );
}
