"use client";

// ساخت ردیف‌های فهرست و خروجی CSV پنجرهٔ «مصوبات» — توابع خالص
// (جابه‌جایی‌شده از CouncilsPane.tsx — فقط-جابه‌جایی، بدون تغییر رفتار)

import { toast } from "sonner";
import type { Assignment, Person } from "@/lib/types";
import { councilProgressFromSteps } from "@/lib/assignment-query";
import { fmtJDate } from "@/lib/jalali";
import { toFa } from "@/lib/format";
import { deadlineInfo } from "@/lib/deadlines";
import type { AssignmentRowSpec } from "./shared";
import { councilStateOf } from "./CouncilsMeta";

/** ساخت ردیف‌های کارت/جدول از فهرست فیلترشده */
export function buildCouncilRows(
  list: Assignment[],
  now: Date,
  personById: (id: string) => Person,
): AssignmentRowSpec[] {
  return list.map((a) => {
    const dl = deadlineInfo(a, now);
    const st = councilStateOf(a, now);
    const steps = a.council?.steps ?? [];
    const doneSteps = steps.filter((x) => x.done).length;
    return {
      id: a.id,
      // موضوع واقعی مصوبه — اگر «موضوع مصوبه» ثبت شده باشد همان نمایش داده می‌شود
      title: a.council?.subject ?? a.title,
      meta:
        (steps.length > 0
          ? `تصویب: ${fmtJDate(a.council?.adoptedDateKey ?? a.regDateKey)} — فازها: ${toFa(doneSteps)}/${toFa(steps.length)}`
          : `تصویب: ${fmtJDate(a.council?.adoptedDateKey ?? a.regDateKey)}`) +
        (a.council?.planTitle ? ` — طرح: ${a.council.planTitle}` : ""),
      badge: a.council?.authority ?? undefined,
      dg: personById(a.mainDgId),
      execCount: a.mainDgIds?.length ?? 1,
      ccCount: a.ccDgIds.length,
      statusLabel: st === "done" ? "تکمیل‌شده" : st === "late" ? "دارای تأخیر" : "باز / در حال اجرا",
      statusTone: st === "done" ? "success" : st === "late" ? "late" : "primary",
      deadlineText: dl.text,
      deadlineTone: dl.tone,
      progress: councilProgressFromSteps(a.council) ?? a.progress,
      lastAction: a.lastAction || undefined,
    };
  });
}

/** خروجی CSV از فهرست فیلترشده */
export function exportCouncilsCsv(
  list: Assignment[],
  now: Date,
  personById: (id: string) => Person,
): void {
  const header = ["موضوع", "طرح مرتبط", "مرجع تصویب", "تاریخ تصویب", "مسئول اجرا", "مهلت اجرا", "پیشرفت", "وضعیت", "فازهای انجام‌شده", "تاریخ تکمیل", "نتیجه نهایی"];
  const rows = list.map((a) => {
    const st = councilStateOf(a, now);
    const steps = a.council?.steps ?? [];
    return [
      // موضوع مصوبه اگر ثبت شده باشد همان است؛ وگرنه عنوان تکلیف (رفتار پیشین)
      a.council?.subject ?? a.title,
      a.council?.planTitle ?? "—",
      a.council?.authority ?? "—",
      fmtJDate(a.council?.adoptedDateKey ?? a.regDateKey),
      personById(a.mainDgId).name,
      fmtJDate(a.deadlineDateKey),
      `${a.progress}٪`,
      st === "done" ? "تکمیل‌شده" : st === "late" ? "دارای تأخیر" : "باز/در حال اجرا",
      steps.length > 0 ? `${steps.filter((x) => x.done).length} از ${steps.length}` : "—",
      a.closedDateKey ? fmtJDate(a.closedDateKey) : "",
      a.council?.finalResult ?? "",
    ]
      .map((v) => `"${String(v).replace(/"/g, '""')}"`)
      .join(",");
  });
  const csv = "\uFEFF" + [header.join(","), ...rows].join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "masobat.csv";
  link.click();
  URL.revokeObjectURL(url);
  toast.success("خروجی CSV از فهرست فیلترشده دانلود شد");
}
