"use client";

// ستون خلاصهٔ زنده (دسکتاپ) — پیش‌نمایش رویداد، پیش‌نیازهای ثبت و هشدار تداخل
// از MeetingFormDialog جدا شده (طرح تقسیم، ردیف ۲)

import { AlertTriangle, CalendarDays, CheckCircle2, Circle, Clock3, ListChecks, MapPin, Network } from "lucide-react";
import { meetingBadgeLabel, type MealType, type Meeting, type MeetingType } from "@/lib/types";
import { MEAL_TYPE_LABEL } from "@/lib/sms-templates";
import { clockToMin, fmtTime, toFa } from "@/lib/format";
import { fmtJDateLong } from "@/lib/jalali";
import type { OrgUnit } from "@/lib/admin-api";
import { Badge } from "../../ui";
import { SummaryRow } from "./form-fields";
import type { GuestRow } from "../GuestsEditor";

export function SummaryAside({
  activeTone,
  title,
  date,
  start,
  end,
  location,
  organizerUnitId,
  units,
  type,
  participants,
  guests,
  mealEnabled,
  mealType,
  recurring,
  recurPattern,
  isTeaching,
  filledRequired,
  requiredChecks,
  conflicts,
}: {
  activeTone: { color: string; soft: string };
  title: string;
  date: string;
  start: string;
  end: string;
  location: string;
  organizerUnitId: string;
  units: OrgUnit[];
  type: MeetingType;
  participants: string[];
  guests: GuestRow[];
  mealEnabled: boolean;
  mealType: MealType;
  recurring: boolean;
  recurPattern: "weekly" | "monthly";
  isTeaching: boolean;
  filledRequired: number;
  requiredChecks: { key: string; label: string; ok: boolean }[];
  conflicts: Meeting[];
}) {
  return (
    // ——— ستون خلاصهٔ زنده (دسکتاپ) ———
    <aside className="slim-scroll hidden w-[286px] shrink-0 space-y-3 overflow-y-auto border-s border-cborder bg-ccard2/40 p-3 lg:block">
      <div className="overflow-hidden rounded-2xl border border-cborder bg-ccard shadow-[0_1px_3px_rgba(0,0,0,0.05)]">
        <span className="block h-1 w-full" style={{ background: `linear-gradient(90deg, ${activeTone.color}, ${activeTone.soft})` }} aria-hidden />
        <div className="p-3">
          <p className="text-[11px] font-bold text-cmuted">پیش‌نمایش رویداد</p>
          <h3 className="mt-1 line-clamp-2 text-[14px] font-black leading-6 text-ctext">
            {title.trim() || "بدون عنوان"}
          </h3>
          <div className="mt-2.5 space-y-1.5">
            <SummaryRow icon={<CalendarDays size={13} />}>
              <span className="num">{fmtJDateLong(date)}</span>
            </SummaryRow>
            <SummaryRow icon={<Clock3 size={13} />}>
              <span className="num">
                {fmtTime(clockToMin(start))}–{fmtTime(clockToMin(end))}
              </span>
              <span className="text-cmuted">· {toFa(Math.max(0, clockToMin(end) - clockToMin(start)))} دقیقه</span>
            </SummaryRow>
            <SummaryRow icon={<MapPin size={13} />}>
              <span className="truncate">{location.trim() || "مکان تعیین نشده"}</span>
            </SummaryRow>
            {organizerUnitId && (
              <SummaryRow icon={<Network size={13} />}>
                <span className="truncate">{units.find((u) => u.id === organizerUnitId)?.name}</span>
              </SummaryRow>
            )}
          </div>

          <div className="mt-2.5 flex flex-wrap gap-1.5">
            <Badge tone="primary">{meetingBadgeLabel(type)}</Badge>
            <Badge tone={participants.length ? "success" : "neutral"}>{toFa(participants.length)} نفر داخلی</Badge>
            <Badge tone={guests.length ? "warn" : "neutral"}>{toFa(guests.length)} مهمان</Badge>
            {mealEnabled && <Badge tone="primary">{MEAL_TYPE_LABEL[mealType]}</Badge>}
            {recurring && <Badge tone="neutral">{recurPattern === "weekly" ? "هفتگی" : "ماهانه"}</Badge>}
            {isTeaching && <Badge tone="neutral">تدریس</Badge>}
          </div>
        </div>
      </div>

      <div className="rounded-2xl border border-cborder bg-ccard p-3 shadow-[0_1px_3px_rgba(0,0,0,0.05)]">
        <div className="flex items-center justify-between gap-2">
          <p className="flex items-center gap-1.5 text-[11.5px] font-bold text-cmuted">
            <ListChecks size={13} aria-hidden />
            پیش‌نیازهای ثبت
          </p>
          <span className="num text-[12px] font-extrabold text-csoft">
            {toFa(filledRequired)}/{toFa(requiredChecks.length)}
          </span>
        </div>
        <span className="mt-2 block h-1.5 w-full overflow-hidden rounded-full bg-cmuted/20" aria-hidden>
          <span
            className="block h-full rounded-full transition-all"
            style={{
              width: `${Math.round((filledRequired / Math.max(1, requiredChecks.length)) * 100)}%`,
              background: filledRequired === requiredChecks.length ? "var(--success)" : "var(--primary)",
            }}
          />
        </span>
        <ul className="mt-2 space-y-1.5">
          {requiredChecks.map((c) => (
            <li key={c.key} className="flex items-center gap-1.5 text-[12px] font-bold">
              {c.ok ? (
                <CheckCircle2 size={13} className="text-csuccess" aria-hidden />
              ) : (
                <Circle size={13} className="text-cmuted/60" aria-hidden />
              )}
              <span className={c.ok ? "text-csoft" : "text-cmuted"}>{c.label}</span>
            </li>
          ))}
        </ul>
      </div>

      {conflicts.length > 0 && (
        <div className="rounded-2xl border border-cwarn/40 bg-cwarn/8 p-3">
          <p className="flex items-center gap-1.5 text-[12px] font-extrabold text-cwarn">
            <AlertTriangle size={13} aria-hidden />
            {toFa(conflicts.length)} تداخل زمانی
          </p>
          <p className="mt-1 text-[11.5px] font-semibold leading-5 text-csoft">
            در همین بازه، رویداد دیگری برای افراد انتخاب‌شده ثبت شده است.
          </p>
        </div>
      )}

      <p className="rounded-2xl border border-dashed border-cborder p-3 text-[11.5px] font-semibold leading-5 text-cmuted">
        پس از ثبت، رویداد فوراً در فهرست و تقویم معاونت دیده می‌شود. دعوت و پیامک از همین صفحه، بعد از ثبت، در دسترس است.
      </p>
    </aside>
  );
}
