"use client";

// منوی اقدام‌های قابل انجام روی یک تکلیف — بر اساس allowed_actions رکوردی سرور
// (فاز ۳: تصمیم نمایش فقط از خروجی سیاست سرور، نه از رشتهٔ نقش).
// منبع حقیقت نیست — سرور هنگام اجرای هر عمل مجدداً مجوز و مالکیت را بررسی می‌کند.

import {
  Archive,
  BellRing,
  CalendarClock,
  Flag,
  Hourglass,
  Info,
  RotateCcw,
  Trash2,
  TrendingUp,
} from "lucide-react";
import { type Assignment, type AssignmentActions } from "@/lib/types";
import { AdminDialog, EmptyState } from "../ui";
import type { ActionKind } from "./AssignmentActionDialog";

export type { ActionKind } from "./AssignmentActionDialog";

type RowActionItem = {
  kind: ActionKind;
  label: string;
  hint?: string;
  danger?: boolean;
  icon: React.ReactNode;
};

const ACTION_ICONS: Record<ActionKind, React.ReactNode> = {
  progress: <TrendingUp size={15} />,
  ext: <CalendarClock size={15} />,
  "ext-decide": <Hourglass size={15} />,
  "closure-submit": <Flag size={15} />,
  "closure-decide": <Flag size={15} />,
  reminder: <BellRing size={15} />,
  terminate: <Archive size={15} />,
  reopen: <RotateCcw size={15} />,
  delete: <Trash2 size={15} />,
};

/**
 * اقدام‌های قابل انجام برای هر وضعیت — فقط از allowed_actions سرور.
 * نبودِ actions (پاسخ قدیمی/ناقص) → fail-closed: هیچ اقدام مدیریتی نمایش داده نمی‌شود.
 */
function actionsFor(a: Assignment, actions: AssignmentActions | undefined): RowActionItem[] {
  const items: RowActionItem[] = [];
  const canRespond = actions?.canRespond ?? false;
  const canUpdate = actions?.canUpdate ?? false;
  const canDelete = actions?.canDelete ?? false;
  const canDecide = actions?.canDecideExtension ?? false;
  const canRequestExt = actions?.canRequestExtension ?? false;

  if (canRespond && a.status !== "archived") {
    items.push({
      kind: "progress",
      label: "ثبت پیشرفت",
      hint: "درصد پیشرفت و خلاصهٔ آخرین اقدام",
      icon: ACTION_ICONS.progress,
    });
  }
  if (canRequestExt && a.status === "active") {
    items.push({
      kind: "ext",
      label: "درخواست تمدید مهلت",
      hint: "مهلت جدید و دلیل",
      icon: ACTION_ICONS.ext,
    });
  }
  // تصمیم تمدید — فقط با مجوز extensions.approve (معاون؛ سرور هم اعمال می‌کند)
  if (canDecide && a.status === "awaiting_ext" && a.extRequest) {
    items.push({
      kind: "ext-decide",
      label: "تصمیم دربارهٔ تمدید",
      hint: "بررسی درخواست مدیرکل",
      icon: ACTION_ICONS["ext-decide"],
    });
  }
  if (canRespond && a.status === "active" && a.progress >= 100) {
    items.push({
      kind: "closure-submit",
      label: "اعلام پایان اقدام",
      hint: "ارسال به مسئول دفتر برای تایید اختتام",
      icon: ACTION_ICONS["closure-submit"],
    });
  }
  if (canUpdate && a.status === "awaiting_closure") {
    items.push({
      kind: "closure-decide",
      label: "تصمیم دربارهٔ اختتام",
      hint: "تایید و بایگانی یا رد با ثبت نقص",
      icon: ACTION_ICONS["closure-decide"],
    });
  }
  if (canUpdate && a.status !== "archived") {
    items.push({
      kind: "reminder",
      label: "ارسال تذکر پیگیری",
      hint: "یادآوری به مدیرکل مجری",
      icon: ACTION_ICONS.reminder,
    });
  }
  if (canUpdate && a.status === "archived") {
    items.push({
      kind: "reopen",
      label: "بازگشایی تکلیف",
      hint: "بازگشت به چرخهٔ اقدام",
      icon: ACTION_ICONS.reopen,
    });
  }
  if (canUpdate && a.status !== "archived") {
    items.push({
      kind: "terminate",
      label: "تایید نهایی و خاتمهٔ مستقیم",
      hint: "خروج از گردش بدون چرخه",
      danger: true,
      icon: ACTION_ICONS.terminate,
    });
  }
  // حذف تکلیف — مجوز assignments.delete (دفتر)؛ دیالوگ تایید محافظت می‌کند
  if (canDelete) {
    items.push({
      kind: "delete",
      label: "حذف تکلیف",
      hint: "حذف قطعی از سامانه — قابل بازگشت نیست",
      danger: true,
      icon: ACTION_ICONS.delete,
    });
  }
  return items;
}

export function ActionsMenuDialog({
  a,
  actions,
  onClose,
  onPick,
}: {
  a: Assignment;
  /** allowed_actions رکوردی از سرور — مبنای تصمیم نمایش */
  actions?: AssignmentActions;
  onClose: () => void;
  onPick: (kind: ActionKind) => void;
}) {
  const items = actionsFor(a, actions);
  return (
    <AdminDialog open onClose={onClose} title="اقدام‌های تکلیف" subtitle={a.title}>
      <div className="space-y-2">
        {items.length === 0 ? (
          <EmptyState icon={<Info size={20} />} title="اقدامی برای شما روی این تکلیف مجاز نیست" />
        ) : (
          items.map((it) => (
            <button
              key={it.kind}
              type="button"
              onClick={() => onPick(it.kind)}
              className={`flex w-full items-center gap-3 rounded-xl border px-3.5 py-2.5 text-right transition-colors ${
                it.danger
                  ? "border-cdanger/40 bg-cdanger/10 text-cdanger hover:bg-cdanger/15"
                  : "border-cborder bg-ccard2 text-csoft hover:border-cprimary/50"
              }`}
            >
              <span className="shrink-0">{it.icon}</span>
              <span className="min-w-0">
                <span className="block text-[14px] font-bold">{it.label}</span>
                {it.hint && <span className="mt-0.5 block text-[12.5px] text-cmuted">{it.hint}</span>}
              </span>
            </button>
          ))
        )}
      </div>
    </AdminDialog>
  );
}
