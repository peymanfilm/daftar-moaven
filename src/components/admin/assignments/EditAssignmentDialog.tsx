"use client";

// دیالوگ ویرایش تکلیف موجود — هم‌سطح با فرم بازطراحی‌شدهٔ «تکلیف جدید»:
// «مجری و رونوشت» در یک بخش مشترک (چندمجری + دفتر به‌عنوان مجری)، مهلت اقدام و موعد
// پیگیری یک باکس کاری (گزینه‌های سریع بالای تاریخ، تاریخ دلخواه از همان دکمه)،
// تاریخ‌ها با قالب کامل «روز هفته + روز + ماه + سال» و شرح چندخطی.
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
import { minToClock, toFa } from "@/lib/format";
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

/** یک نامزد مجری/رونوشت — فعال (کاربر جاری) یا حفاظت‌شده (سابقهٔ زمان ثبت) */
interface Candidate {
  id: string;
  label: string;
  avatarName: string;
  photo: string | null;
  color: string;
  /** ردیف سابقه — خارج از فهرست فعال (مثلاً مدیرکل حذف‌شده) */
  preserved?: boolean;
}

/** ردیف «مجری و رونوشت» — هر نامزد دقیقاً یک نقش دارد؛ الگوی اصل/رونوشتِ ایمیل */
function PersonRoleRow({
  label,
  avatarName,
  photo,
  color,
  preserved,
  isExecutor,
  isCc,
  onExecutor,
  onCc,
}: Candidate & {
  isExecutor: boolean;
  isCc: boolean;
  onExecutor: () => void;
  onCc: () => void;
}) {
  const chip = (on: boolean) =>
    "min-h-[34px] rounded-full border px-3 py-1 text-[12.5px] font-bold transition-colors " +
    (on
      ? "border-cprimary bg-cprimary-soft text-cprimary"
      : "border-cborder bg-ccard2 text-cmuted hover:border-cprimary/40 hover:text-csoft");
  return (
    <div
      className={
        "flex items-center justify-between gap-2 rounded-xl border px-2.5 py-2 transition-colors " +
        (isExecutor ? "border-cprimary/50 bg-cprimary-soft/50" : "border-cborder bg-ccard2")
      }
    >
      <span className="flex min-w-0 items-center gap-2">
        <Avatar name={avatarName} color={preserved ? "var(--cmuted)" : color} src={photo ?? undefined} size={28} />
        <span className={"truncate text-[13.5px] font-bold " + (preserved ? "text-cmuted" : "")}>{label}</span>
      </span>
      <span className="flex shrink-0 items-center gap-1.5" role="group" aria-label={`نقش ${label}`}>
        <button type="button" aria-pressed={isExecutor} onClick={onExecutor} className={chip(isExecutor)}>
          {isExecutor ? "✓ مجری" : "مجری"}
        </button>
        <button type="button" aria-pressed={isCc} onClick={onCc} className={chip(isCc)}>
          {isCc ? "✓ رونوشت" : "رونوشت"}
        </button>
      </span>
    </div>
  );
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
  // مجریان چندگانه — دادهٔ قدیمی تک‌مجری به‌صورت فهرست یک‌عضوی بارگذاری می‌شود
  const [mainDgIds, setMainDgIds] = useState<string[]>(
    a.mainDgIds?.length ? a.mainDgIds : [a.mainDgId],
  );
  const [ccDgIds, setCcDgIds] = useState<string[]>(a.ccDgIds ?? []);
  const [importance, setImportance] = useState<Importance>(a.importance);
  const [deadlineDate, setDeadlineDate] = useState(a.deadlineDateKey);
  const [deadlineTime, setDeadlineTime] = useState(minToClock(a.deadlineMin));
  // موعد پیگیری ذخیره‌شدهٔ قدیمی — تا وقتی کاربر مهلت را تغییر ندهد، حفظ می‌شود
  const [followUpDate, setFollowUpDate] = useState(a.followUpDateKey ?? "");
  const [expectedAction, setExpectedAction] = useState(a.expectedAction);
  const [missionId, setMissionId] = useState(a.missionId ?? "");
  const [busy, setBusy] = useState(false);
  const [pickRegDate, setPickRegDate] = useState(false);
  const [pickDeadlineDate, setPickDeadlineDate] = useState(false);

  const field = DOC_FIELD[docType];
  // مجریان فقط مدیرکل‌های فعال + دفتر — دادهٔ قدیمی با مجری دیگر به‌صورت گزینهٔ «زمان ثبت» حفظ می‌شود
  const directors = users.filter((u) => u.userRole === "director" && !u.deleted);
  // گزینهٔ «دفتر» به موجودیت واقعی متصل است: کاربر مسئول دفتر معاونت — مجری یا رونوشت
  const office = users.find((u) => u.userRole === "secretary" && !u.deleted);

  // نام‌های ذخیره‌شدهٔ مجریان زمان ثبت — هم‌تراز با mainDgIds (یا مجری نخست برای دادهٔ قدیمی)
  const storedExecutorNames = a.mainDgNames?.length
    ? a.mainDgIds?.length
      ? a.mainDgNames
      : [a.mainDgName ?? a.mainDgNames[0] ?? null]
    : [a.mainDgName ?? null];
  const storedExecutorIds = a.mainDgIds?.length ? a.mainDgIds : [a.mainDgId];

  /** نامندهای بخش مشترک «مجری و رونوشت» — فعال‌ها + سابقه‌های خارج از فهرست */
  const candidates: Candidate[] = [
    ...directors.map((d) => ({ id: d.id, label: d.roleTitle, avatarName: d.name, photo: d.photo, color: d.color })),
    ...(office ? [{ id: office.id, label: "دفتر", avatarName: office.name, photo: office.photo, color: office.color }] : []),
    // مجریانِ زمان ثبت که دیگر در فهرست فعال نیستند — قابل مشاهده و قابل تغییرِ صریح
    ...storedExecutorIds
      .filter((id) => !directors.some((d) => d.id === id) && id !== office?.id)
      .map((id, i) => ({
        id,
        label: `${storedExecutorNames[i] ?? id} (زمان ثبت)`,
        avatarName: storedExecutorNames[i] ?? id,
        photo: null as string | null,
        color: "var(--cmuted)",
        preserved: true as const,
      })),
    // رونوشت‌های زمان ثبت خارج از فهرست فعال — بدون بازنویسی خودکار
    ...(a.ccDgIds ?? [])
      .map((id, i) => ({ id, name: a.ccDgNames?.[i] ?? id }))
      .filter((x) => !directors.some((d) => d.id === x.id) && x.id !== office?.id && !storedExecutorIds.includes(x.id))
      .map((x) => ({
        id: x.id,
        label: `${x.name} (زمان ثبت)`,
        avatarName: x.name,
        photo: null as string | null,
        color: "var(--cmuted)",
        preserved: true as const,
      })),
  ];

  /** انتخاب نقش: یک نفر در هر لحظه یا مجری است یا رونوشت یا هیچ‌کدام */
  const toggleExecutor = (id: string) => {
    setMainDgIds((ids) => (ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]));
    setCcDgIds((ids) => ids.filter((x) => x !== id));
  };
  const toggleCc = (id: string) => {
    setCcDgIds((ids) => (ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]));
    setMainDgIds((ids) => ids.filter((x) => x !== id));
  };

  // گزینه‌های سریع موعد/مهلت — مبنای محاسبه «امروز»؛ موعد ذخیره‌شده بدون انتخاب کاربر جابه‌جا نمی‌شود
  const deadlineQuick = [
    { label: "۱ روز دیگر", key: addDaysKey(todayKey, 1) },
    { label: "۳ روز دیگر", key: addDaysKey(todayKey, 3) },
    { label: "۱ هفته دیگر", key: addDaysKey(todayKey, 7) },
    { label: "۱ ماه دیگر", key: addMonthsKey(todayKey, 1) },
  ];

  /** گزینهٔ سریع — تاریخ مهلت و موعد پیگیری با هم جابه‌جا می‌شوند (یک باکس کاری) */
  const applyQuickDeadline = (key: string) => {
    setDeadlineDate((cur) => {
      const next = cur === key ? todayKey : key;
      setFollowUpDate(next);
      return next;
    });
  };

  const submit = async () => {
    if (!title.trim()) {
      toast.error("موضوع را وارد کنید");
      return;
    }
    if (mainDgIds.length === 0) {
      toast.error("حداقل یک مجری انتخاب کنید");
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
        mainDgIds,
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
        <Field label={field.dateLabel} hint={field.hint}>
          <button type="button" className={dateButtonClass} onClick={() => setPickRegDate(true)} aria-haspopup="dialog">
            <span className="text-cmuted">
              <CalendarDays size={14} className="text-cprimary" />
            </span>
            <span className="num font-bold">{fmtJFull(regDate)}</span>
          </button>
        </Field>

        {/* مجری و رونوشت — یک بخش مشترک: برای هر اداره کل نقش «مجری» یا «رونوشت» انتخاب می‌شود */}
        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <span className="text-[13px] font-bold text-csoft">مجری و رونوشت</span>
            <span className="num text-[12px] font-bold text-cmuted">
              مجری: {toFa(mainDgIds.length)} · رونوشت: {toFa(ccDgIds.length)}
            </span>
          </div>
          <p className="mb-2 text-[12px] leading-5 text-cmuted">
            چند اداره کل می‌توانند هم‌زمان مجری باشند و «دفتر» هم می‌تواند مجری شود؛ تغییر مجری به‌عنوان رویداد در
            تاریخچهٔ تکلیف ثبت می‌شود و سابقهٔ پیشین بازنویسی نمی‌شود.
          </p>
          {candidates.length === 0 ? (
            <p className="rounded-xl border border-dashed border-cborder px-4 py-3 text-center text-[13px] font-bold text-cmuted">
              موردی برای انتخاب وجود ندارد
            </p>
          ) : (
            <div className="space-y-1.5">
              {candidates.map((c) => (
                <PersonRoleRow
                  key={c.id}
                  id={c.id}
                  label={c.label}
                  avatarName={c.avatarName}
                  photo={c.photo}
                  color={c.color}
                  preserved={c.preserved}
                  isExecutor={mainDgIds.includes(c.id)}
                  isCc={ccDgIds.includes(c.id)}
                  onExecutor={() => toggleExecutor(c.id)}
                  onCc={() => toggleCc(c.id)}
                />
              ))}
            </div>
          )}
        </div>
        {docType === "verbal" && (
          <Field label="ساعت دستور" hint="لحظهٔ اعلام شفاهی دستور توسط رئیس">
            <TimeField value={orderTime} onChange={setOrderTime} ariaLabel="ساعت دستور" />
          </Field>
        )}

        {/* مهلت اقدام و موعد پیگیری — یک باکس کاری: گزینه‌های سریع بالا، تاریخ/ساعت پایین */}
        <div className="space-y-3 rounded-2xl border border-cborder bg-ccard px-3.5 py-3.5">
          <div>
            <span className="mb-1.5 block text-[13px] font-bold text-csoft">موعد پیگیری (گزینه‌های سریع)</span>
            <div className="flex flex-wrap items-center gap-2">
              {deadlineQuick.map((o) => {
                const on = deadlineDate === o.key;
                return (
                  <button
                    key={o.label}
                    type="button"
                    aria-pressed={on}
                    onClick={() => applyQuickDeadline(o.key)}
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
            </div>
            <span className="mt-1 block text-[12px] text-cmuted">
              گزینه‌ها بر مبنای «امروز» محاسبه می‌شوند؛ موعد ذخیره‌شده بدون انتخاب شما جابه‌جا نمی‌شود.
            </span>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label="مهلت اقدام (تاریخ)">
              <button
                type="button"
                className={dateButtonClass}
                onClick={() => setPickDeadlineDate(true)}
                aria-haspopup="dialog"
              >
                <span className="text-cmuted">
                  <CalendarDays size={14} className="text-cprimary" />
                </span>
                <span className="num font-bold">{fmtJFull(deadlineDate)}</span>
              </button>
            </Field>
            <Field label="مهلت اقدام (ساعت)">
              <TimeField value={deadlineTime} onChange={setDeadlineTime} ariaLabel="ساعت مهلت" />
            </Field>
          </div>
          {followUpDate && followUpDate !== deadlineDate && (
            <span className="block text-[12px] text-cmuted">
              موعد پیگیری ثبت‌شدهٔ قبلی: {fmtJFull(followUpDate)} — با تغییر مهلت، همگام می‌شود.
            </span>
          )}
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
          // تاریخ دلخواه مهلت — موعد پیگیری هم با آن همگام می‌شود (یک باکس کاری)
          setDeadlineDate(k);
          setFollowUpDate(k);
          setPickDeadlineDate(false);
        }}
      />
    </AdminDialog>
  );
}
