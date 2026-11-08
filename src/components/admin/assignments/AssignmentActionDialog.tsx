"use client";

// دیالوگ اقدام‌های چرخهٔ کارتابل تکلیف:
// ثبت پیشرفت، درخواست تمدید، تصمیم تمدید، تصمیم اختتام، تذکر، خاتمه، بازگشایی و حذف قطعی

import { useState } from "react";
import { toast } from "sonner";
import {
  deleteAssignment,
  recordAssignmentProgress,
  reopenAssignment,
  requestAssignmentExtension,
  resolveAssignmentClosure,
  resolveAssignmentExtension,
  sendAssignmentReminder,
  submitAssignmentClosure,
  terminateAssignment,
} from "@/lib/admin-api";
import { errorMessage } from "@/lib/api";
import { type Assignment } from "@/lib/types";
import { fmtTime, minToClock, toFa } from "@/lib/format";
import { addDaysKey, fmtJDate } from "@/lib/jalali";
import { JalaliDatePicker } from "@/components/app/Pickers";
import {
  AdminButton,
  AdminDialog,
  AdminTextarea,
  Field,
  inputClass,
} from "../ui";
import { TimeField } from "../TimeField";

export type ActionKind =
  | "progress"
  | "ext"
  | "ext-decide"
  | "closure-submit"
  | "closure-decide"
  | "reminder"
  | "terminate"
  | "reopen"
  | "delete";

function toMinutes(t: string): number {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + m;
}

type ConfirmMeta = {
  title: string;
  body: string;
  ok: string;
  tone: "primary" | "danger";
};

const CONFIRM_META: Record<Exclude<ActionKind, "progress" | "ext" | "ext-decide" | "closure-decide">, ConfirmMeta> = {
  "closure-submit": {
    title: "اعلام پایان اقدام",
    body: "با تایید، تکلیف به «در انتظار اختتام» منتقل و برای تصمیم مسئول دفتر ارسال می‌شود.",
    ok: "اعلام پایان اقدام",
    tone: "primary",
  },
  reminder: {
    title: "ارسال تذکر پیگیری",
    body: "تذکر پیگیری به مدیرکل مجری ارسال می‌شود.",
    ok: "ارسال تذکر",
    tone: "primary",
  },
  terminate: {
    title: "تایید نهایی و خاتمهٔ مستقیم",
    body: "این اقدام بدون چرخهٔ اختتام، تکلیف را خاتمه داده و بایگانی می‌کند.",
    ok: "خاتمهٔ تکلیف",
    tone: "danger",
  },
  reopen: {
    title: "بازگشایی تکلیف",
    body: "تکلیف به چرخهٔ اقدام بازمی‌گردد.",
    ok: "بازگشایی",
    tone: "primary",
  },
  delete: {
    title: "حذف تکلیف",
    body: "با حذف، تکلیف و تمام تاریخچهٔ آن از سامانه حذف می‌شود و قابل بازیابی نیست.",
    ok: "حذف قطعی",
    tone: "danger",
  },
};

