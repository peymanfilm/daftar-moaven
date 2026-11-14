"use client";

// مودال «تکلیف جدید» — ری‌دیزاین از صفر با اسکیل UI UX Pro Max (نصب‌شده در .agents/skills):
// اصول به‌کاررفته از جست‌وجوهای اسکیل:
//  - افشای تدریجی (Progressive Disclosure): فقط فیلدهای ضروری هر نوع سند دیده می‌شوند و
//    فیلدهای اختیاری مصوبه (متن، مراحل اجرا) داخل «جزئیات مصوبه» جمع‌شده‌اند
//  - حداقل اسکرول: چیدمان دوستونه در دسکتاپ (ستون راست = گیرندگان + مهلت) و حذف متن‌های راهنمای بلند
//  - مجری/رونوشت با چیپ سه‌حالته: هر لمس نقش را عوض می‌کند (مجری ← رونوشت ← بدون نقش) —
//    وضعیت در متن چیپ است نه فقط رنگ (قاعدهٔ «رنگ تنها شاخص نیست»)
//  - خطاها: خطای درون‌خطی زیر همان فیلد + خلاصهٔ خطای فوکوس‌پذیر بالای فرم (role=alert + لینک به فیلد)
//  - پاریتی داده با اپ موبایل: مصوبه ساختار council، نامه ساختار corr، شفاهی verbal و ابلاغیه circular می‌فرستد
// قواعد طرح مطابق AGENTS.md: تخت، بدون گرادیان/سایه، رنگ فقط از توکن‌ها، RTL، وزیرمتن

import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { CalendarDays, FileText, Megaphone, MessageSquareText, Plus, Stamp, Trash2 } from "lucide-react";
import { createAssignment, fetchSettings, updateAssignment } from "@/lib/admin-api";
import { errorMessage } from "@/lib/api";
import {
  DOC_TYPE_LABEL,
  IMPORTANCE_LABEL,
  type Assignment,
  type CouncilStep,
  type DocType,
  type Importance,
} from "@/lib/types";
import { DOC_FIELD } from "@/lib/constants";
import { addDaysKey, addMonthsKey, dateToKey, fmtJDate, fmtJFull } from "@/lib/jalali";
import { minToClock, toFa } from "@/lib/format";
import { JalaliDatePicker } from "@/components/app/Pickers";
import { Avatar } from "@/components/app/Avatar";
import type { ServerUser } from "@/lib/endpoints";
import { AdminButton, AdminDialog, AdminInput, AdminTextarea, inputClass } from "../ui";
import { TimeField } from "../TimeField";

function toMinutes(t: string): number {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + m;
}

/** برچسب‌های گزینهٔ سریع مهلت — مقصد هر گزینه نسبت به «تاریخ سند» حساب می‌شود، نه امروز */
const QUICK_DEADLINE_LABELS = ["۱ روز", "۳ روز", "۱ هفته", "۱ ماه"] as const;

/** تاریخ مقصد یک گزینهٔ سریع نسبت به تاریخ پایه (تاریخ سند/مصوبه) */
function quickDeadlineKey(label: string, base: string): string {
  switch (label) {
    case "۱ روز":
      return addDaysKey(base, 1);
    case "۳ روز":
      return addDaysKey(base, 3);
    case "۱ هفته":
      return addDaysKey(base, 7);
    default:
      // یک ماهِ تقویمی شمسی — نه ۳۰ روز ثابت؛ روزِ مازاد بر طول ماه مقصد به پایان ماه گیر می‌افتد
      return addMonthsKey(base, 1);
  }
}

/** آیکن کارت نوع سند — دستور شفاهی / نامه / مصوبه / ابلاغیه */
const DOC_TYPE_ICON: Record<DocType, typeof FileText> = {
  verbal: MessageSquareText,
  note: FileText,
  council: Stamp,
  memo: Megaphone,
};

/** نقطهٔ رنگی درجه اهمیت — فقط از توکن‌های رنگ طرح */
const IMPORTANCE_DOT: Record<Importance, string> = {
  normal: "bg-cprimary",
  urgent: "bg-cwarn",
  critical: "bg-cdanger",
};

/** یک نامزد مجری/رونوشت — نمایش با «عنوان سمت» و تصویر */
interface Candidate {
  id: string;
  /** عنوان نمایشی — سمت سازمانی (یا «دفتر»)، نه نام شخص */
  label: string;
  /** نام واقعی برای حروف اولِ آواتار در نبود تصویر */
  avatarName: string;
  photo: string | null;
  color: string;
  /** سابقهٔ زمان ثبت که دیگر در فهرست فعال نیست — فقط در ویرایش رندر می‌شود */
  preserved?: boolean;
}

