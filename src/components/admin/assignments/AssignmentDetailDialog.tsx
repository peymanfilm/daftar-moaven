"use client";

// دیالوگ «شناسنامهٔ تکلیف» — معادل وب AssignmentDetailOverlay در اپ موبایل:
// تمام فراداده‌های سند (زمینه، رونوشت، مهلت، خاتمه، تأخیر، تمدید و ...)،
// وضعیت پیشرفت و ورود به اقدام‌های چرخهٔ کارتابل.

import {
  BellRing,
  ClipboardList,
  Pencil,
  TrendingUp,
  UserCheck,
  CalendarClock,
} from "lucide-react";
import {
  ASSIGNMENT_STATUS_LABEL,
  IMPORTANCE_LABEL,
  DOC_TYPE_LABEL,
  type Assignment,
} from "@/lib/types";
import { DOC_FIELD, IMPORTANCE_STYLE } from "@/lib/constants";
import type { ServerUser } from "@/lib/endpoints";
import { dateToKey, fmtJDate } from "@/lib/jalali";
import { fmtTime, fmtStamp, toFa } from "@/lib/format";
import { AdminButton, AdminDialog, Badge } from "../ui";
import { AdminAssignmentExtras } from "./AssignmentExtras";

const FINAL_APPROVER_LABEL: Record<string, string> = {
  deputy: "معاون",
  office: "دفتر",
};

