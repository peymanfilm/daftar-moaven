"use client";

// نمای کامل جزئیات تکلیف (DetailView) — جابه‌جایی‌شده از AssignmentDetailOverlay.tsx
// (فقط-جابه‌جایی، بدون تغییر رفتار)

import { useState } from "react";
import { toast } from "sonner";
import { useApp } from "@/lib/store";
import { useMe } from "@/hooks/use-people";
import { type Assignment } from "@/lib/types";
import { MINUTES_PER_DAY } from "@/lib/constants";
import { addDaysKey, dateToKey, diffDaysKeys } from "@/lib/jalali";
import { deadlineInfo } from "@/lib/deadlines";
import { usePersonLookup } from "@/hooks/use-people";
import { MemoPlanSection } from "@/components/assignments/MemoPlanSection";
import { AttachmentsSection, FollowUpsSection } from "./AssignmentExtras";
import { CircularRecipientsSection } from "./CircularRecipientsSection";
import { AssignmentTimeline } from "./AssignmentTimeline";
import { DetailHeader } from "./DetailHeader";
import { DetailStatusCard } from "./DetailStatusCard";
import { DetailSpecsSection } from "./DetailSpecsSection";
import { ExpectedActionSection, ProgressSection } from "./DetailSummarySections";
import { DgResponseSection } from "./DgResponseSection";
import { OfficeDecisionSection } from "./OfficeDecisionSection";
import { DetailSheets } from "./DetailSheets";

