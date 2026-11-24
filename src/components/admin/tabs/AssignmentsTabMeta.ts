// ثابت‌ها، نوع‌های فیلتر و نگاشت‌های نمایشی مشترک تب تکالیف — از
// AssignmentsTab به‌صورت مکانیکی منتقل شده‌اند (منطق دست‌نخورده).

import { FileText, Megaphone, MessageSquareText, Stamp } from "lucide-react";
import type { AssignmentStatus, DocType, Importance } from "@/lib/types";

export type StatusFilter = "" | AssignmentStatus;
export type ImportanceFilter = "" | Importance;
export type AssignmentSort = "deadline" | "created" | "priority" | "title" | "status" | "progress";

export const PAGE_SIZE = 10;

/** دسته‌های تکالیف — برچسب جمع، هم‌راستا با صفحهٔ تکالیف در اپ موبایل */
export const CAT_LABEL: Record<DocType, string> = {
  note: "مکاتبات",
  council: "مصوبات",
  memo: "ابلاغیه‌ها",
  verbal: "دستورات شفاهی",
};

export const CAT_ORDER: DocType[] = ["note", "council", "memo", "verbal"];

/** آیکن نوع سند در ستون موضوع — هم‌آیکن با فرم «تکلیف جدید» */
export const DOC_TYPE_ICON: Record<DocType, typeof FileText> = {
  note: FileText,
  council: Stamp,
  memo: Megaphone,
  verbal: MessageSquareText,
};

export const STATUS_TONE: Record<AssignmentStatus, "primary" | "warn" | "success" | "neutral"> = {
  active: "primary",
  awaiting_ext: "warn",
  awaiting_closure: "warn",
  archived: "neutral",
};