export function AssignmentDetailDialog({
  a,
  users,
  onClose,
  onEdit,
  onOpenActions,
}: {
  a: Assignment;
  users: ServerUser[];
  onClose: () => void;
  onEdit: (a: Assignment) => void;
  onOpenActions: (a: Assignment) => void;
}) {
  const byId: Record<string, string> = {};
  for (const u of users) byId[u.id] = u.name;

  const field = DOC_FIELD[a.docType];
  const imp = IMPORTANCE_STYLE[a.importance];
  const cc = a.ccDgIds.map((id, i) => byId[id] ?? a.ccDgNames?.[i] ?? id);
  // مجریان چندگانه — نام زمان ثبت برای مجری حذف‌شده هم حفظ می‌شود
  const executors = (a.mainDgIds?.length ? a.mainDgIds : [a.mainDgId]).map((id, i) => {
    const stored = a.mainDgNames?.[i];
    return byId[id] ?? stored ?? (i === 0 ? (a.mainDgName ?? a.mainDgId) : (id as string));
  });

  return (
    <AdminDialog open wide onClose={onClose} title="شناسنامهٔ تکلیف" subtitle={a.title}>
      <div className="flex flex-wrap items-center gap-2">
        <span
          className="rounded-full px-2.5 py-1 text-[12.5px] font-bold"
          style={{ background: imp.soft, color: imp.color }}
        >
          {IMPORTANCE_LABEL[a.importance]}
        </span>
        <Badge tone={a.status === "archived" ? "neutral" : a.status === "active" ? "primary" : "warn"}>
          {ASSIGNMENT_STATUS_LABEL[a.status]}
        </Badge>
        <Badge tone="primary">{DOC_TYPE_LABEL[a.docType]}</Badge>
        <span dir="ltr" className="num ms-auto text-left text-[13.5px] font-bold text-csoft">
          {a.letterNo}
        </span>
      </div>

      <div className="mt-3 grid gap-2 rounded-2xl border border-cborder bg-ccard2 p-4 sm:grid-cols-2">
        <MetaRow label={field.dateLabel} value={fmtJDate(a.regDateKey)} />
        <MetaRow
          label={executors.length > 1 ? "مجریان (پاسخگو)" : "مجری (پاسخگو)"}
          value={executors.join("، ")}
          hint={executors.length === 1 ? (a.mainDgRole ?? undefined) : undefined}
        />
        <MetaRow
          label="ثبت‌کننده"
          value={a.createdByName ? `${a.createdByName}${a.createdByRole ? ` · ${a.createdByRole}` : ""}` : "—"}
        />
        <MetaRow label="زمان ثبت" value={fmtJDate(dateToKey(new Date(a.createdAt)))} />
        {field.ctxLabel && <MetaRow label={field.ctxLabel} value={a.docContext || "—"} />}
        {a.docType === "verbal" && a.orderMin != null && (
          <MetaRow label="ساعت دستور" value={fmtTime(a.orderMin)} />
        )}
        <MetaRow label="ادارات کل همکار (رونوشت)" value={cc.length ? cc.join("، ") : "ندارد"} />
        <MetaRow label="مهلت اقدام" value={`${fmtJDate(a.deadlineDateKey)} — ${fmtTime(a.deadlineMin)}`} />
        {a.followUpDateKey && (
          <MetaRow label="موعد پیگیری" value={a.followUpLabel || fmtJDate(a.followUpDateKey)} />
        )}
        {a.closedDateKey && <MetaRow label="تاریخ خاتمه" value={fmtJDate(a.closedDateKey)} />}
        {a.delayDays != null && (
          <MetaRow
            label="تأخیر / تعجیل"
            value={
              a.delayDays === 0
                ? "دقیقاً در مهلت"
                : a.delayDays > 0
                  ? `${toFa(a.delayDays)} روز تأخیر`
                  : `${toFa(Math.abs(a.delayDays))} روز تعجیل`
            }
          />
        )}
        {a.finalApprover && (
          <MetaRow label="تأییدکنندهٔ نهایی" value={FINAL_APPROVER_LABEL[a.finalApprover] ?? a.finalApprover} />
        )}
        <MetaRow label="تعداد تذکرها" value={toFa(a.remindersSent)} />
        <MetaRow label="آخرین به‌روزرسانی" value={fmtStamp(a.updatedAt)} />
      </div>

      {a.extRequest && (
        <div className="mt-3 rounded-2xl border border-cwarn/40 bg-cwarn/10 p-4">
          <p className="flex items-center gap-2 text-[14px] font-extrabold text-cwarn">
            <CalendarClock size={15} />
            درخواست تمدید مهلت
          </p>
          <div className="mt-2 grid gap-2 sm:grid-cols-2">
            <MetaRow label="مهلت درخواستی" value={`${fmtJDate(a.extRequest.newDateKey)} — ${fmtTime(a.extRequest.newMin)}`} />
            <MetaRow label="زمان ثبت درخواست" value={fmtStamp(a.extRequest.requestedAt)} />
          </div>
          <p className="mt-2 text-[13.5px] leading-6 text-csoft">{a.extRequest.reason}</p>
        </div>
      )}

      {a.extRejectedReason && (
        <p className="mt-3 rounded-xl border border-cdanger/40 bg-cdanger/10 px-3 py-2.5 text-[13.5px] font-semibold leading-5 text-cdanger">
          دلیل رد تمدید: {a.extRejectedReason}
        </p>
      )}

      {a.defectNote && (
        <p className="mt-3 rounded-xl border border-cdanger/40 bg-cdanger/10 px-3 py-2.5 text-[13.5px] font-semibold leading-5 text-cdanger">
          نقص ثبت‌شده هنگام رد اختتام: {a.defectNote}
        </p>
      )}

      <div className="mt-3 rounded-2xl border border-cborder bg-ccard2 p-4">
        <div className="flex items-center justify-between">
          <p className="flex items-center gap-2 text-[14px] font-extrabold">
            <TrendingUp size={15} className="text-cprimary" />
            درصد پیشرفت
          </p>
          <span className="num text-[15px] font-extrabold text-cprimary">{toFa(a.progress)}٪</span>
        </div>
        <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-ccard">
          <div className="h-full rounded-full bg-cprimary" style={{ width: `${Math.min(100, Math.max(0, a.progress))}%` }} />
        </div>
        <p className="mt-2.5 whitespace-pre-line text-[13.5px] leading-6 text-csoft">
          <span className="font-bold text-cmuted">شرح اقدام مورد انتظار: </span>
          {a.expectedAction || "—"}
        </p>
        {a.lastAction && (
          <p className="mt-1.5 text-[13.5px] leading-6 text-csoft">
            <span className="font-bold text-cmuted">آخرین اقدام ثبت‌شده: </span>
            {a.lastAction}
          </p>
        )}
      </div>

      <AdminAssignmentExtras assignmentId={a.id} />

      <div className="mt-4 flex flex-wrap justify-end gap-2">
        <AdminButton onClick={() => onEdit(a)}>
          <Pencil size={14} />
          ویرایش
        </AdminButton>
        <AdminButton tone="primary" onClick={() => onOpenActions(a)}>
          <ClipboardList size={14} />
          اقدام‌های چرخهٔ کارتابل
        </AdminButton>
      </div>

      <p className="mt-3 flex items-center gap-1.5 text-[12.5px] text-cmuted">
        <BellRing size={12} />
        <UserCheck size={12} />
        تذکر، تمدید، اختتام، خاتمه و بازگشایی از «اقدام‌های چرخهٔ کارتابل» انجام می‌شود.
      </p>
    </AdminDialog>
  );
}

function MetaRow({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="flex items-start justify-between gap-3 border-b border-cborder/60 pb-1.5 last:border-0">
      <span className="shrink-0 text-[13px] font-bold text-cmuted">
        {label}
        {hint && <span className="block text-[11.5px] font-medium text-cmuted/80">{hint}</span>}
      </span>
      <span className="num text-left text-[13.5px] font-bold text-csoft">{value}</span>
    </div>
  );
}