export function DetailView({
  a,
  now,
  onDone,
  onEditAssignment,
}: {
  a: Assignment;
  now: Date;
  onDone: () => void;
  /** ویرایش اصل تکلیف — دارندهٔ assignments.update (نمای دفتر) */
  onEditAssignment?: (id: string) => void;
}) {
  const updateAssignmentProgress = useApp((s) => s.updateAssignmentProgress);
  const personById = usePersonLookup();
  const requestExtension = useApp((s) => s.requestExtension);
  const resolveExtension = useApp((s) => s.resolveExtension);
  const submitClosure = useApp((s) => s.submitClosure);
  const resolveClosure = useApp((s) => s.resolveClosure);
  const terminateAssignment = useApp((s) => s.terminateAssignment);
  const reopenAssignment = useApp((s) => s.reopenAssignment);
  const sendReminder = useApp((s) => s.sendReminder);

  // مجریان چندگانه — نام زمان ثبت برای مجری حذف‌شده هم حفظ می‌شود
  const executorIds = a.mainDgIds?.length ? a.mainDgIds : [a.mainDgId];
  const executors = executorIds.map((id, i) => {
    const p = personById(id);
    const stored = a.mainDgNames?.[i] ?? (i === 0 ? a.mainDgName : null);
    return p.name === id && stored ? { ...p, name: stored } : p;
  });
  const dl = deadlineInfo(a, now);

  // تصمیم نمایش اکشن‌ها فقط از allowed_actions سرور (فاز ۳) — رشتهٔ نقش منبع نیست
  const me = useMe();
  const actions = a.actions;
  // نمای مدیریت دفتر = مجوز ویرایش اصل تکلیف (assignments.update) — مدیرکل همیشه false
  const isDecisionMaker = actions?.canUpdate ?? false;
  // تصمیم تمدید فقط با مجوز extensions.approve (معاون)
  const isExtensionDecider = actions?.canDecideExtension ?? false;
  // «مجری» حق ثبت پاسخ دارد؛ رونوشت فقط مشاهده می‌کند — مجوز responses.create هم شرط است
  const isMainActor = !!me && executorIds.includes(me.id);
  const isActor = (actions?.canRespond ?? false) && isMainActor;
  // نمای «مدیریت دفتر» برای دارندهٔ مجوز ویرایش، نمای «مدیر اجرایی» برای مجری مجاز.
  // رونوشت و ناظر هیچ بخش اقدامی نمی‌بینند — مطابق کنترل دسترسی سرور.
  const role: "office" | "dg" | null = isDecisionMaker ? "office" : isActor ? "dg" : null;

  // اسلایدر پیشرفت + خلاصه اقدام — همگام با استور (الگوی رسمی ری‌اکت: تنظیم state هنگام رندر)
  const [slider, setSlider] = useState(a.progress);
  const [lastActionDraft, setLastActionDraft] = useState(a.lastAction);
  const [synced, setSynced] = useState(() => ({ progress: a.progress, lastAction: a.lastAction }));
  if (synced.progress !== a.progress) {
    setSynced((s) => ({ ...s, progress: a.progress }));
    setSlider(a.progress);
  }
  if (synced.lastAction !== a.lastAction) {
    setSynced((s) => ({ ...s, lastAction: a.lastAction }));
    setLastActionDraft(a.lastAction);
  }

  // شیت درخواست تمدید
  const [extOpen, setExtOpen] = useState(false);
  const [extDateKey, setExtDateKey] = useState(addDaysKey(a.deadlineDateKey, 3));
  const [extReason, setExtReason] = useState("");
  const [pickExtDate, setPickExtDate] = useState(false);

  // شیت ذکر نقص (رد اختتام از سوی دفتر)
  const [defectOpen, setDefectOpen] = useState(false);
  const [defectNote, setDefectNote] = useState("");

  const openExtSheet = () => {
    setExtDateKey(addDaysKey(a.deadlineDateKey, 3));
    setExtReason("");
    setExtOpen(true);
  };

  const submitProgress = () => {
    updateAssignmentProgress(a.id, slider, lastActionDraft.trim() || a.lastAction);
    toast.success("پیشرفت ثبت شد");
  };

  const submitExtRequest = () => {
    if (!extReason.trim()) {
      toast.error("دلیل درخواست را وارد کنید");
      return;
    }
    requestExtension(a.id, {
      newDateKey: extDateKey,
      newMin: a.deadlineMin,
      reason: extReason.trim(),
      requestedAt: Date.now(),
    });
    toast.success("درخواست تمدید ارسال شد");
    setExtOpen(false);
  };

  const declareEnd = () => {
    if (a.progress < 100) {
      updateAssignmentProgress(a.id, 100, lastActionDraft.trim() || a.lastAction);
    }
    submitClosure(a.id);
    toast.success("برای تایید نهایی ارسال شد");
  };

  const approveExt = () => {
    resolveExtension(a.id, true);
    toast.success("تمدید مهلت تایید شد");
  };
  const rejectExt = () => {
    resolveExtension(a.id, false);
    toast.error("درخواست تمدید رد شد");
  };
  const approveClosure = () => {
    resolveClosure(a.id, true);
    toast.success("تکلیف بایگانی شد");
  };
  const submitDefect = () => {
    if (!defectNote.trim()) {
      toast.error("شرح نقص را وارد کنید");
      return;
    }
    resolveClosure(a.id, false, defectNote.trim());
    toast.info("به چرخه اقدام بازگشت");
    setDefectOpen(false);
  };
  const terminate = () => {
    terminateAssignment(a.id);
    toast.success("تکلیف بایگانی شد");
    onDone();
  };

  // شمارشگر تا پایان مهلت — سبز بالای ۷۲ ساعت، کهربایی تا ۷۲ ساعت، قرمز در تاخیر
  const diffMin =
    diffDaysKeys(a.deadlineDateKey, dateToKey(now)) * MINUTES_PER_DAY + (a.deadlineMin - (now.getHours() * 60 + now.getMinutes()));
  const late = diffMin < 0;
  const soon = !late && diffMin <= 72 * 60;
  const bannerText = late ? dl.text : `${dl.text.replace(" مانده", "")} تا پایان مهلت`;

  const canEditProgress = a.status === "active" || a.status === "awaiting_ext";
  const canDeclareEnd = (a.progress === 100 || a.status === "awaiting_closure") && a.status !== "archived";

  return (
    <div className="slide-in flex h-full flex-col bg-cbg">
      <DetailHeader onDone={onDone} />

      <div className="slim-scroll min-h-0 flex-1 space-y-3 overflow-y-auto px-4 pb-10 pt-3">
        <DetailStatusCard
          a={a}
          isDecisionMaker={isDecisionMaker}
          isActor={isActor}
          late={late}
          soon={soon}
          bannerText={bannerText}
        />
        <DetailSpecsSection a={a} executors={executors} personById={personById} dl={dl} />
        <ExpectedActionSection a={a} />
        <ProgressSection a={a} />

        {/* مخاطبان ابلاغیه — رؤیت و اقدام هر نفر جدا (فقط برای docType=memo) */}
        {a.docType === "memo" && <CircularRecipientsSection a={a} />}

        {/* طرح و مراحل ابلاغیه — فازبندی قابل نگارش توسط هر مدیرکل مجری (و دفتر) */}
        {a.docType === "memo" && (
          <MemoPlanSection a={a} canWrite={role === "dg" || (actions?.canUpdate ?? false)} />
        )}

        {/* مستندات و پیگیری‌ها — فقط برای ذی‌نفعان تکلیف (سرور هم همین را اعمال می‌کند) */}
        {role !== null && (
          <>
            {/* ویرایش مستندات = مجوز assignments.update (گیت سرور پیوست‌ها) */}
            <AttachmentsSection assignmentId={a.id} canEdit={actions?.canUpdate ?? false} />
            <FollowUpsSection assignmentId={a.id} canWrite={actions?.canUpdate ?? false} />
          </>
        )}

        {/* ============ بخش مدیر اجرایی (نمای مدیرکل) ============ */}
        {role === "dg" && (
          <DgResponseSection
            a={a}
            actions={actions}
            slider={slider}
            setSlider={setSlider}
            lastActionDraft={lastActionDraft}
            setLastActionDraft={setLastActionDraft}
            canEditProgress={canEditProgress}
            canDeclareEnd={canDeclareEnd}
            submitProgress={submitProgress}
            openExtSheet={openExtSheet}
            declareEnd={declareEnd}
          />
        )}

        {/* ============ بخش مدیریت دفتر و کنترل عالی (نمای مسئول دفتر) ============ */}
        {role === "office" && (
          <OfficeDecisionSection
            a={a}
            executors={executors}
            isDecisionMaker={isDecisionMaker}
            isExtensionDecider={isExtensionDecider}
            onEditAssignment={onEditAssignment}
            approveExt={approveExt}
            rejectExt={rejectExt}
            approveClosure={approveClosure}
            setDefectNote={setDefectNote}
            setDefectOpen={setDefectOpen}
            terminate={terminate}
            sendReminder={sendReminder}
            reopenAssignment={reopenAssignment}
          />
        )}

        {/* سوابق تغییرات — خط زمانی audit trail؛ برای همهٔ نقش‌ها زیر بخش‌های اقدامی.
            سرور رویدادهای مجاز هر نقش را فیلتر می‌کند؛ پاسخ خالی/بدون events → حالت خالی.
            refreshKey = updatedAt تکلیف: پس از هر موفقیّتِ اکشن‌ها سابقه خودکار تازه می‌شود. */}
        <AssignmentTimeline assignmentId={a.id} refreshKey={a.updatedAt} />
      </div>

      <DetailSheets
        extOpen={extOpen}
        setExtOpen={setExtOpen}
        extDateKey={extDateKey}
        setExtDateKey={setExtDateKey}
        pickExtDate={pickExtDate}
        setPickExtDate={setPickExtDate}
        extReason={extReason}
        setExtReason={setExtReason}
        submitExtRequest={submitExtRequest}
        defectOpen={defectOpen}
        setDefectOpen={setDefectOpen}
        defectNote={defectNote}
        setDefectNote={setDefectNote}
        submitDefect={submitDefect}
      />
    </div>
  );
}
