"use client";

// ساخت ردیف‌های فهرست و خروجی CSV پنجرهٔ «مکاتبات» — توابع خالص
// (جابه‌جایی‌شده از CorrespondencePane.tsx — فقط-جابه‌جایی، بدون تغییر رفتار)

import { toast } from "sonner";
import { CORR_KIND_LABEL, type Assignment, type Person } from "@/lib/types";
import { corrReplyStateOf } from "@/lib/assignment-query";
import { deadlineInfo } from "@/lib/deadlines";
import type { AssignmentRowSpec, ChipTone } from "./shared";

/** ساخت ردیف‌های کارت/جدول از فهرست فیلترشده */
export function buildCorrRows(
  list: Assignment[],
  now: Date,
  personById: (id: string) => Person,
): AssignmentRowSpec[] {
  return list.map((a) => {
    const dl = deadlineInfo(a, now);
    const st = corrReplyStateOf(a, now);
    const tone: ChipTone = st === "late" ? "late" : st === "answered" ? "success" : st === "awaiting" ? "warn" : "muted";
    const label = st === "none" ? "بدون نیاز به پاسخ" : st === "answered" ? "پاسخ‌داده‌شده" : st === "late" ? "تأخیر در پاسخ" : "در انتظار پاسخ";
    return {
      id: a.id,
      title: a.title,
      meta: [a.corr?.sender, a.corr?.receiver].filter(Boolean).length ? `${a.corr?.sender ?? "—"} → ${a.corr?.receiver ?? "—"}` : undefined,
      badge: a.letterNo !== "—" ? a.letterNo : undefined,
      dg: personById(a.mainDgId),
      execCount: a.mainDgIds?.length ?? 1,
      ccCount: a.ccDgIds.length,
      statusLabel: label,
      statusTone: tone,
      deadlineText: dl.text,
      deadlineTone: dl.tone,
      progress: a.progress,
      lastAction: a.corr?.replyNote || undefined,
      extraChips: a.corr ? [{ label: CORR_KIND_LABEL[a.corr.corrKind], tone: "muted" as const }] : [],
    };
  });
}

/** خروجی CSV از فهرست فیلترشده */
export function exportCorrCsv(
  list: Assignment[],
  now: Date,
  personById: (id: string) => Person,
): void {
  const header = ["شماره", "موضوع", "فرستنده", "گیرنده", "نوع", "مسئول پاسخ‌گویی", "تاریخ نامه", "مهلت پاسخ", "وضعیت پاسخ", "تاریخ خاتمه"];
  const rows = list.map((a) => {
    const dl = deadlineInfo(a, now);
    const st = corrReplyStateOf(a, now);
    return [
      a.letterNo,
      a.title,
      a.corr?.sender ?? "",
      a.corr?.receiver ?? "",
      a.corr ? CORR_KIND_LABEL[a.corr.corrKind] : "",
      personById(a.mainDgId).name,
      a.regDateKey,
      a.deadlineDateKey + (a.status !== "archived" ? ` (${dl.text})` : ""),
      st === "answered" ? "پاسخ‌داده‌شده" : st === "late" ? "تأخیر در پاسخ" : st === "awaiting" ? "در انتظار پاسخ" : "بدون نیاز به پاسخ",
      a.closedDateKey ?? "",
    ]
      .map((v) => `"${String(v).replace(/"/g, '""')}"`)
      .join(",");
  });
  const csv = "\uFEFF" + [header.join(","), ...rows].join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "mokatbat.csv";
  link.click();
  URL.revokeObjectURL(url);
  toast.success("خروجی CSV از فهرست فیلترشده دانلود شد");
}
