"use client";

// دیالوگ ایجاد تکلیف جدید

import { useState } from "react";
import { toast } from "sonner";
import { createAssignment } from "@/lib/admin-api";
import { errorMessage } from "@/lib/api";
import { DOC_TYPE_LABEL, IMPORTANCE_LABEL, type DocType, type Importance } from "@/lib/types";
import { DOC_FIELD } from "@/lib/constants";
import type { ServerUser } from "@/lib/endpoints";
import type { Mission } from "@/lib/types";
import { dateToKey, fmtJDate } from "@/lib/jalali";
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

export function CreateAssignmentDialog({
  users,
  missions,
  onClose,
  onDone,
}: {
  users: ServerUser[];
  missions: Mission[];
  onClose: () => void;
  onDone: () => void;
}) {
  const todayKey = dateToKey(new Date());
  const [docType, setDocType] = useState<DocType>("note");
  const [letterNo, setLetterNo] = useState("—");
  const [docContext, setDocContext] = useState("");
  const [orderTime, setOrderTime] = useState("10:00");
  const [regDate, setRegDate] = useState(todayKey);
  const [title, setTitle] = useState("");
  const [mainDgId, setMainDgId] = useState(users[0]?.id ?? "");
  const [ccDgIds, setCcDgIds] = useState<string[]>([]);
  const [importance, setImportance] = useState<Importance>("normal");
  const [deadlineDate, setDeadlineDate] = useState(todayKey);
  const [deadlineTime, setDeadlineTime] = useState("12:00");
  const [followUpDate, setFollowUpDate] = useState("");
  const [expectedAction, setExpectedAction] = useState("");
  const [missionId, setMissionId] = useState("");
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
      await createAssignment({
        docType,
        letterNo: (field.hasNum ? letterNo.trim() : "") || "—",
        regDate,
        title: title.trim(),
        mainDgId,
        importance,
        deadlineDate,
        deadlineMin: toMinutes(deadlineTime),
        expectedAction: expectedAction.trim(),
        missionId: missionId || null,
        cc: ccDgIds,
        ...(docContext.trim() ? { docContext: docContext.trim() } : {}),
        ...(docType === "verbal" ? { orderMin: toMinutes(orderTime) } : {}),
        ...(followUpDate ? { followUpDate, followUpLabel: `پاسخ تا ${fmtJDate(followUpDate)}` } : {}),
      });
      toast.success("تکلیف ثبت شد");
      onDone();
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setBusy(false);
    }
  };

  return (
    <AdminDialog open onClose={onClose} title="تکلیف جدید">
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
      <JalaliDatePicker open={pickFollowUpDate} onClose={() => setPickFollowUpDate(false)} value={followUpDate || todayKey} onChange={setFollowUpDate} />
      <div className="mt-5 flex justify-end gap-2">
        <AdminButton onClick={onClose}>انصراف</AdminButton>
        <AdminButton tone="primary" busy={busy} onClick={() => void submit()}>
          ثبت تکلیف
        </AdminButton>
      </div>
    </AdminDialog>
  );
}