/** نقش فعلی یک نامزد در چیپ سه‌حالته */
type RoleState = "none" | "exec" | "cc";

/**
 * چیپ سه‌حالتهٔ مجری/رونوشت — هر لمس نقش را می‌چرخاند: بدون نقش ← مجری ← رونوشت ← بدون نقش.
 * وضعیت در متن چیپ نوشته می‌شود تا رنگ تنها شاخص نباشد.
 */
function RoleChip({
  candidate,
  state,
  onCycle,
}: {
  candidate: Candidate;
  state: RoleState;
  onCycle: () => void;
}) {
  const { label, avatarName, photo, color, preserved } = candidate;
  const cls =
    state === "exec"
      ? "border-cprimary bg-cprimary text-white"
      : state === "cc"
        ? "border-cprimary/40 bg-cprimary-soft text-cprimary"
        : preserved
          ? "border-cborder bg-ccard2 text-cmuted hover:border-cprimary/40"
          : "border-cborder bg-ccard2 text-csoft hover:border-cprimary/40";
  const text = state === "exec" ? `مجری: ${label}` : state === "cc" ? `رونوشت: ${label}` : label;
  const stateLabel = state === "exec" ? "مجری" : state === "cc" ? "رونوشت" : "بدون نقش";
  return (
    <button
      type="button"
      onClick={onCycle}
      aria-label={`${label} — نقش فعلی: ${stateLabel}؛ با لمس، نقش بعدی اعمال می‌شود`}
      title={stateLabel}
      className={
        "flex min-h-[38px] max-w-full cursor-pointer items-center gap-2 rounded-full border px-3 py-1.5 text-[12.5px] font-bold transition-colors " +
        cls
      }
    >
      <Avatar name={avatarName} color={color} src={photo ?? undefined} size={20} />
      <span className="truncate">{text}</span>
    </button>
  );
}

