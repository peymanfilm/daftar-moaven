"use client";

import type { Dispatch, SetStateAction } from "react";
import { Bookmark, ChevronLeft, Pencil, RefreshCw, Search, Trash2, Users, X } from "lucide-react";
import type { MeetingTemplate, ServerUser } from "@/lib/endpoints";
import { meetingBadgeLabel } from "@/lib/types";
import { fmtTime, toFa } from "@/lib/format";
import { fmtJDate } from "@/lib/jalali";
import { dayKeyInTz } from "@/lib/now";

export function TemplateList({
  templates,
  filtered,
  loading,
  query,
  setQuery,
  isOffice,
  me,
  onSelect,
  onClose,
  openEdit,
  setDeleting,
}: {
  templates: MeetingTemplate[] | null;
  filtered: MeetingTemplate[];
  loading: boolean;
  query: string;
  setQuery: Dispatch<SetStateAction<string>>;
  isOffice: boolean;
  me: ServerUser | null;
  onSelect: (t: MeetingTemplate) => void;
  onClose: () => void;
  openEdit: (t: MeetingTemplate) => void;
  setDeleting: Dispatch<SetStateAction<MeetingTemplate | null>>;
}) {
  return (
    <>
        {/* جست‌وجوی الگوها */}
        {(templates?.length ?? 0) > 0 && (
          <div className="relative mb-3">
            <Search size={15} className="absolute right-3 top-1/2 -translate-y-1/2 text-cmuted" aria-hidden />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              type="search"
              placeholder="جست‌وجو در نام، عنوان، مکان…"
              aria-label="جست‌وجوی الگوها"
              className="w-full rounded-xl border border-cborder bg-ccard2 py-2.5 pl-9 pr-9 text-[13.5px] font-semibold outline-none placeholder:text-cmuted/70 focus:border-cprimary/60"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery("")}
                className="absolute left-2.5 top-1/2 flex h-6 w-6 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full bg-ccard text-cmuted"
                aria-label="پاک‌کردن جست‌وجو"
              >
                <X size={12} aria-hidden />
              </button>
            )}
          </div>
        )}

        {loading ? (
          <div className="flex items-center justify-center gap-2 py-10 text-[13px] font-bold text-cmuted">
            <RefreshCw size={15} className="animate-spin" aria-hidden />
            در حال بارگذاری الگوها…
          </div>
        ) : (templates?.length ?? 0) === 0 ? (
          <div className="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-cborder bg-ccard2 px-4 py-8 text-center">
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-cprimary-soft">
              <Bookmark size={20} className="text-cprimary" aria-hidden />
            </span>
            <p className="text-[14px] font-extrabold text-ctext">هنوز الگویی ذخیره نشده</p>
            <p className="max-w-[260px] text-[12px] leading-5 text-cmuted">
              همین حالا با «الگوی جدید» بسازید، یا رویدادهای پرتکرار را یک‌بار کامل ثبت کنید و از صفحهٔ جزئیات یا
              مرحلهٔ آخر فرم، «ذخیره به‌عنوان الگو» را بزنید.
            </p>
          </div>
        ) : filtered.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-cborder bg-ccard2 px-4 py-6 text-center text-[13px] font-bold text-cmuted">
            الگویی با این عبارت پیدا نشد.
          </div>
        ) : (
          <ul className="space-y-2">
            {filtered.map((t) => (
              <li key={t.id} className="flex items-stretch gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onSelect(t);
                    onClose();
                  }}
                  className="flex min-h-[64px] min-w-0 flex-1 cursor-pointer items-center gap-3 rounded-xl border border-cborder bg-ccard2 px-3 py-2.5 text-right transition-all hover:border-cprimary/50 active:scale-[0.99]"
                  aria-label={`استفاده از الگو ${t.name}`}
                >
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-cprimary-soft">
                    <Bookmark size={17} className="text-cprimary" aria-hidden />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[14px] font-extrabold text-ctext">{t.name}</span>
                    <span className="mt-0.5 flex items-center gap-1.5 truncate text-[11.5px] font-bold text-cmuted">
                      <span className="num">
                        {fmtTime(t.start)}–{fmtTime(t.end)}
                      </span>
                      · {meetingBadgeLabel(t.type)}
                      ·{" "}
                      <span className="num flex items-center gap-0.5">
                        <Users size={10} aria-hidden />
                        {toFa(t.participants?.length ?? 0)}
                      </span>
                      {t.lastUsedAt ? (
                        <span className="num">
                          · آخرین استفاده {fmtJDate(dayKeyInTz(new Date(t.lastUsedAt)), { withYear: false })}
                        </span>
                      ) : null}
                    </span>
                  </span>
                  <ChevronLeft size={16} className="shrink-0 text-cmuted" aria-hidden />
                </button>
                {(isOffice || t.createdById === me?.id) && (
                  <>
                    <button
                      type="button"
                      onClick={() => openEdit(t)}
                      className="flex w-11 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-cborder bg-ccard2 text-cmuted transition-colors hover:border-cprimary/50 hover:text-cprimary"
                      aria-label={`ویرایش الگو ${t.name}`}
                    >
                      <Pencil size={15} aria-hidden />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleting(t)}
                      className="flex w-11 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-cborder bg-ccard2 text-cmuted transition-colors hover:border-cdanger/40 hover:text-cdanger"
                      aria-label={`حذف الگو ${t.name}`}
                    >
                      <Trash2 size={15} aria-hidden />
                    </button>
                  </>
                )}
              </li>
            ))}
          </ul>
        )}
    </>
  );
}
