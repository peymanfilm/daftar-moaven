"use client";

// دیالوگ ساخت/ویرایش الگو — جدا از فهرست «الگوهای رویداد» (TemplatesManager)
// فیلدهای قابل استفادهٔ مجدد؛ اعضا از کاربران فعال

import { useMemo, useState } from "react";
import { Bookmark, Check, Users } from "lucide-react";
import { toast } from "sonner";
import {
  createMeetingTemplate,
  updateMeetingTemplate,
  type MeetingTemplateInput,
} from "@/lib/admin-api";
import type { Meeting, MeetingTemplate, MeetingType, ParticipantRole } from "@/lib/types";
import { MEETING_TYPE_LABEL } from "@/lib/types";
import type { ServerUser } from "@/lib/endpoints";
import { clockToMin, minToClock, toFa } from "@/lib/format";
import { errorMessage } from "@/lib/api";
import { TimeField } from "../TimeField";
import { AdminButton, AdminInput, AdminTextarea, Field, inputClass } from "../ui";

export function TemplateFormDialog({
  template,
  users,
  onClose,
  onSaved,
}: {
  template: MeetingTemplate | null;
  users: ServerUser[];
  onClose: () => void;
  onSaved: (t: MeetingTemplate, isNew: boolean) => void;
}) {
  const isNew = !template;
  const activeUsers = useMemo(() => users.filter((u) => u.isActive !== false), [users]);
  const [busy, setBusy] = useState(false);
  const [name, setName] = useState(template?.name ?? "");
  const [title, setTitle] = useState(template?.title ?? "");
  const [type, setType] = useState<MeetingType>(template?.type ?? "internal_deputy");
  const [start, setStart] = useState(template?.start ?? 9 * 60);
  const [end, setEnd] = useState(template?.end ?? 10 * 60 + 30);
  const [location, setLocation] = useState(template?.location ?? "");
  const [agenda, setAgenda] = useState(template?.agenda ?? "");
  const [mealEnabled, setMealEnabled] = useState(Boolean(template?.mealEnabled));
  const [mealType, setMealType] = useState<Meeting["mealType"]>(template?.mealType ?? "lunch");
  const [term, setTerm] = useState(template?.term ?? "");
  const [courseName, setCourseName] = useState(template?.courseName ?? "");
  const [participants, setParticipants] = useState<{ userId: string; role?: ParticipantRole }[]>(
    () => (template?.participants ?? []).map((p) => ({ userId: p.userId, ...(p.role ? { role: p.role } : {}) })),
  );
  const [showErrors, setShowErrors] = useState(false);

  const isTeaching = type.endsWith("teaching");
  const timeError = end <= start;
  const nameOk = name.trim().length >= 2;
  const titleOk = title.trim().length >= 2;
  const locationOk = location.trim().length >= 1;
  const canSave = nameOk && titleOk && locationOk && !timeError && !busy;

  const togglePerson = (userId: string) =>
    setParticipants((prev) =>
      prev.some((p) => p.userId === userId) ? prev.filter((p) => p.userId !== userId) : [...prev, { userId }],
    );

  const save = async () => {
    if (!nameOk || !titleOk || !locationOk) {
      setShowErrors(true);
      return;
    }
    if (timeError) {
      toast.error("ساعت پایان باید بعد از شروع باشد");
      return;
    }
    setBusy(true);
    try {
      const payload: MeetingTemplateInput = {
        name: name.trim(),
        title: title.trim(),
        type,
        start,
        end,
        location: location.trim(),
        agenda: agenda.trim() || null,
        mealEnabled,
        mealType: mealEnabled ? (mealType ?? "other") : null,
        mealNotes: template?.mealNotes ?? null,
        term: isTeaching && term.trim() ? term.trim() : null,
        courseName: isTeaching && courseName.trim() ? courseName.trim() : null,
        participants,
        guests: template?.guests ?? [],
        organizerUnitId: template?.organizerUnitId ?? null,
        hostUnitId: template?.hostUnitId ?? null,
        relatedUnitIds: template?.relatedUnitIds ?? [],
      };
      const saved = isNew ? await createMeetingTemplate(payload) : await updateMeetingTemplate(template!.id, payload);
      toast.success(isNew ? `الگوی «${saved.name}» ساخته شد` : `الگوی «${saved.name}» به‌روزرسانی شد`);
      onSaved(saved, isNew);
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setBusy(false);
    }
  };

  const nameById = useMemo(() => {
    const m: Record<string, ServerUser> = {};
    for (const u of users) m[u.id] = u;
    return m;
  }, [users]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/55" onClick={onClose} />
      <div
        className="glass-card relative z-10 max-h-[90vh] w-full max-w-[560px] overflow-y-auto slim-scroll p-5"
        style={{ animation: "screen-in .18s ease-out" }}
        role="dialog"
        aria-modal="true"
        aria-label={isNew ? "الگوی جدید" : "ویرایش الگو"}
      >
        <h3 className="flex items-center gap-2 text-[16px] font-extrabold">
          <Bookmark size={17} className="text-cprimary" aria-hidden />
          {isNew ? "الگوی جدید" : `ویرایش الگوی «${template!.name}»`}
        </h3>
        <p className="mt-1 text-[12.5px] leading-5 text-cmuted">
          الگو فقط دادهٔ قابل استفادهٔ مجدد را نگه می‌دارد؛ تاریخ اجرای جدید هنگام ساخت رویداد تعیین می‌شود.
        </p>

        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <Field label="نام الگو" hint="مثال: شورای مدیران">
            <AdminInput value={name} onChange={(e) => setName(e.target.value)} aria-invalid={showErrors && !nameOk} />
            {showErrors && !nameOk && <p className="mt-1 text-[12px] font-bold text-cdanger">نام الگو را وارد کنید</p>}
          </Field>
          <Field label="عنوان رویداد">
            <AdminInput value={title} onChange={(e) => setTitle(e.target.value)} aria-invalid={showErrors && !titleOk} />
          </Field>
          <Field label="نوع رویداد">
            <select value={type} onChange={(e) => setType(e.target.value as MeetingType)} className={inputClass}>
              <optgroup label="درون‌سازمانی">
                {(Object.keys(MEETING_TYPE_LABEL) as MeetingType[])
                  .filter((t) => t.startsWith("internal"))
                  .map((t) => (
                    <option key={t} value={t}>
                      {MEETING_TYPE_LABEL[t]}
                    </option>
                  ))}
              </optgroup>
              <optgroup label="برون‌سازمانی">
                {(Object.keys(MEETING_TYPE_LABEL) as MeetingType[])
                  .filter((t) => t.startsWith("external"))
                  .map((t) => (
                    <option key={t} value={t}>
                      {MEETING_TYPE_LABEL[t]}
                    </option>
                  ))}
              </optgroup>
            </select>
          </Field>
          <Field label="مکان پیشنهادی">
            <AdminInput
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              aria-invalid={showErrors && !locationOk}
              placeholder="مثال: اتاق جلسات معاونت"
            />
          </Field>
          <Field label="ساعت شروع پیشنهادی">
            <TimeField
              value={minToClock(start)}
              onChange={(c) => setStart(clockToMin(c))}
              ariaLabel="ساعت شروع پیشنهادی الگو"
            />
          </Field>
          <Field label="ساعت پایان پیشنهادی">
            <TimeField
              value={minToClock(end)}
              onChange={(c) => setEnd(clockToMin(c))}
              ariaLabel="ساعت پایان پیشنهادی الگو"
            />
          </Field>
          {timeError && <p className="text-[12px] font-bold text-cdanger sm:col-span-2">ساعت پایان باید بعد از شروع باشد</p>}
          {isTeaching && (
            <>
              <Field label="ترم">
                <AdminInput value={term} onChange={(e) => setTerm(e.target.value)} placeholder="۱۴۰۴-۲" />
              </Field>
              <Field label="نام درس">
                <AdminInput value={courseName} onChange={(e) => setCourseName(e.target.value)} />
              </Field>
            </>
          )}
          <Field label="دستور جلسه (اختیاری)">
            <AdminTextarea value={agenda} onChange={(e) => setAgenda(e.target.value)} rows={2} />
          </Field>
          <Field label="پذیرایی">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setMealEnabled((v) => !v)}
                aria-pressed={mealEnabled}
                className={
                  "flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-xl border text-[13.5px] font-bold transition-colors " +
                  (mealEnabled ? "border-cprimary/60 bg-cprimary-soft text-cprimary" : "border-cborder bg-ccard2 text-cmuted")
                }
              >
                {mealEnabled && <Check size={14} aria-hidden />}
                {mealEnabled ? "همراه با پذیرایی" : "بدون پذیرایی"}
              </button>
              {mealEnabled && (
                <select
                  value={mealType ?? "other"}
                  onChange={(e) => setMealType(e.target.value as Meeting["mealType"])}
                  className={inputClass + " max-w-[130px]"}
                >
                  <option value="breakfast">صبحانه</option>
                  <option value="lunch">ناهار</option>
                  <option value="dinner">شام</option>
                  <option value="other">سایر</option>
                </select>
              )}
            </div>
          </Field>
        </div>

        {/* اعضا */}
        <div className="mt-4">
          <p className="mb-2 flex items-center gap-1.5 text-[13px] font-bold text-csoft">
            <Users size={14} aria-hidden />
            اعضای الگو ({toFa(participants.length)} نفر) — وضعیت پاسخ در رویداد جدید «در انتظار» می‌شود
          </p>
          <div className="flex max-h-[190px] flex-wrap gap-1.5 overflow-y-auto rounded-xl border border-cborder bg-ccard2/60 p-3 slim-scroll">
            {activeUsers.map((u) => {
              const selected = participants.some((p) => p.userId === u.id);
              return (
                <button
                  key={u.id}
                  type="button"
                  onClick={() => togglePerson(u.id)}
                  aria-pressed={selected}
                  className={
                    "flex min-h-[34px] items-center gap-1 rounded-full border px-3 text-[12.5px] font-bold transition-colors " +
                    (selected ? "border-cprimary/60 bg-cprimary-soft text-cprimary" : "border-cborder bg-ccard text-cmuted hover:text-csoft")
                  }
                >
                  {selected && <Check size={12} aria-hidden />}
                  {u.name}
                </button>
              );
            })}
            {activeUsers.length === 0 && <p className="text-[12.5px] text-cmuted">کاربر فعالی یافت نشد.</p>}
          </div>
          {participants.length > 0 && (
            <p className="mt-1.5 text-[11.5px] text-cmuted">
              {participants
                .map((p) => nameById[p.userId]?.name ?? p.userId)
                .slice(0, 8)
                .join("، ")}
              {participants.length > 8 ? ` و ${toFa(participants.length - 8)} نفر دیگر` : ""}
            </p>
          )}
        </div>

        <div className="mt-5 flex justify-end gap-2">
          <AdminButton onClick={onClose}>انصراف</AdminButton>
          <AdminButton tone="primary" busy={busy} disabled={!canSave} onClick={() => void save()}>
            <Check size={13} />
            {isNew ? "ساخت الگو" : "ذخیرهٔ تغییرات"}
          </AdminButton>
        </div>
      </div>
    </div>
  );
}
