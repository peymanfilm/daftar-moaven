// انواع و ثابت‌های صفحهٔ «تکالیف» — جدا شده از AssignmentsScreen.tsx (فقط انتقال کد، بدون تغییر منطق)

import { FileText, Gavel, Megaphone, MessageSquareQuote } from "lucide-react";
import type { AssignmentCat, AssignmentView } from "@/lib/url-route";

export type Pane = AssignmentView;

export const PANES: { key: Pane; label: string }[] = [
  { key: "active", label: "فعال" },
  { key: "approvals", label: "تاییدات" },
  { key: "analytics", label: "تحلیل" },
  { key: "archive", label: "آرشیو" },
];

/** کاشی‌های چهار نوع سند — آیکن و توضیح کوتاه */
export const TILES: { key: AssignmentCat; label: string; desc: string; icon: typeof FileText }[] = [
  { key: "note", label: "مکاتبات", desc: "نامه‌های وارده و صادره", icon: FileText },
  { key: "council", label: "مصوبات", desc: "مصوبات جلسات و شوراها", icon: Gavel },
  { key: "memo", label: "ابلاغیه‌ها", desc: "ابلاغیه با ثبت رؤیت", icon: Megaphone },
  { key: "verbal", label: "دستورات شفاهی", desc: "دستورهای ثبت‌شدهٔ شفاهی", icon: MessageSquareQuote },
];
