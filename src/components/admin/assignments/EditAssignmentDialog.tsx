"use client";

// دیالوگ ویرایش تکلیف موجود — هم‌سطح با فرم بازطراحی‌شدهٔ «تکلیف جدید»:
// مجری فقط مدیرکل‌های فعال (سمت + کنترل سروری)، رونوشت با تصویر و سمت + گزینهٔ «دفتر»،
// تاریخ‌ها با قالب کامل «روز هفته + روز + ماه + سال»، گزینه‌های سریع موعد پیگیری و شرح چندخطی.
// سوابق قدیمی (مجری/رونوشت زمان ثبت) بدون بازنویسی به‌صورت گزینهٔ حفاظت‌شده نمایش داده می‌شوند.

import { useState } from "react";
import { toast } from "sonner";
import { CalendarDays } from "lucide-react";
import { updateAssignment } from "@/lib/admin-api";
import { errorMessage } from "@/lib/api";
import { DOC_TYPE_LABEL, IMPORTANCE_LABEL, type Assignment, type DocType, type Importance } from "@/lib/types";
import { DOC_FIELD } from "@/lib/constants";
import type { ServerUser } from "@/lib/endpoints";
import type { Mission } from "@/lib/types";
import { addDaysKey, addMonthsKey, dateToKey, fmtJDate, fmtJFull } from "@/lib/jalali";
import { minToClock } from "@/lib/format";
import { JalaliDatePicker } from "@/components/app/Pickers";
import { Avatar } from "@/components/app/Avatar";
import {
  AdminButton,
  AdminDialog,
  AdminInput,
  AdminSelect,
  AdminTextarea,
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
  const todayKey = dateToKey(new Date());
  const [docType, setDocType] = useState<DocType>(a.docType);
  const [letterNo, setLetterNo] = useState(a.letterNo === "—" ? "" : a.letterNo);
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
  // مجری فقط مدیرکل‌های فعال — دادهٔ قدیمی با مجری دیگری به‌صورت گزینهٔ «مجری زمان ثبت» حفظ می‌شود
  const directors = users.filter((u) => u.userRole === "director" && !u.deleted);
  // گزینهٔ «دفتر» به موجودیت واقعی متصل است: کاربر مسئول دفتر معاونت
  const office = users.find((u) => u.userRole === "secretary" && !u.deleted);
  const currentDgInList = directors.some((d) => d.id === a.mainDgId);
  const toggleCc = (id: string) =>
    setCcDgIds((ids) => (ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]));

  // گزینه‌های سریع موعد پیگیری — مبنای محاسبه «امروز»؛ موعد ذخیره‌شده بدون انتخاب کاربر جابه‌جا نمی‌شود
  const followUpQuick = [
    { label: "۱ روز دیگر", key: addDaysKey(todayKey, 1) },
    { label: "۳ روز دیگر", key: addDaysKey(todayKey, 3) },
    { label: "۱ هفته دیگر", key: addDaysKey(todayKey, 7) },
    { label: "۱ ماه دیگر", key: addMonthsKey(todayKey, 1) },
  ];
  const activeQuick = followUpQuick.find((o) => o.key === followUpDate);

  // رونوشت‌های زمان ثبت که دیگر در فهرست فعال نیستند (مثلاً مدیرکل حذف‌شده) — قابل مشاهده و قابل حذفِ صریح
  const ccVisibleIds = new Set([...directors.map((d) => d.id), ...(office ? [office.id] : [])]);
  const preservedCc = ccDgIds
    .map((id, i) => ({ id, name: a.ccDgNames?.[i] ?? id }))
    .filter((x) => !ccVisibleIds.has(x.id));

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

  const dateButtonClass = `${inputClass} flex items-center justify-between`;

  return (
    <AdminDialog
      open
      onClose={onClose}
      wide
      title="ویرایش تکلیف"
      subtitle={`${DOC_TYPE_LABEL[a.docType]} — ${a.letterNo}`}
      footer={
        <>
          <AdminButton onClick={onClose}>انصراف</AdminButton>
          <AdminButton tone="primary" busy={busy} onClick={() => void submit()}>
            ذخیره تغییرات
          </AdminButton>
        </>
      }
    >
      <div className="space-y-3">
        <div className="grid grid-cols-2 gap-3">
          <Field label="نوع سند">
            <AdminSelect
              value={docType}
              onChange={(e) => {
                setDocType(e.target.value as DocType);
                setLetterNo("");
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
              className="num"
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
            <button type="button" className={dateButtonClass} onClick={() => setPickRegDate(true)} aria-haspopup="dialog">
              <span className="text-cmuted">
                <CalendarDays size={14} className="text-cprimary" />
              </span>
              <span className="num font-bold">{fmtJFull(regDate)}</span>
            </button>
          </Field>
          <Field
            label="مجری (مدیرکل)"
            hint="فقط مدیرکل‌ها مجری هستند — تغییر مجری به‌عنوان رویداد در تاریخچهٔ تکلیف ثبت می‌شود"
          >
            <AdminSelect value={mainDgId} onChange={(e) => setMainDgId(e.target.value)}>
              {!currentDgInList && (
                <option value={a.mainDgId}>{a.mainDgName ?? "مجری زمان ثبت"} (زمان ثبت)</option>
              )}
              {directors.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.roleTitle}
                </option>
              ))}
            </AdminSelect>
          </Field>
        </div>
        <Field label="رونوشت — ادارات کل همکار (اختیاری)">
          {directors.filter((d) => d.id !== mainDgId).length === 0 && !office && preservedCc.length === 0 ? (
            <p className="rounded-xl border border-dashed border-cborder px-4 py-3 text-center text-[13px] font-bold text-cmuted">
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
                      className={`flex items-center gap-1.5 rounded-full border py-1 pl-3 pr-1.5 text-[13px] font-bold transition-colors ${
                        on
                          ? "border-cprimary bg-cprimary-soft text-cprimary"
                          : "border-cborder bg-ccard2 text-csoft hover:border-cprimary/40"
                      }`}
                    >
                      <Avatar name={d.name} color={d.color} src={d.photo ?? undefined} size={22} />
                      {d.roleTitle}
                    </button>
                  );
                })}
              {office && (
                <button
                  type="button"
                  onClick={() => toggleCc(office.id)}
                  aria-pressed={ccDgIds.includes(office.id)}
                  className={`flex items-center gap-1.5 rounded-full border py-1 pl-3 pr-1.5 text-[13px] font-bold transition-colors ${
                    ccDgIds.includes(office.id)
                      ? "border-cprimary bg-cprimary-soft text-cprimary"
                      : "border-cborder bg-ccard2 text-csoft hover:border-cprimary/40"
                  }`}
                >
                  <Avatar name={office.name} color={office.color} src={office.photo ?? undefined} size={22} />
                  دفتر
                </button>
              )}
              {/* رونوشت‌های زمان ثبت خارج از فهرست فعال — بدون بازنویسی خودکار */}
              {preservedCc.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => toggleCc(p.id)}
                  aria-pressed={ccDgIds.includes(p.id)}
                  className="flex items-center gap-1.5 rounded-full border border-cborder bg-ccard2 py-1 pl-3 pr-1.5 text-[13px] font-bold text-cmuted transition-colors hover:text-cdanger"
                >
                  {/* رنگِ آواتار ناشناس از توکن — بدون hex هاردکد */}
                  <Avatar name={p.name} color="var(--cmuted)" size={22} />
                  {p.name} (زمان ثبت)
                </button>
              ))}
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
            <button type="button" className={dateButtonClass} onClick={() => setPickDeadlineDate(true)} aria-haspopup="dialog">
              <span className="text-cmuted">
                <CalendarDays size={14} className="text-cprimary" />
              </span>
              <span className="num font-bold">{fmtJFull(deadlineDate)}</span>
            </button>
          </Field>
          <Field label="مهلت (ساعت)">
            <TimeField value={deadlineTime} onChange={setDeadlineTime} ariaLabel="ساعت مهلت" />
          </Field>
        </div>
        <div>
          <span className="mb-1.5 block text-[13px] font-bold text-csoft">موعد پیگیری (اختیاری)</span>
          <div className="flex flex-wrap items-center gap-2">
            {followUpQuick.map((o) => {
              const on = followUpDate === o.key;
              return (
                <button
                  key={o.label}
                  type="button"
                  aria-pressed={on}
                  onClick={() => setFollowUpDate(on ? "" : o.key)}
                  className={
                    "rounded-full border px-3 py-1.5 text-[13px] font-bold transition-colors " +
                    (on
                      ? "border-cprimary bg-cprimary-soft text-cprimary"
                      : "border-cborder bg-ccard2 text-csoft hover:border-cprimary/40")
                  }
                >
                  {o.label}
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => setPickFollowUpDate(true)}
              aria-haspopup="dialog"
              aria-pressed={Boolean(followUpDate) && !activeQuick}
              className={
                "flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[13px] font-bold transition-colors " +
                (followUpDate && !activeQuick
                  ? "border-cprimary bg-cprimary-soft text-cprimary"
                  : "border-cborder bg-ccard2 text-csoft hover:border-cprimary/40")
              }
            >
              <CalendarDays size={13} className="text-cprimary" />
              {followUpDate && !activeQuick ? `دلخواه: ${fmtJFull(followUpDate)}` : "تاریخ دلخواه"}
            </button>
            {followUpDate && (
              <button
                type="button"
                onClick={() => setFollowUpDate("")}
                className="rounded-full border border-cborder px-3 py-1.5 text-[12.5px] font-bold text-cmuted transition-colors hover:text-cdanger"
              >
                حذف
              </button>
            )}
          </div>
          <span className="mt-1 block text-[12px] text-cmuted">
            گزینه‌های آماده بر مبنای «امروز» محاسبه می‌شوند؛ موعد ذخیره‌شده بدون انتخاب شما جابه‌جا نمی‌شود.
          </span>
        </div>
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
          <AdminTextarea
            value={expectedAction}
            onChange={(e) => setExpectedAction(e.target.value)}
            rows={4}
            aria-label="شرح اقدام مورد انتظار"
          />
        </Field>
      </div>
      <JalaliDatePicker
        open={pickRegDate}
        onClose={() => setPickRegDate(false)}
        value={regDate}
        onChange={(k) => {
          setRegDate(k);
          setPickRegDate(false);
        }}
      />
      <JalaliDatePicker
        open={pickDeadlineDate}
        onClose={() => setPickDeadlineDate(false)}
        value={deadlineDate}
        onChange={(k) => {
          setDeadlineDate(k);
          setPickDeadlineDate(false);
        }}
      />
      <JalaliDatePicker
        open={pickFollowUpDate}
        onClose={() => setPickFollowUpDate(false)}
        value={followUpDate || todayKey}
        onChange={(k) => {
          setFollowUpDate(k);
          setPickFollowUpDate(false);
        }}
      />
    </AdminDialog>
  );
}
