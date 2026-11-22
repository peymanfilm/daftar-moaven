"use client";

// ساخت ردیف‌های فهرست و خروجی CSV پنجرهٔ «ابلاغیه‌ها» — توابع خالص
// (جابه‌جایی‌شده از CircularsPane.tsx — فقط-جابه‌جایی، بدون تغییر رفتار)

import { toast } from "sonner";
import { CIRCULAR_STATUS_LABEL, type Assignment, type Person } from "@/lib/types";
import { circularStatusOf, circularAckCounts, circularProgressFromRecipients } from "@/lib/assignment-query";
import { fmtJDate } from "@/lib/jalali";
import { toFa } from "@/lib/format";
import { deadlineInfo } from "@/lib/deadlines";
import type { AssignmentRowSpec } from "./shared";

/** ساخت ردیف‌های کارت/جدول از فهرست فیلترشده */
export function buildCircularRows(
  list: Assignment[],
  now: Date,
  personById: (id: string) => Person,
  myPersonId: string,
  acknowledgeCircular: (id: string, personId: string, note?: string | null) => Promise<void>,
  isCircularLate: (a: Assignment) => boolean,
): AssignmentRowSpec[] {
  return list.flatMap((a) => {
    const circular = a.circular;
    if (!circular) return [];
    const st = circularStatusOf(a, now);
    const counts = circularAckCounts(a);
    const dl = deadlineInfo(a, now);
    const myRecipient = circular.recipients.find((r) => r.personId === myPersonId);
    const needsMyAck = !!myRecipient && myRecipient.ackStatus === "not_acknowledged" && a.status !== "archived";
    const late = isCircularLate(a);
    const row: AssignmentRowSpec = {
      id: a.id,
      title: a.title,
      meta: `ارسال: ${personById(a.mainDgId).name} · ابلاغ: ${fmtJDate(circular.publishDateKey ?? a.regDateKey)}`,
      badge: a.letterNo !== "—" ? a.letterNo : circular.source ?? undefined,
      dg: personById(a.mainDgId),
      execCount: a.mainDgIds?.length ?? 1,
      ccCount: 0,
      statusLabel: CIRCULAR_STATUS_LABEL[st],
      statusTone: st === "completed" ? "success" : st === "in_progress" ? "primary" : "warn",
      deadlineText: dl.text,
      deadlineTone: dl.tone,
      progress: circularProgressFromRecipients(circular.recipients) ?? 0,
      lastAction: circular.result || undefined,
      extraChips: [
        { label: `${toFa(counts.acknowledged)}/${toFa(counts.total)} رؤیت`, tone: "muted" },
        ...(late ? [{ label: "تأخیر", tone: "late" as const }] : []),
      ],
      // تنها عمل مستقیم ردیف: رؤیت/رد ابلاغیهٔ خودم
      rowActions: needsMyAck
        ? [
            {
              label: "رؤیت و تایید",
              tone: "success",
              onClick: () => {
                acknowledgeCircular(a.id, myPersonId, "رؤیت شد");
                toast.success("ابلاغیه رؤیت شد");
              },
            },
            {
              label: "رد",
              tone: "danger",
              onClick: () => {
                acknowledgeCircular(a.id, myPersonId, "رد شد");
                toast.info("ابلاغیه رد شد");
              },
            },
          ]
        : undefined,
    };
    return [row];
  });
}

/** خروجی CSV از فهرست فیلترشده */
export function exportCircularsCsv(
  list: Assignment[],
  now: Date,
  personById: (id: string) => Person,
): void {
  const header = [
    "موضوع",
    "مسئول ارسال",
    "تاریخ ابلاغ",
    "مرجع صادرکننده",
    "تعداد مخاطبان",
    "رؤیت‌شده",
    "رد‌شده",
    "در انتظار",
    "وضعیت کلی",
    "مهلت اقدام",
    "وضعیت مهلت",
    "تاریخ تکمیل",
    "نتیجه",
  ];
  const rows = list.map((a) => {
    const st = circularStatusOf(a, now);
    const counts = circularAckCounts(a);
    return [
      a.title,
      personById(a.mainDgId).name,
      fmtJDate(a.circular?.publishDateKey ?? a.regDateKey),
      a.circular?.source ?? "—",
      String(counts.total),
      String(counts.acknowledged),
      String(counts.declined),
      String(counts.total - counts.acknowledged - counts.declined),
      CIRCULAR_STATUS_LABEL[st],
      fmtJDate(a.deadlineDateKey),
      deadlineInfo(a, now).text,
      a.circular?.completionDateKey ? fmtJDate(a.circular.completionDateKey) : "",
      a.circular?.result ?? "",
    ]
      .map((v) => `"${String(v).replace(/"/g, '""')}"`)
      .join(",");
  });
  const csv = "\uFEFF" + [header.join(","), ...rows].join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "ablagihat.csv";
  link.click();
  URL.revokeObjectURL(url);
  toast.success("خروجی CSV از فهرست فیلترشده دانلود شد");
}
