"use client";

// دیالوگ ویرایش تکلیف موجود

import { useState } from "react";
import { toast } from "sonner";
import { updateAssignment } from "@/lib/admin-api";
import { errorMessage } from "@/lib/api";
import { DOC_TYPE_LABEL, IMPORTANCE_LABEL, type Assignment, type DocType, type Importance } from "@/lib/types";
import { DOC_FIELD } from "@/lib/constants";
import type { ServerUser } from "@/lib/endpoints";
import type { Mission } from "@/lib/types";
import { fmtJDate } from "@/lib/jalali";
import { minToClock } from "@/lib/format";
import { JalaliDatePicker } from "@/components/app/Pickers";
import {
  AdminButton,
  AdminDialog,
  AdminInput,
  AdminSelect,
  Field,
  inputClass,
} from "../ui";
import { TimeField } from "../TimeField";

function toMinutes(t: string): number {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + m;
}

export function EditAssignmentDialog({
  a,
  users,
  missions,
  onClose,
  onDone,
}: {
  a: Assignment;
  users: ServerUser[];
  missions: Mission[];
  onClose: () => void;
  onDone: () => void;
}) {
  const [docType, setDocType] = useState<DocType>(a.docType);
  const [letterNo, setLetterNo] = useState(a.letterNo);
  const [docContext, setDocContext] = useState(a.docContext ?? "");
  const [orderTime, setOrderTime] = useState(minToClock(a.orderMin ?? 10 * 60));
  const [regDate, setRegDate] = useState(a.regDateKey);
  const [title, setTitle] = useState(a.title);
  const [mainDgId, setMainDgId] = useState(a.mainDgId);
  const [ccDgIds, setCcDgIds] = useState<string[]>(a.ccDgIds ?? []);
  const [importance, setImportance] = useState<Importance>(a.importance);
  const [deadlineDate, setDeadlineDate] = useState(a.deadlineDateKey);
  const [deadlineTime, setDeadlineTime] = useState(minToClock(a.deadlineMin));
  const [followUpDate, setFollowUpDate] = useState(a.followUpDateKey ?? "");
  const [expectedAction, setExpectedAction] = useState(a.expectedAction);
  const [missionId, setMissionId] = useState(a.missionId ?? "");
  const [busy, setBusy] = useState(false);
  const [pickRegDate, setPickRegDate] = useState(false);
  const [pickDeadlineDate, setPickDeadlineDate] = useState(false);
  const [pickFollowUpDate, setPickFollowUpDate] = useState(false);

  const field = DOC_FIELD[docType];
  const directors = users.filter((u) => u.userRole === "director");
  const toggleCc = (id: string) =>
    setCcDgIds((ids) => (ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]));

  const submit = async () => {
    if (!title.trim()) {
      toast.error("موضوع تکلیف را وارد کنید");
      return;
    }
    if (!mainDgId) {
      toast.error("مجری را انتخاب کنید");
      return;
    }
    if (!expectedAction.trim()) {
      toast.error("شرح اقدام مورد انتظار را وارد کنید");
      return;
    }
    setBusy(true);
    try {
      await updateAssignment(a.id, {
        docType,
        letterNo: (field.hasNum ? letterNo.trim() : "") || "—",
        regDate,
        title: title.trim(),
        mainDgId,
        cc: ccDgIds,
        importance,
        deadlineDate,
        deadlineMin: toMinutes(deadlineTime),
        expectedAction: expectedAction.trim(),
        missionId: missionId || null,
        followUpDate: followUpDate || null,
        followUpLabel: followUpDate ? `پاسخ تا ${fmtJDate(followUpDate)}` : null,
        ...(docContext.trim() ? { docContext: docContext.trim() } : {}),
        ...(docType === "verbal" ? { orderMin: toMinutes(orderTime) } : {}),
      });
      toast.success("تکلیف ویرایش شد");
      onDone();
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setBusy(false);
    }
  };

  return (
    <AdminDialog open onClose={onClose} wide title="ویرایش تکلیف" subtitle={`${DOC_TYPE_LABEL[a.docType]} — ${a.letterNo}`}>
      <div className="space-y-3">
        <div className="grid grid-cols-2 gap-3">
          <Field label="نوع سند">
            <AdminSelect
              value={docType}
              onChange={(e) => {
                setDocType(e.target.value as DocType);
                setLetterNo("—");
                setDocContext("");
              }}
            >
              {Object.entries(DOC_TYPE_LABEL).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </AdminSelect>
          </Field>
          <Field label="اهمیت">
            <AdminSelect value={importance} onChange={(e) => setImportance(e.target.value as Importance)}>
              {Object.entries(IMPORTANCE_LABEL).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </AdminSelect>
          </Field>
        </div>
        {field.hasNum && (
          <Field label={field.numLabel}>
            <AdminInput
              value={letterNo}
              onChange={(e) => setLetterNo(e.target.value)}
              placeholder={field.numPlaceholder}
              dir="ltr"
            />
          </Field>
        )}
        {field.ctxLabel && (
          <Field label={field.ctxLabel}>
            <AdminInput
              value={docContext}
              onChange={(e) => setDocContext(e.target.value)}
              placeholder={field.ctxPlaceholder}
            />
          </Field>
        )}
        <Field label="موضوع">
          <AdminInput value={title} onChange={(e) => setTitle(e.target.value)} />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label={field.dateLabel} hint={field.hint}>
            <button type="button" className={inputClass} onClick={() => setPickRegDate(true)}>
              <span className="num">{fmtJDate(regDate)}</span>
            </button>
          </Field>
          <Field label="مجری">
            <AdminSelect value={mainDgId} onChange={(e) => setMainDgId(e.target.value)}>
              {users.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name}
                </option>
              ))}
            </AdminSelect>
          </Field>
        </div>
        <Field label="رونوشت — ادارات کل همکار (اختیاری)">
          {directors.filter((d) => d.id !== mainDgId).length === 0 ? (
            <p className="rounded-xl border border-dashed border-cborder px-4 py-3 text-center text-[11px] font-bold text-cmuted">
              مدیرکل دیگری برای رونوشت وجود ندارد
            </p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {directors
                .filter((d) => d.id !== mainDgId)
                .map((d) => {
                  const on = ccDgIds.includes(d.id);
                  return (
                    <button
                      key={d.id}
                      type="button"
                      onClick={() => toggleCc(d.id)}
                      aria-pressed={on}
                      className={`rounded-full border px-3 py-1.5 text-[11px] font-bold transition-colors ${
                        on
                          ? "border-cprimary bg-cprimary-soft text-cprimary"
                          : "border-cborder bg-ccard2 text-csoft hover:border-cprimary/40"
                      }`}
                    >
                      {d.name}
                    </button>
                  );
                })}
            </div>
          )}
        </Field>
        {docType === "verbal" && (
          <Field label="ساعت دستور" hint="لحظهٔ اعلام شفاهی دستور توسط رئیس">
            <TimeField value={orderTime} onChange={setOrderTime} ariaLabel="ساعت دستور" />
          </Field>
        )}
        <div className="grid grid-cols-2 gap-3">
          <Field label="مهلت (تاریخ)">
            <button type="button" className={inputClass} onClick={() => setPickDeadlineDate(true)}>
              <span className="num">{fmtJDate(deadlineDate)}</span>
            </button>
          </Field>
          <Field label="مهلت (ساعت)">
            <TimeField value={deadlineTime} onChange={setDeadlineTime} ariaLabel="ساعت مهلت" />
          </Field>
        </div>
        <Field label="موعد پیگیری (اختیاری)" hint="برای رصد پاسخ مورد انتظار مجری">
          <button type="button" className={inputClass} onClick={() => setPickFollowUpDate(true)}>
            <span className="num">{followUpDate ? fmtJDate(followUpDate) : "—"}</span>
          </button>
        </Field>
        <Field label="ماموریت مرتبط (اختیاری)">
          <AdminSelect value={missionId} onChange={(e) => setMissionId(e.target.value)}>
            <option value="">—</option>
            {missions.map((m) => (
              <option key={m.id} value={m.id}>
                {m.title}
              </option>
            ))}
          </AdminSelect>
        </Field>
        <Field label="شرح اقدام مورد انتظار">
          <AdminInput value={expectedAction} onChange={(e) => setExpectedAction(e.target.value)} />
        </Field>
      </div>
      <JalaliDatePicker open={pickRegDate} onClose={() => setPickRegDate(false)} value={regDate} onChange={setRegDate} />
      <JalaliDatePicker open={pickDeadlineDate} onClose={() => setPickDeadlineDate(false)} value={deadlineDate} onChange={setDeadlineDate} />
      <JalaliDatePicker open={pickFollowUpDate} onClose={() => setPickFollowUpDate(false)} value={followUpDate || a.regDateKey} onChange={setFollowUpDate} />
      <div className="mt-5 flex justify-end gap-2">
        <AdminButton onClick={onClose}>انصراف</AdminButton>
        <AdminButton tone="primary" busy={busy} onClick={() => void submit()}>
          ذخیره تغییرات
        </AdminButton>
      </div>
    </AdminDialog>
  );
}