export function CreateAssignmentDialog({
  users,
  editing,
  onClose,
  onDone,
}: {
  users: ServerUser[];
  /** حالت ویرایش — همان فرم با مقداردهی از تکلیف موجود؛ ثبت با PATCH انجام می‌شود */
  editing?: Assignment;
  onClose: () => void;
  onDone: () => void;
}) {
  const todayKey = dateToKey(new Date());
  const [docType, setDocType] = useState<DocType>(editing?.docType ?? "note");
  // ثبت جدید همیشه با شمارهٔ خالی شروع می‌شود — بدون شمارهٔ نمونه یا مقدار ساختگی
  const [letterNo, setLetterNo] = useState(
    editing ? (editing.letterNo === "—" ? "" : editing.letterNo) : "",
  );
  const [docContext, setDocContext] = useState(editing?.docContext ?? "");
  const [orderTime, setOrderTime] = useState(minToClock(editing?.orderMin ?? 10 * 60));
  const [regDate, setRegDate] = useState(editing?.regDateKey ?? todayKey);
  // مصوبه موضوع ندارد — عنوان جلسه نقش موضوع را می‌گیرد؛ در ویرایش مصوبه، عنوان ذخیره‌شده برمی‌گردد
  const [title, setTitle] = useState(
    editing && editing.docType !== "council" ? editing.title : "",
  );
  // مجریان چندگانه — دادهٔ قدیمی تک‌مجری به‌صورت فهرست یک‌عضوی بارگذاری می‌شود
  const [mainDgIds, setMainDgIds] = useState<string[]>(
    editing?.mainDgIds?.length ? editing.mainDgIds : editing ? [editing.mainDgId] : [],
  );
  const [ccDgIds, setCcDgIds] = useState<string[]>(editing?.ccDgIds ?? []);
  const [importance, setImportance] = useState<Importance>(editing?.importance ?? "normal");
  // در ویرایش، گزینهٔ سریع offset ندارد — مهلت ذخیره‌شده تا انتخاب صریح کاربر دست‌نخورده می‌ماند
  const [deadlineDate, setDeadlineDate] = useState(editing?.deadlineDateKey ?? addDaysKey(todayKey, 7));
  const [quickDeadline, setQuickDeadline] = useState<string | null>(editing ? null : "۱ هفته");
  const [deadlineTime, setDeadlineTime] = useState(minToClock(editing?.deadlineMin ?? 12 * 60));
  const [expectedAction, setExpectedAction] = useState(editing?.expectedAction ?? "");
  // مشخصات اختیاری مصوبه — داخل «جزئیات مصوبه» جمع‌شده تا فرم اصلی کوتاه بماند
  const [councilText, setCouncilText] = useState(editing?.council?.text ?? "");
  // موضوع مصوبه — اگر پر شود عنوان تکلیف در کارتابل همین موضوع می‌شود (جدا از عنوان جلسه)
  const [councilSubject, setCouncilSubject] = useState(editing?.council?.subject ?? "");
  const [councilSteps, setCouncilSteps] = useState<CouncilStep[]>(editing?.council?.steps ?? []);
  const [stepDraft, setStepDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [pickRegDate, setPickRegDate] = useState(false);
  const [pickDeadlineDate, setPickDeadlineDate] = useState(false);
  // خطاهای درون‌خطی زیر همان فیلد + خلاصهٔ فوکوس‌پذیر بالای فرم
  const [errors, setErrors] = useState<Record<string, string>>({});
  const errorSummaryRef = useRef<HTMLDivElement>(null);

  // عناوین جلسات پرتکرار از تنظیمات — برای انتخاب سریع در نوع سند «مصوبه»
  const [councilTitles, setCouncilTitles] = useState<string[]>([]);
  useEffect(() => {
    void (async () => {
      try {
        const s = await fetchSettings();
        setCouncilTitles(s.councilTitles ?? []);
      } catch {
        // تنظیمات در دسترس نیست — فیلد عنوان جلسه متن آزاد می‌ماند
      }
    })();
  }, []);

  const isCouncil = docType === "council";

  const clearError = (key: string) =>
    setErrors((prev) => {
      if (!(key in prev)) {
        return prev;
      }
      const { [key]: _drop, ...rest } = prev;
      return rest;
    });

  // رئیس — صادرکنندهٔ دستور شفاهی در ساختار verbal
  const boss = users.find((u) => u.userRole === "boss" && !u.deleted);
  // مجریان فقط مدیرکل‌های فعال + دفتر — «معاون پژوهش» و سایر نقش‌ها از فهرست حذف شده‌اند (کنترل سروری هم دارد)
  const directors = users.filter((u) => u.userRole === "director" && !u.deleted);
  // گزینهٔ «دفتر» به موجودیت واقعی متصل است: کاربر مسئول دفتر معاونت — مجری یا رونوشت
  const office = users.find((u) => u.userRole === "secretary" && !u.deleted);
  // یک بخش مشترک «مجری و رونوشت» — به‌جای نوشتن دوبارهٔ ادارات کل در دو فهرست
  const candidates: Candidate[] = [
    ...directors.map((d) => ({ id: d.id, label: d.roleTitle, avatarName: d.name, photo: d.photo, color: d.color })),
    ...(office ? [{ id: office.id, label: "دفتر", avatarName: office.name, photo: office.photo, color: office.color }] : []),
  ];
  // در ویرایش: مجریان/رونوشت‌های زمان ثبت که دیگر در فهرست فعال نیستند به‌صورت «حفاظت‌شده» دیده می‌شوند؛
  // نقششان بدون لمس صریح بازنویسی نمی‌شود (هم‌سابق با دیالوگ ویرایش پیشین)
  if (editing) {
    const storedExecIds = editing.mainDgIds?.length ? editing.mainDgIds : [editing.mainDgId];
    const storedExecNames = editing.mainDgNames?.length
      ? editing.mainDgIds?.length
        ? editing.mainDgNames
        : [editing.mainDgName ?? editing.mainDgNames[0] ?? null]
      : [editing.mainDgName ?? null];
    storedExecIds.forEach((id, i) => {
      if (!candidates.some((c) => c.id === id)) {
        const name = storedExecNames[i] ?? id;
        candidates.push({
          id,
          label: `${name} (زمان ثبت)`,
          avatarName: name,
          photo: null,
          color: "var(--cmuted)",
          preserved: true,
        });
      }
    });
    (editing.ccDgIds ?? []).forEach((id, i) => {
      if (!candidates.some((c) => c.id === id)) {
        const name = editing.ccDgNames?.[i] ?? id;
        candidates.push({
          id,
          label: `${name} (زمان ثبت)`,
          avatarName: name,
          photo: null,
          color: "var(--cmuted)",
          preserved: true,
        });
      }
    });
  }
  const candidateById = new Map(candidates.map((c) => [c.id, c]));
  const execLabels = mainDgIds.map((id) => candidateById.get(id)?.label ?? "—");
  const ccLabels = ccDgIds.map((id) => candidateById.get(id)?.label ?? "—");

  const field = DOC_FIELD[docType];

  // گزینه‌های سریع مهلت — مبنای محاسبه «تاریخ سند» است نه امروز (مثلاً ۳ روز بعد از روز مصوبه)
  const deadlineQuick = QUICK_DEADLINE_LABELS.map((label) => ({
    label,
    key: quickDeadlineKey(label, regDate),
  }));

  /** چرخش نقش چیپ: بدون نقش ← مجری ← رونوشت ← بدون نقش */
  const cycleRole = (id: string) => {
    const isExec = mainDgIds.includes(id);
    const isCc = ccDgIds.includes(id);
    if (!isExec && !isCc) {
      setMainDgIds((ids) => [...ids, id]);
      clearError("mainDgIds");
    } else if (isExec) {
      setMainDgIds((ids) => ids.filter((x) => x !== id));
      setCcDgIds((ids) => (ids.includes(id) ? ids : [...ids, id]));
    } else {
      setCcDgIds((ids) => ids.filter((x) => x !== id));
    }
  };
  const roleStateOf = (id: string): RoleState =>
    mainDgIds.includes(id) ? "exec" : ccDgIds.includes(id) ? "cc" : "none";

  /** گزینهٔ سریع مهلت — نسبت به تاریخ سند محاسبه می‌شود؛ انتخاب گزینه «چسبنده» است و
   * با تغییر تاریخ سند، مهلت خودکار جابه‌جا می‌شود. لمس دوبارهٔ همان گزینه انتخاب را برمی‌دارد. */
  const applyQuickDeadline = (label: string) => {
    if (quickDeadline === label) {
      setQuickDeadline(null);
      return;
    }
    setQuickDeadline(label);
    setDeadlineDate(quickDeadlineKey(label, regDate));
  };

  const submit = async () => {
    const next: Record<string, string> = {};
    // مصوبه موضوع ندارد — عنوان جلسه نقش موضوع را می‌گیرد
    if (isCouncil ? !docContext.trim() : !title.trim()) {
      next[isCouncil ? "docContext" : "title"] = isCouncil ? "عنوان جلسه را وارد کنید" : "موضوع را وارد کنید";
    }
    if (mainDgIds.length === 0) next.mainDgIds = "حداقل یک مجری انتخاب کنید";
    if (!expectedAction.trim()) next.expectedAction = "شرح اقدام مورد انتظار را وارد کنید";
    setErrors(next);
    if (Object.keys(next).length > 0) {
      // خلاصهٔ خطا فوکوس‌پذیر است (اسکیل: Focusable Error Summary) — کاربر با کیبورد هم می‌رسد
      requestAnimationFrame(() => errorSummaryRef.current?.focus());
      return;
    }
    setBusy(true);
    try {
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
      await (editing ? updateAssignment(editing.id, payload) : createAssignment(payload));
      toast.success(editing ? "تکلیف ویرایش شد" : "تکلیف ثبت شد");
      onDone();
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setBusy(false);
    }
  };

  const dateButtonClass = `${inputClass} flex items-center justify-between`;

  const labelCls = "mb-1.5 block text-[13px] font-bold text-csoft";
  const errCls = "mt-1.5 text-[12px] font-bold text-cdanger";

  /** بلوک شرح اقدام مورد انتظار — در هر دو ستون‌چینشی انتهای ستون اصلی */
  const expectedActionBlock = (
    <div>
      <label htmlFor="f-action" className={labelCls}>
        شرح اقدام مورد انتظار <span className="text-cdanger" aria-hidden>*</span>
      </label>
      <AdminTextarea
        id="f-action"
        value={expectedAction}
        onChange={(e) => {
          setExpectedAction(e.target.value);
          clearError("expectedAction");
        }}
        rows={3}
        aria-invalid={Boolean(errors.expectedAction)}
        aria-describedby={errors.expectedAction ? "err-action" : undefined}
        className={errors.expectedAction ? "border-cdanger/60" : ""}
        placeholder="اقدام مشخص، خروجی مورد انتظار و محدوده پاسخگویی اداره کل مجری را شرح دهید..."
      />
      {errors.expectedAction && (
        <p id="err-action" role="alert" className={errCls}>
          {errors.expectedAction}
        </p>
      )}
    </div>
  );

  /** بخش مجری و رونوشت — چیپ‌های سه‌حالته در ستون راست */
  const recipientsBlock = (
    <div id="f-mainDgIds" className="rounded-2xl border border-cborder bg-ccard px-3.5 py-3">
      <div className="mb-1 flex items-center justify-between">
        <span className="text-[13px] font-bold text-csoft">
          مجری و رونوشت <span className="text-cdanger" aria-hidden>*</span>
        </span>
        <span className="num text-[12px] font-bold text-cmuted">
          مجری {toFa(mainDgIds.length)} · رونوشت {toFa(ccDgIds.length)}
        </span>
      </div>
      <p className="mb-2 text-[12px] leading-5 text-cmuted">
        هر اداره کل با یک لمس نقش می‌گیرد: مجری ← رونوشت ← بدون نقش. «دفتر» هم می‌تواند مجری باشد.
      </p>
      {candidates.length === 0 ? (
        <p className="rounded-xl border border-dashed border-cborder px-3 py-2.5 text-center text-[12.5px] font-bold text-cmuted">
          مدیرکل فعالی ثبت نشده است — از بخش کاربران اضافه کنید
        </p>
      ) : (
        <div className="flex flex-wrap gap-1.5">
          {candidates.map((c) => (
            <RoleChip key={c.id} candidate={c} state={roleStateOf(c.id)} onCycle={() => cycleRole(c.id)} />
          ))}
        </div>
      )}
      {errors.mainDgIds && (
        <p role="alert" className={errCls}>
          {errors.mainDgIds}
        </p>
      )}
    </div>
  );

  /** بخش مهلت اقدام — گزینه‌های سریع + تاریخ/ساعت در یک باکس فشرده */
  const deadlineBlock = (
    <div className="rounded-2xl border border-cborder bg-ccard px-3.5 py-3">
      <span className={labelCls}>مهلت اقدام</span>
      <div className="flex flex-wrap gap-1.5" role="group" aria-label="گزینه‌های سریع مهلت">
        {deadlineQuick.map((o) => {
          const on = quickDeadline === o.label;
          return (
            <button
              key={o.label}
              type="button"
              aria-pressed={on}
              onClick={() => applyQuickDeadline(o.label)}
              className={
                "min-h-[32px] cursor-pointer rounded-full border px-3 py-1 text-[12.5px] font-bold transition-colors " +
                (on
                  ? "border-cprimary bg-cprimary-soft text-cprimary"
                  : "border-cborder bg-ccard2 text-csoft hover:border-cprimary/40")
              }
            >
              {o.label}
            </button>
          );
        })}
      </div>
      <div className="mt-2 grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => setPickDeadlineDate(true)}
          className={dateButtonClass}
          aria-haspopup="dialog"
          aria-label="تاریخ مهلت اقدام"
        >
          <span className="text-cmuted">
            <CalendarDays size={14} className="text-cprimary" />
          </span>
          <span className="num truncate text-[12.5px] font-bold">{fmtJFull(deadlineDate)}</span>
        </button>
        <TimeField value={deadlineTime} onChange={setDeadlineTime} ariaLabel="ساعت مهلت اقدام" />
      </div>
      <p className="mt-2 text-[12px] leading-5 text-cmuted">
        گزینه‌های سریع نسبت به تاریخ سند محاسبه می‌شوند؛ موعد پیگیری همان تاریخ مهلت است.
      </p>
    </div>
  );

  /** ویرایشگر مراحل اجرای مصوبه — داخل «جزئیات مصوبه» */
  const stepsEditor = (
    <div>
      <span className={labelCls}>مراحل اجرا (اختیاری)</span>
      {councilSteps.length > 0 && (
        <ul className="mb-2 space-y-1">
          {councilSteps.map((s) => (
            <li
              key={s.id}
              className="flex items-center gap-2 rounded-xl border border-cborder bg-ccard2 px-2.5 py-1.5"
            >
              <button
                type="button"
                onClick={() => setCouncilSteps((list) => list.map((x) => (x.id === s.id ? { ...x, done: !x.done } : x)))}
                aria-pressed={s.done}
                aria-label={`${s.done ? "لغو انجام" : "انجام شد"}: ${s.title}`}
                className={
                  "flex h-5 w-5 shrink-0 cursor-pointer items-center justify-center rounded-md border text-[12px] font-bold " +
                  (s.done ? "border-csuccess bg-csuccess/15 text-csuccess" : "border-cborder text-cmuted")
                }
              >
                {s.done ? "✓" : ""}
              </button>
              <span className={"min-w-0 flex-1 truncate text-[12.5px] " + (s.done ? "text-cmuted line-through" : "text-ctext")}>
                {s.title}
              </span>
              <button
                type="button"
                onClick={() => setCouncilSteps((list) => list.filter((x) => x.id !== s.id))}
                aria-label={`حذف مرحله ${s.title}`}
                className="shrink-0 cursor-pointer text-cdanger"
              >
                <Trash2 size={14} aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="flex gap-2">
        <input
          value={stepDraft}
          onChange={(e) => setStepDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              const t = stepDraft.trim();
              if (!t) return;
              setCouncilSteps((list) => [...list, { id: `st-${Date.now()}`, title: t, done: false }]);
              setStepDraft("");
            }
          }}
          placeholder="عنوان مرحلهٔ جدید"
          aria-label="عنوان مرحلهٔ جدید"
          className={inputClass}
        />
        <button
          type="button"
          onClick={() => {
            const t = stepDraft.trim();
            if (!t) return;
            setCouncilSteps((list) => [...list, { id: `st-${Date.now()}`, title: t, done: false }]);
            setStepDraft("");
          }}
          className="flex shrink-0 cursor-pointer items-center gap-1 rounded-xl border border-cborder bg-ccard2 px-3 text-[12.5px] font-bold text-csoft transition-colors hover:border-cprimary/40"
          aria-label="افزودن مرحله"
        >
          <Plus size={14} aria-hidden />
          افزودن
        </button>
      </div>
      <p className="mt-1.5 text-[12px] leading-5 text-cmuted">
        درصد پیشرفت از نسبت مراحل انجام‌شده محاسبه می‌شود.
      </p>
    </div>
  );

  return (
    <AdminDialog
      open
      onClose={onClose}
      wide
      title={editing ? "ویرایش تکلیف" : "تکلیف جدید"}
      subtitle={
        editing
          ? `${DOC_TYPE_LABEL[editing.docType]} — ${editing.letterNo === "—" ? "بدون شماره" : editing.letterNo}`
          : "ثبت و ارجاع تکلیف به کارتابل مدیران"
      }
      footer={
        <>
          <AdminButton onClick={onClose}>انصراف</AdminButton>
          <AdminButton tone="primary" busy={busy} onClick={() => void submit()}>
            {editing ? "ذخیرهٔ تغییرات" : "ثبت تکلیف"}
          </AdminButton>
        </>
      }
    >
      {/* خلاصهٔ خطای فوکوس‌پذیر — مکمل خطاهای درون‌خطی (اسکیل UX: Focusable Error Summary) */}
      {Object.keys(errors).length > 0 && (
        <div
          ref={errorSummaryRef}
          tabIndex={-1}
          role="alert"
          className="mb-4 rounded-xl border border-cdanger/50 bg-cdanger/5 px-3.5 py-2.5 outline-none"
        >
          <p className="text-[13px] font-extrabold text-cdanger">ثبت تکلیف ناقص است:</p>
          <ul className="mt-1 space-y-0.5">
            {Object.entries(errors).map(([k, msg]) => (
              <li key={k}>
                <a
                  href={k === "mainDgIds" ? "#f-mainDgIds" : `#f-${k}`}
                  className="text-[12.5px] font-bold text-cdanger underline underline-offset-2"
                >
                  {msg}
                </a>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_300px]">
        {/* ستون اصلی — نوع سند و مشخصات */}
        <div className="space-y-4">
          {/* نوع سند — انتخاب با کلیک روی کارت */}
          <div>
            <span className={labelCls}>نوع سند</span>
            <div role="radiogroup" aria-label="نوع سند" className="grid grid-cols-4 gap-2">
              {(Object.entries(DOC_TYPE_LABEL) as [DocType, string][]).map(([k, v]) => {
                const on = docType === k;
                const Icon = DOC_TYPE_ICON[k];
                return (
                  <button
                    key={k}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    onClick={() => {
                      setDocType(k);
                      setLetterNo("");
                      setDocContext("");
                      clearError("docContext");
                      clearError("title");
                    }}
                    className={
                      "flex min-h-[52px] cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border px-1 py-2 text-[12.5px] font-extrabold transition-colors " +
                      (on
                        ? "border-cprimary/60 bg-cprimary-soft text-cprimary"
                        : "border-cborder bg-ccard2 text-cmuted hover:border-cprimary/40 hover:text-csoft")
                    }
                  >
                    <Icon size={15} aria-hidden />
                    {v}
                  </button>
                );
              })}
            </div>
          </div>

          {isCouncil ? (
            /* مصوبه — عنوان جلسه نقش موضوع را دارد؛ انتخاب سریع از تنظیمات + متن آزاد */
            <div>
              <label htmlFor="f-context" className={labelCls}>
                {field.ctxLabel} <span className="text-cdanger" aria-hidden>*</span>
              </label>
              {councilTitles.length > 0 && (
                <div className="mb-2 flex flex-wrap gap-1.5" role="group" aria-label="عناوین جلسات پرتکرار">
                  {councilTitles.map((t) => (
                    <button
                      key={t}
                      type="button"
                      aria-pressed={docContext === t}
                      onClick={() => {
                        setDocContext(docContext === t ? "" : t);
                        clearError("docContext");
                      }}
                      className={
                        "max-w-full min-h-[32px] cursor-pointer truncate rounded-full border px-3 py-1 text-[12.5px] font-bold transition-colors " +
                        (docContext === t
                          ? "border-cprimary bg-cprimary-soft text-cprimary"
                          : "border-cborder bg-ccard2 text-cmuted hover:border-cprimary/40 hover:text-csoft")
                      }
                    >
                      {docContext === t ? "✓ " : ""}
                      {t}
                    </button>
                  ))}
                </div>
              )}
              <AdminInput
                id="f-context"
                value={docContext}
                onChange={(e) => {
                  setDocContext(e.target.value);
                  clearError("docContext");
                }}
                aria-invalid={Boolean(errors.docContext)}
                aria-describedby={errors.docContext ? "err-context" : undefined}
                placeholder={field.ctxPlaceholder}
                className={errors.docContext ? "border-cdanger/60" : ""}
              />
              {errors.docContext && (
                <p id="err-context" role="alert" className={errCls}>
                  {errors.docContext}
                </p>
              )}
              <span className="mt-1 block text-[12px] text-cmuted">
                عناوین پرتکرار در «تنظیمات ← عناوین جلسات» مدیریت می‌شود.
              </span>

              {/* موضوع مصوبه — گزینهٔ جدید؛ اگر پر شود عنوان کارتابل همین است */}
              <div className="mt-3">
                <label htmlFor="f-council-subject" className={labelCls}>
                  موضوع مصوبه
                </label>
                <AdminInput
                  id="f-council-subject"
                  value={councilSubject}
                  onChange={(e) => setCouncilSubject(e.target.value)}
                  placeholder="مثال: سامانه‌سازی فرآیند درخواست‌های پژوهشی"
                />
                <span className="mt-1 block text-[12px] text-cmuted">
                  اختیاری — اگر پر شود، عنوان تکلیف در کارتابل و فهرست‌ها همین موضوع می‌شود و عنوان جلسه در «زمینهٔ سند» می‌ماند.
                </span>
              </div>
            </div>
          ) : (
            /* موضوع — برای سایر انواع سند */
            <div>
              <label htmlFor="f-title" className={labelCls}>
                موضوع <span className="text-cdanger" aria-hidden>*</span>
              </label>
              <AdminInput
                id="f-title"
                value={title}
                onChange={(e) => {
                  setTitle(e.target.value);
                  clearError("title");
                }}
                aria-invalid={Boolean(errors.title)}
                aria-describedby={errors.title ? "err-title" : undefined}
                placeholder="مثال: بررسی فرآیند ارتقای رتبه کارکنان"
                className={errors.title ? "border-cdanger/60" : ""}
              />
              {errors.title && (
                <p id="err-title" role="alert" className={errCls}>
                  {errors.title}
                </p>
              )}
            </div>
          )}

          {/* شماره + تاریخ (+ ساعت دستور شفاهی) — یک ردیف فشرده */}
          <div className={"grid grid-cols-1 gap-3 " + (docType === "verbal" ? "sm:grid-cols-2" : field.hasNum ? "sm:grid-cols-3" : "")}>
            {field.hasNum && (
              <div className={docType === "verbal" ? "sm:col-span-2" : ""}>
                <label htmlFor="f-letter" className={labelCls}>
                  {field.numLabel} <span className="text-[11.5px] font-bold text-cmuted">(اختیاری)</span>
                </label>
                <AdminInput
                  id="f-letter"
                  value={letterNo}
                  onChange={(e) => setLetterNo(e.target.value)}
                  placeholder={field.numPlaceholder}
                  dir="ltr"
                  className="num"
                />
              </div>
            )}
            <div className={docType === "verbal" ? "" : field.hasNum ? "sm:col-span-2" : ""}>
              <span className={labelCls}>{field.dateLabel}</span>
              <button
                type="button"
                onClick={() => setPickRegDate(true)}
                className={dateButtonClass}
                aria-haspopup="dialog"
              >
                <span className="text-cmuted">
                  <CalendarDays size={14} className="text-cprimary" />
                </span>
                <span className="num truncate font-bold">{fmtJFull(regDate)}</span>
              </button>
              <span className="mt-1 block text-[12px] text-cmuted">{field.hint}</span>
            </div>
            {docType === "verbal" && (
              <div className="sm:col-span-2">
                <span className={labelCls}>ساعت دستور</span>
                <TimeField value={orderTime} onChange={setOrderTime} ariaLabel="ساعت دستور" />
              </div>
            )}
          </div>

          {/* زمینهٔ اختصاصی نوع سند — فقط برای غیرمصوبه (فرستنده نامه / محل دستور) */}
          {!isCouncil && field.ctxLabel && (
            <div>
              <label htmlFor="f-ctx2" className={labelCls}>
                {field.ctxLabel} <span className="text-[11.5px] font-bold text-cmuted">(اختیاری)</span>
              </label>
              <AdminInput
                id="f-ctx2"
                value={docContext}
                onChange={(e) => setDocContext(e.target.value)}
                placeholder={field.ctxPlaceholder}
              />
            </div>
          )}

          {/* درجه اهمیت — کاشی‌های کلیکی به‌جای کمبوباکس */}
          <div>
            <span className={labelCls}>درجه اهمیت</span>
            <div role="radiogroup" aria-label="درجه اهمیت" className="grid grid-cols-3 gap-2">
              {(Object.entries(IMPORTANCE_LABEL) as [Importance, string][]).map(([k, v]) => {
                const on = importance === k;
                return (
                  <button
                    key={k}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    onClick={() => setImportance(k)}
                    className={
                      "flex min-h-[44px] cursor-pointer items-center justify-center gap-2 rounded-xl border px-2 py-2 text-[13px] font-extrabold transition-colors " +
                      (on
                        ? "border-cprimary/60 bg-cprimary-soft text-cprimary"
                        : "border-cborder bg-ccard2 text-cmuted hover:border-cprimary/40 hover:text-csoft")
                    }
                  >
                    <span className={"h-2 w-2 shrink-0 rounded-full " + IMPORTANCE_DOT[k]} aria-hidden />
                    {v}
                  </button>
                );
              })}
            </div>
          </div>

          {/* مصوبه — جزئیات اختیاری (متن مصوبه + مراحل اجرا) جمع‌شده تا فرم اصلی کوتاه بماند */}
          {isCouncil && (
            <details className="group rounded-2xl border border-cborder bg-ccard px-3.5 py-3 open:bg-ccard2/40">
              <summary className="flex cursor-pointer list-none items-center justify-between text-[13px] font-extrabold text-csoft [&::-webkit-details-marker]:hidden">
                جزئیات مصوبه (اختیاری)
                <span
                  className="text-cmuted transition-transform group-open:rotate-180"
                  aria-hidden
                >
                  ▾
                </span>
              </summary>
              <div className="mt-3 space-y-3 border-t border-cborder/60 pt-3">
                <div>
                  <label htmlFor="f-council-text" className={labelCls}>
                    متن مصوبه (اختیاری)
                  </label>
                  <AdminTextarea
                    id="f-council-text"
                    value={councilText}
                    onChange={(e) => setCouncilText(e.target.value)}
                    rows={3}
                    placeholder="متن کامل مصوبه — بعداً هم از جزئیات تکلیف قابل ثبت است"
                  />
                </div>
                {stepsEditor}
              </div>
            </details>
          )}

          {expectedActionBlock}
        </div>

        {/* ستون کنار — گیرندگان و مهلت (در دسکتاپ کنار، در موبایل زیر) */}
        <div className="space-y-4">
          {recipientsBlock}
          {deadlineBlock}
        </div>
      </div>

      <JalaliDatePicker
        open={pickRegDate}
        onClose={() => setPickRegDate(false)}
        value={regDate}
        onChange={(k) => {
          setRegDate(k);
          // با تغییر تاریخ سند، گزینهٔ سریع فعال دوباره اعمال می‌شود (۳ روز = ۳ روز بعد از تاریخ جدید)
          if (quickDeadline) setDeadlineDate(quickDeadlineKey(quickDeadline, k));
          setPickRegDate(false);
        }}
      />
      <JalaliDatePicker
        open={pickDeadlineDate}
        onClose={() => setPickDeadlineDate(false)}
        value={deadlineDate}
        onChange={(k) => {
          // تاریخ دلخواه مهلت — از حالت گزینهٔ سریع خارج می‌شود
          setDeadlineDate(k);
          setQuickDeadline(null);
          setPickDeadlineDate(false);
        }}
      />
    </AdminDialog>
  );
}