export function AssignmentActionDialog({
  action,
  onClose,
  onDone,
}: {
  action: { a: Assignment; kind: ActionKind };
  onClose: () => void;
  onDone: () => void;
}) {
  const { a, kind } = action;
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(a.progress);
  const [lastAction, setLastAction] = useState(a.lastAction);
  const [newDate, setNewDate] = useState(addDaysKey(a.deadlineDateKey, 3));
  const [newTime, setNewTime] = useState(minToClock(a.deadlineMin));
  const [reason, setReason] = useState("");
  const [defectNote, setDefectNote] = useState("");
  const [pickExtDate, setPickExtDate] = useState(false);

  const run = async (fn: () => Promise<unknown>, okMsg: string) => {
    setBusy(true);
    try {
      await fn();
      toast.success(okMsg);
      onDone();
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setBusy(false);
    }
  };

  const submitProgress = () =>
    run(
      () => recordAssignmentProgress(a.id, progress, lastAction.trim() || a.lastAction),
      "پیشرفت ثبت شد",
    );

  const submitExt = () => {
    if (reason.trim().length < 3) {
      toast.error("دلیل تمدید را وارد کنید");
      return;
    }
    return run(
      () => requestAssignmentExtension(a.id, { newDate, newMin: toMinutes(newTime), reason: reason.trim() }),
      "درخواست تمدید ثبت شد",
    );
  };

  if (kind === "progress") {
    return (
      <AdminDialog open onClose={onClose} title="ثبت پیشرفت" subtitle={a.title}>
        <Field label="درصد پیشرفت" hint="رسیدن به ۱۰۰٪، تکلیف را به «در انتظار اختتام» می‌برد">
          <input
            type="range"
            min={0}
            max={100}
            step={10}
            value={progress}
            onChange={(e) => setProgress(Number(e.target.value))}
            className="w-full"
            style={{ accentColor: "var(--cprimary)" }}
          />
          <div className="mt-1 text-left">
            <span className="num font-extrabold text-cprimary">{toFa(progress)}٪</span>
          </div>
        </Field>
        <Field label="خلاصهٔ آخرین اقدام">
          <AdminTextarea value={lastAction} onChange={(e) => setLastAction(e.target.value)} />
        </Field>
        <div className="mt-5 flex justify-end gap-2">
          <AdminButton onClick={onClose}>انصراف</AdminButton>
          <AdminButton tone="primary" busy={busy} onClick={() => void submitProgress()}>
            ثبت پیشرفت
          </AdminButton>
        </div>
      </AdminDialog>
    );
  }

  if (kind === "ext") {
    return (
      <AdminDialog open onClose={onClose} title="درخواست تمدید مهلت" subtitle={a.title}>
        <div className="grid grid-cols-2 gap-3">
          <Field label="مهلت جدید">
            <button type="button" className={inputClass} onClick={() => setPickExtDate(true)}>
              <span className="num">{fmtJDate(newDate)}</span>
            </button>
          </Field>
          <Field label="ساعت">
            <TimeField value={newTime} onChange={setNewTime} ariaLabel="ساعت مهلت جدید" />
          </Field>
        </div>
        <Field label="دلیل تمدید">
          <AdminTextarea
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="دلیل درخواست تمدید مهلت..."
          />
        </Field>
        <JalaliDatePicker open={pickExtDate} onClose={() => setPickExtDate(false)} value={newDate} onChange={setNewDate} />
        <div className="mt-5 flex justify-end gap-2">
          <AdminButton onClick={onClose}>انصراف</AdminButton>
          <AdminButton tone="primary" busy={busy} onClick={() => void submitExt()}>
            ارسال درخواست
          </AdminButton>
        </div>
      </AdminDialog>
    );
  }

  if (kind === "ext-decide") {
    return (
      <AdminDialog open onClose={onClose} title="تصمیم دربارهٔ تمدید" subtitle={a.title}>
        <div className="rounded-xl border border-cborder bg-ccard2 p-4">
          <div className="flex items-center justify-between gap-3 border-b border-cborder/60 pb-2 text-[14px]">
            <span className="text-cmuted">مهلت درخواستی</span>
            <span className="num font-bold text-csoft">
              {fmtJDate(a.extRequest!.newDateKey)} — {fmtTime(a.extRequest!.newMin)}
            </span>
          </div>
          <p className="mt-2 text-[14.5px] leading-6 text-csoft">{a.extRequest!.reason}</p>
        </div>
        <div className="mt-5 grid grid-cols-2 gap-3">
          <AdminButton tone="danger" busy={busy} onClick={() => run(() => resolveAssignmentExtension(a.id, false), "درخواست تمدید رد شد")}>
            رد درخواست
          </AdminButton>
          <AdminButton tone="primary" busy={busy} onClick={() => run(() => resolveAssignmentExtension(a.id, true), "تمدید تایید شد")}>
            تایید تمدید
          </AdminButton>
        </div>
      </AdminDialog>
    );
  }

  if (kind === "closure-decide") {
    return (
      <AdminDialog open onClose={onClose} title="تصمیم دربارهٔ اختتام" subtitle={a.title}>
        <p className="text-[14.5px] leading-6 text-csoft">
          مجری پایان اقدام را اعلام کرده است. در صورت تایید، تکلیف بایگانی می‌شود؛ در صورت نقص، آن را شرح دهید تا به چرخهٔ اقدام بازگردد.
        </p>
        <div className="mt-4 space-y-3">
          <Field label="نقص (در صورت رد)">
            <AdminTextarea
              value={defectNote}
              onChange={(e) => setDefectNote(e.target.value)}
              placeholder="نقص یا کمبود گزارش..."
            />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <AdminButton
              tone="danger"
              busy={busy}
              onClick={() => run(() => resolveAssignmentClosure(a.id, false, defectNote.trim() || undefined), "اختتام رد شد و نقص ثبت گردید")}
            >
              رد و بازگشت به چرخه
            </AdminButton>
            <AdminButton tone="primary" busy={busy} onClick={() => run(() => resolveAssignmentClosure(a.id, true), "تکلیف بایگانی شد")}>
              تایید و بایگانی
            </AdminButton>
          </div>
        </div>
      </AdminDialog>
    );
  }

  const confirmMeta = CONFIRM_META[kind];

  const runConfirm = () => {
    const fn =
      kind === "closure-submit"
        ? () => submitAssignmentClosure(a.id)
        : kind === "reminder"
          ? () => sendAssignmentReminder(a.id)
          : kind === "terminate"
            ? () => terminateAssignment(a.id)
            : kind === "delete"
              ? () => deleteAssignment(a.id)
              : () => reopenAssignment(a.id);
    const msg =
      kind === "closure-submit"
        ? "پایان اقدام اعلام شد"
        : kind === "reminder"
          ? "تذکر پیگیری ارسال شد"
          : kind === "terminate"
            ? "تکلیف خاتمه یافت و بایگانی شد"
            : kind === "delete"
              ? "تکلیف حذف شد"
              : "تکلیف بازگشایی شد";
    return run(fn, msg);
  };

  return (
    <AdminDialog open onClose={onClose} title={confirmMeta.title} subtitle={a.title}>
      <p className="text-[14.5px] leading-6 text-csoft">{confirmMeta.body}</p>
      <div className="mt-5 flex justify-end gap-2">
        <AdminButton onClick={onClose}>انصراف</AdminButton>
        <AdminButton tone={confirmMeta.tone} busy={busy} onClick={() => void runConfirm()}>
          {confirmMeta.ok}
        </AdminButton>
      </div>
    </AdminDialog>
  );
}
