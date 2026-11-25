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
//
// بخش‌های نمایشی به‌صورت مکانیکی (فقط جابجایی کد) به هم‌سایه‌ها منتقل شده‌اند:
// AssignmentDocTypeFields، AssignmentCouncilDetails، AssignmentExpectedActionBlock،
// AssignmentRecipientsBlock، AssignmentDeadlineBlock، AssignmentErrorSummary،
// AssignmentDatePickers (+ helpers در create/: candidates، form-classes، payload).

import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { createAssignment, fetchSettings, updateAssignment } from "@/lib/admin-api";
import { errorMessage } from "@/lib/api";
import {
 DOC_TYPE_LABEL,
 type Assignment,
 type CouncilStep,
 type DocType,
 type Importance,
} from "@/lib/types";
import { DOC_FIELD } from "@/lib/constants";
import { addDaysKey,  dateToKey } from "@/lib/jalali";
import { minToClock } from "@/lib/format";
import type { ServerUser } from "@/lib/endpoints";
import { AdminButton, AdminDialog } from "../ui";
import { QUICK_DEADLINE_LABELS, quickDeadlineKey, type RoleState } from "./create/doc-types";
import { buildCandidates } from "./create/candidates";
import { buildAssignmentPayload } from "./create/payload";
import { AssignmentDocTypeFields, AssignmentDocTypeChooser } from "./AssignmentDocTypeFields";
import { AssignmentCouncilDetails } from "./AssignmentCouncilDetails";
import { AssignmentExpectedActionBlock } from "./AssignmentExpectedActionBlock";
import { AssignmentRecipientsBlock } from "./AssignmentRecipientsBlock";
import { AssignmentDeadlineBlock } from "./AssignmentDeadlineBlock";
import { AssignmentErrorSummary } from "./AssignmentErrorSummary";
import { AssignmentDatePickers } from "./AssignmentDatePickers";
import { CouncilSessionBatchForm, type CouncilSessionBatchHandle } from "./CouncilSessionBatchForm";
import { MemoDirectiveForm, type MemoDirectiveHandle } from "./MemoDirectiveForm";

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
  const [importance] = useState<Importance>(editing?.importance ?? "normal");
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
  // مصوبهٔ جدید — شیوهٔ جلسه‌محور: مشخصات جلسه یک‌بار، تک‌تک مصوبات در همان فرم،
  // ثبت نهایی یک‌باره (تراکنش اتمیک). ویرایش مصوبه با فرم تکی قبلی ادامه دارد.
  const batchCouncil = isCouncil && (!editing || editing.docType === "council");
  const batchRef = useRef<CouncilSessionBatchHandle>(null);
  const [batchBusy, setBatchBusy] = useState(false);
  // ابلاغیه — شیوهٔ اداره‌کل‌محور (هم‌ساختار فرم مصوبات): اداره کل نخستین فیلد الزامی،
  // تاریخ ابلاغ/مهلت فقط شمسی و بندهای پویا؛ ثبت اتمیک با /api/assignments/memo-directive
  const batchMemo = docType === "memo" && (!editing || editing.docType === "memo");
  const memoRef = useRef<MemoDirectiveHandle>(null);
  const [memoBusy, setMemoBusy] = useState(false);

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
  const candidates = buildCandidates(users, editing);
  const candidateById = new Map(candidates.map((c) => [c.id, c]));
  const execLabels = mainDgIds.map((id) => candidateById.get(id)?.label ?? "—");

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
      const payload = buildAssignmentPayload({
        docType, letterNo, field, regDate, docContext, title, mainDgIds, ccDgIds, importance, deadlineDate,
        deadlineTime, orderTime, expectedAction, councilSubject, councilText, councilSteps, editing, boss, execLabels,
      });
      await (editing ? updateAssignment(editing.id, payload) : createAssignment(payload));
      toast.success(editing ? "تکلیف ویرایش شد" : "تکلیف ثبت شد");
      onDone();
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setBusy(false);
    }
  };

  return (
    <AdminDialog
      open
      onClose={onClose}
      wide
      title={editing ? "ویرایش تکلیف" : "تکلیف جدید"}
      subtitle={
        editing
          ? `${DOC_TYPE_LABEL[editing.docType]} — ${editing.letterNo === "—" ? "بدون شماره" : editing.letterNo}`
          : batchCouncil
            ? "ثبت جلسهٔ شورا — عنوان جلسه و تاریخ یک‌بار، همهٔ مصوبات با یک ثبت"
            : batchMemo
              ? "ثبت ابلاغیه — اداره کل و مشخصات یک‌بار، بندها در همان فرم"
              : "ثبت و ارجاع تکلیف به کارتابل مدیران"
      }
      footer={
        batchCouncil ? (
          <>
            <AdminButton onClick={onClose}>انصراف</AdminButton>
            <AdminButton tone="primary" busy={batchBusy} onClick={() => batchRef.current?.submit()}>
              {editing ? "ذخیرهٔ تغییرات" : "ثبت مصوبات جلسه"}
            </AdminButton>
          </>
        ) : batchMemo ? (
          <>
            <AdminButton onClick={onClose}>انصراف</AdminButton>
            <AdminButton tone="primary" busy={memoBusy} onClick={() => memoRef.current?.submit()}>
              {editing ? "ذخیرهٔ تغییرات" : "ثبت ابلاغیه"}
            </AdminButton>
          </>
        ) : (
          <>
            <AdminButton onClick={onClose}>انصراف</AdminButton>
            <AdminButton tone="primary" busy={busy} onClick={() => void submit()}>
              {editing ? "ذخیرهٔ تغییرات" : "ثبت تکلیف"}
            </AdminButton>
          </>
        )
      }
    >
      {batchCouncil ? (
        /* مصوبهٔ جدید — فرم جلسه‌محور: مشخصات جلسه یک‌بار، تک‌تک مصوبات به‌صورت کارت،
           ثبت نهایی یک‌باره با دکمهٔ فوتر. مهلت فقط تاریخ (بدون ساعت) و بدون درجه اهمیت. */
        <div className="space-y-4">
          {!editing && <AssignmentDocTypeChooser
            docType={docType}
            setDocType={setDocType}
            setLetterNo={setLetterNo}
            setDocContext={setDocContext}
            clearError={clearError}
          />}
          <CouncilSessionBatchForm
            ref={batchRef}
            users={users}
            councilTitles={councilTitles}
            editing={editing}
            onDone={onDone}
            onBusyChange={setBatchBusy}
          />
        </div>
      ) : batchMemo ? (
        /* ابلاغیه — فرم اداره‌کل‌محور: اداره کل نخستین فیلد الزامی، تاریخ ابلاغ/مهلت
           شمسی بدون ساعت، بندهای ابلاغیه به‌صورت ردیف جمع‌شونده. ویرایش هم همین فرم. */
        <div className="space-y-4">
          {!editing && <AssignmentDocTypeChooser
            docType={docType}
            setDocType={setDocType}
            setLetterNo={setLetterNo}
            setDocContext={setDocContext}
            clearError={clearError}
          />}
          <MemoDirectiveForm
            ref={memoRef}
            users={users}
            editing={editing}
            onDone={onDone}
            onBusyChange={setMemoBusy}
          />
        </div>
      ) : (
        <>
      {/* خلاصهٔ خطای فوکوس‌پذیر — مکمل خطاهای درون‌خطی (اسکیل UX: Focusable Error Summary) */}
      {Object.keys(errors).length > 0 && (
        <AssignmentErrorSummary errors={errors} errorSummaryRef={errorSummaryRef} />
      )}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_300px]">
        {/* ستون اصلی — نوع سند و مشخصات */}
        <div className="space-y-4">
          <AssignmentDocTypeFields
            docType={docType}
            setDocType={setDocType}
            setLetterNo={setLetterNo}
            setDocContext={setDocContext}
            clearError={clearError}
            isCouncil={isCouncil}
            field={field}
            councilTitles={councilTitles}
            docContext={docContext}
            councilSubject={councilSubject}
            setCouncilSubject={setCouncilSubject}
            title={title}
            setTitle={setTitle}
            errors={errors}
            letterNo={letterNo}
            setPickRegDate={setPickRegDate}
            regDate={regDate}
            orderTime={orderTime}
            setOrderTime={setOrderTime}
          />

          {/* مصوبه — جزئیات اختیاری (متن مصوبه + مراحل اجرا) جمع‌شده تا فرم اصلی کوتاه بماند */}
          {isCouncil && (
            <AssignmentCouncilDetails
              councilText={councilText}
              setCouncilText={setCouncilText}
              councilSteps={councilSteps}
              setCouncilSteps={setCouncilSteps}
              stepDraft={stepDraft}
              setStepDraft={setStepDraft}
            />
          )}

          <AssignmentExpectedActionBlock
            expectedAction={expectedAction}
            setExpectedAction={setExpectedAction}
            errors={errors}
            clearError={clearError}
          />
        </div>

        {/* ستون کنار — گیرندگان و مهلت (در دسکتاپ کنار، در موبایل زیر) */}
        <div className="space-y-4">
          <AssignmentRecipientsBlock
            candidates={candidates}
            mainDgIds={mainDgIds}
            ccDgIds={ccDgIds}
            roleStateOf={roleStateOf}
            cycleRole={cycleRole}
            errors={errors}
          />
          <AssignmentDeadlineBlock
            deadlineQuick={deadlineQuick}
            quickDeadline={quickDeadline}
            applyQuickDeadline={applyQuickDeadline}
            setPickDeadlineDate={setPickDeadlineDate}
            deadlineDate={deadlineDate}
            deadlineTime={deadlineTime}
            setDeadlineTime={setDeadlineTime}
          />
        </div>
      </div>

      <AssignmentDatePickers
        pickRegDate={pickRegDate}
        setPickRegDate={setPickRegDate}
        regDate={regDate}
        setRegDate={setRegDate}
        quickDeadline={quickDeadline}
        setDeadlineDate={setDeadlineDate}
        setQuickDeadline={setQuickDeadline}
        pickDeadlineDate={pickDeadlineDate}
        setPickDeadlineDate={setPickDeadlineDate}
        deadlineDate={deadlineDate}
      />
        </>
      )}
    </AdminDialog>
  );
}
