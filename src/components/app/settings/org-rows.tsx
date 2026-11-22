"use client";

// ردیف‌های تب سازمانی (ساعات کاری + پیامک + عناوین جلسات مصوبه) — از SettingsScreen جدا شده (تقسیم مکانیکی)
// JSX عیناً از فایل اصلی منتقل شده؛ وضعیت در SettingsScreen باقی است.

import type { Dispatch, SetStateAction } from "react";
import { CalendarDays, ClipboardList, MessageSquareText } from "lucide-react";
import { fmtTime, toFa } from "@/lib/format";
import { Group, Row, SectionLabel } from "./parts";
import type { Settings } from "@/lib/types";

export function SettingsOrgRows({
  settings,
  daysLabel,
  councilTitles,
  setHoursOpen,
  setSmsSheetOpen,
  setTitlesDraft,
  setTitlesOpen,
}: {
  settings: Settings;
  daysLabel: string;
  councilTitles: string[];
  setHoursOpen: Dispatch<SetStateAction<boolean>>;
  setSmsSheetOpen: Dispatch<SetStateAction<boolean>>;
  setTitlesDraft: Dispatch<SetStateAction<string[]>>;
  setTitlesOpen: Dispatch<SetStateAction<boolean>>;
}) {
  return (
    <>
      <SectionLabel>ساعات کاری</SectionLabel>
      <Group>
        <Row
          icon={CalendarDays}
          tone="var(--primary)"
          title="ساعات کاری معاونت"
          sub={
            <span className="num">
              {daysLabel}، {fmtTime(settings.workStart)} تا {fmtTime(settings.workEnd)}
            </span>
          }
          onClick={() => setHoursOpen(true)}
          chevron
        />
      </Group>

      <SectionLabel>پیامک سازمانی</SectionLabel>
      <Group>
        <Row
          icon={MessageSquareText}
          tone="var(--success)"
          title="روش ارسال پیامک"
          sub="دعوت‌نامه و یادآوری — پنل سازمانی یا پل دستگاه (سیم‌کارت شخصی)"
          onClick={() => setSmsSheetOpen(true)}
          chevron
        />
      </Group>

      {/* عناوین جلسات مصوبه — انتخاب سریع در فرم «ثبت دستور» با نوع سند مصوبه (هم‌تراز با وب) */}
      <SectionLabel>عناوین جلسات مصوبه</SectionLabel>
      <Group>
        <Row
          icon={ClipboardList}
          tone="var(--primary)"
          title="عناوین جلسات"
          sub={`${toFa(councilTitles.length)} عنوان — دکمهٔ انتخاب سریع در ثبت مصوبه`}
          onClick={() => {
            setTitlesDraft(councilTitles);
            setTitlesOpen(true);
          }}
          chevron
        />
      </Group>
    </>
  );
}
