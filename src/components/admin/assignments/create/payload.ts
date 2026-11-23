// ساخت payload ثبت/ویرایش تکلیف — از CreateAssignmentDialog جدا شده به‌صورت مکانیکی
// (فقط جابجایی کد): همان شیء قبلی submit، با ورودی‌های صریح به‌جای مقادیر بستهٔ فرم.

import { fmtJDate } from "@/lib/jalali";
import { DOC_FIELD } from "@/lib/constants";
import type { Assignment, CouncilStep, DocType, Importance } from "@/lib/types";
import type { ServerUser } from "@/lib/endpoints";
import { toMinutes } from "./doc-types";

/** ورودی ساخت payload — همان مقادیر محلیِ submit در CreateAssignmentDialog */
export interface AssignmentPayloadInput {
  docType: DocType;
  letterNo: string;
  field: (typeof DOC_FIELD)[DocType];
  regDate: string;
  docContext: string;
  title: string;
  mainDgIds: string[];
  ccDgIds: string[];
  importance: Importance;
  deadlineDate: string;
  deadlineTime: string;
  orderTime: string;
  expectedAction: string;
  councilSubject: string;
  councilText: string;
  councilSteps: CouncilStep[];
  editing: Assignment | undefined;
  boss: ServerUser | undefined;
  execLabels: string[];
}

export function buildAssignmentPayload({
  docType,
  letterNo,
  field,
  regDate,
  docContext,
  title,
  mainDgIds,
  ccDgIds,
  importance,
  deadlineDate,
  deadlineTime,
  orderTime,
  expectedAction,
  councilSubject,
  councilText,
  councilSteps,
  editing,
  boss,
  execLabels,
}: AssignmentPayloadInput) {
  const isCouncil = docType === "council";
  const payload = {
    docType,
    letterNo: (field.hasNum ? letterNo.trim() : "") || "—",
    regDate,
    // مصوبه: موضوع مصوبه اگر پر شده باشد عنوان تکلیف می‌شود؛ وگرنه عنوان جلسه (رفتار پیشین)
    title: isCouncil ? councilSubject.trim() || docContext.trim() : title.trim(),
    mainDgIds,
    importance,
    deadlineDate,
    deadlineMin: toMinutes(deadlineTime),
    expectedAction: expectedAction.trim(),
    cc: ccDgIds,
    ...(docContext.trim() ? { docContext: docContext.trim() } : {}),
    ...(docType === "verbal" ? { orderMin: toMinutes(orderTime) } : {}),
    ...(isCouncil
      ? {
          // تاریخ تصویب همان تاریخ جلسه است؛ مرجع تصویب همان عنوان جلسه
          council: {
            ...(councilSubject.trim() ? { subject: councilSubject.trim() } : {}),
            text: councilText.trim(),
            adoptedDateKey: regDate,
            authority: docContext.trim(),
            steps: councilSteps,
          },
        }
      : {}),
    // موعد پیگیری همان تاریخ مهلت است — هر دو یک کار را در یک باکس انجام می‌دهند
    followUpDate: deadlineDate,
    followUpLabel: `پاسخ تا ${fmtJDate(deadlineDate)}`,
    // بارهای اختصاصی هر نوع سند فقط در «ثبت جدید» ساخته می‌شوند؛ در ویرایش سند موجود
    // دست‌نخورده می‌ماند — ارسال دوبارهٔ circular گیرندگان را بازنشانی می‌کند
    ...(!editing && docType === "verbal"
      ? {
          verbal: {
            issuerLabel: boss?.roleTitle ?? "رئیس سازمان",
            ...(boss ? { issuerPersonId: boss.id } : {}),
            receiverLabel: execLabels.join("، ") || "—",
            receiverPersonId: mainDgIds[0],
            issueDateKey: regDate,
            issueTime: toMinutes(orderTime),
          },
        }
      : {}),
    ...(!editing && docType === "note"
      ? {
          corr: {
            sender: docContext.trim(),
            receiver: "",
            corrKind: "incoming" as const,
            needsReply: false,
          },
        }
      : {}),
    ...(!editing && docType === "memo"
      ? {
          circular: {
            description: title.trim(),
            publishDateKey: regDate,
            source: docContext.trim() || "دبیرخانه معاونت",
            needsAction: true,
            recipients: ccDgIds.map((id) => ({ personId: id, ackStatus: "not_acknowledged" as const })),
          },
        }
      : {}),
    // ماموریت مرتبط در ویرایش بدون تغییر حفظ می‌شود (فرم ویرایش فیلد ماموریت ندارد)
    ...(editing ? { missionId: editing.missionId ?? null } : {}),
  };
  return payload;
}
