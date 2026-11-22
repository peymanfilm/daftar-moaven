// انواع مشترک بخش‌های فرم «ثبت و ارجاع دستور جدید» — جدا شده از NewAssignmentOverlay.tsx (فقط انتقال کد)

import { DOC_FIELD } from "@/lib/constants";
import type { DocType } from "@/lib/types";

/** نقش فعلی یک نامزد در چیپ سه‌حالته */
export type RoleState = "none" | "exec" | "cc";

/** نامندهای بخش مشترک «مجری و رونوشت» — مدیرکل‌های فعال + دفتر */
export type Candidate = {
  id: string;
  label: string;
  avatarName: string;
  photo?: string;
  color: string;
};

/** گزینهٔ سریع مهلت — نسبت به تاریخ سند محاسبه می‌شود */
export type QuickDeadlineOption = { label: string; key: string };

/** مشخصات اختصاصی هر نوع سند در فرم — همان نوع مقدار DOC_FIELD */
export type DocField = (typeof DOC_FIELD)[DocType];
