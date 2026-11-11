"use client";

// مدیریت «الگوهای رویداد» در وب — چرخهٔ کامل:
// فهرست + جست‌وجوی فارسی، ساخت الگوی نو از صفر، ویرایش، حذف با تأیید،
// و «استفاده» = بازکردن فرم ثبت رویداد با پیش‌پرکردن دادهٔ قابل استفادهٔ مجدد
// (تاریخ اجرای جدید همیشه باید در فرم تعیین شود).
// مجوزها هم‌راستا با سرور: فهرست = همهٔ واردشده‌ها؛ ویرایش/حذف = سازنده یا دفتر.

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Bookmark,
  Check,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  Users,
  X,
} from "lucide-react";
import { toast } from "sonner";
import {
  createMeetingTemplate,
  deleteMeetingTemplate,
  fetchMeetingTemplates,
  updateMeetingTemplate,
  type MeetingTemplateInput,
} from "@/lib/admin-api";
import type { Meeting, MeetingTemplate, MeetingType, ParticipantRole } from "@/lib/types";
import { MEETING_TYPE_LABEL } from "@/lib/types";
import type { ServerUser } from "@/lib/endpoints";
import { norm } from "@/lib/persian";
import { clockToMin, minToClock, fmtTime, toFa } from "@/lib/format";
import { errorMessage } from "@/lib/api";
import { TimeField } from "../TimeField";
import { AdminButton, AdminCard, AdminInput, AdminTextarea, EmptyState, Field, inputClass } from "../ui";

export function TemplatesManager({
  users,
  onUse,
}: {
  users: ServerUser[];
  /** استفاده از الگو — فرم ثبت رویداد با دادهٔ الگو باز می‌شود */
  onUse: (t: MeetingTemplate) => void;
}) {
  const [templates, setTemplates] = useState<MeetingTemplate[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [editing, setEditing] = useState<MeetingTemplate | "new" | null>(null);
  const [deleting, setDeleting] = useState<MeetingTemplate | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setTemplates(await fetchMeetingTemplates());
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const filtered = useMemo(() => {
    const n = norm(query.trim());
    if (!n) return templates;
    return templates.filter((t) =>
      [t.name, t.title, t.location, t.agenda ?? ""].some((f) => norm(f).includes(n)),
    );
  }, [templates, query]);

  return (
    <AdminCard>
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-cborder px-4 py-3.5">
        <div>
          <h3 className="flex items-center gap-2 text-[15px] font-extrabold">
            <Bookmark size={16} className="text-cprimary" aria-hidden />
            الگوهای رویداد
          </h3>
          <p className="mt-0.5 text-[12.5px] text-cmuted">
            برای رویدادهای پرتکرار با تاریخ نامنظم (مثل شورای مدیران) — ویرایش/حذف الگو اثری بر رویدادهای ساخته‌شده ندارد
          </p>
        </div>
        <AdminButton tone="primary" onClick={() => setEditing("new")}>
          <Plus size={13} />
          الگوی جدید
        </AdminButton>
      </div>

      {/* جست‌وجو */}
      {templates.length > 0 && (
        <div className="px-4 pt-3.5">
          <div className="flex items-center gap-2 rounded-xl border border-cborder bg-ccard2 px-3 py-2.5 focus-within:border-cprimary/60">
            <Search size={16} className="shrink-0 text-cmuted" aria-hidden />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="جست‌وجو در نام، عنوان، مکان، دستور جلسه…"
              aria-label="جست‌وجوی الگوها"
              className="w-full bg-transparent text-[14px] font-semibold outline-none placeholder:text-cmuted/70"
            />
            {query.trim() && (
              <button
                type="button"
                onClick={() => setQuery("")}
                className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-cmuted hover:bg-ccard hover:text-ctext"
                aria-label="پاک‌کردن جست‌وجو"
              >
                <X size={13} aria-hidden />
              </button>
            )}
          </div>
        </div>
      )}

      {loading ? (
        <EmptyState icon={<RefreshCw size={20} className="animate-spin" />} title="در حال بارگذاری الگوها…" />
      ) : templates.length === 0 ? (
        <EmptyState
          icon={<Bookmark size={20} />}
          title="هنوز الگویی ذخیره نشده"
          hint="با «الگوی جدید» بسازید، یا از مرحلهٔ آخر فرم ثبت رویداد «ذخیره به‌عنوان الگو» را بزنید"
        />
      ) : filtered.length === 0 ? (
        <EmptyState icon={<Search size={20} />} title="الگویی با این عبارت پیدا نشد" />
      ) : (
        <ul className="divide-y divide-cborder/60 px-4">
          {filtered.map((t) => (
            <li key={t.id} className="flex flex-wrap items-center gap-3 py-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-cprimary-soft">
                <Bookmark size={17} className="text-cprimary" aria-hidden />
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[14.5px] font-extrabold">{t.name}</p>
                <p className="mt-0.5 flex flex-wrap items-center gap-x-2 truncate text-[12px] font-bold text-cmuted">
                  <span className="num">{fmtTime(t.start)}–{fmtTime(t.end)}</span>
                  <span>· {t.title}</span>
                  <span>· {t.location}</span>
                  <span className="num flex items-center gap-0.5">
                    · <Users size={11} aria-hidden />
                    {toFa(t.participants?.length ?? 0)} عضو
                  </span>
                  {t.createdByName && <span>· {t.createdByName}</span>}
                  {t.lastUsedAt && (
                    <span className="num">· آخرین استفاده {new Date(t.lastUsedAt).toLocaleDateString("fa-IR")}</span>
                  )}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-1.5">
                <AdminButton tone="primary" onClick={() => onUse(t)} title="ثبت رویداد از روی این الگو">
                  <Check size={13} />
                  استفاده
                </AdminButton>
                <AdminButton onClick={() => setEditing(t)} title="ویرایش الگو">
                  <Pencil size={13} />
                </AdminButton>
                <AdminButton
                  onClick={() => setDeleting(t)}
                  className="!border-cdanger/40 !text-cdanger hover:!bg-cdanger/10"
                  title="حذف الگو"
                >
                  <Trash2 size={13} />
                </AdminButton>
              </div>
            </li>
          ))}
        </ul>
      )}

      {/* ویرایش‌گر/ساخت الگو */}
      {editing && (
        <TemplateFormDialog
          template={editing === "new" ? null : editing}
          users={users}
          onClose={() => setEditing(null)}
          onSaved={(saved, isNew) => {
            setTemplates((prev) => (isNew ? [saved, ...prev] : prev.map((x) => (x.id === saved.id ? saved : x))));
            setEditing(null);
          }}
        />
      )}

      {/* حذف با تأیید دوم */}
      {deleting && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/55" onClick={() => setDeleting(null)} />
          <div
            className="glass-card relative z-10 w-full max-w-[420px] p-5"
            style={{ animation: "screen-in .18s ease-out" }}
            role="dialog"
            aria-modal="true"
            aria-label="تأیید حذف الگو"
          >
            <span className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-cdanger/15 text-cdanger">
              <Trash2 size={20} aria-hidden />
            </span>
            <h3 className="mt-3 text-center text-[16px] font-extrabold">حذف الگوی «{deleting.name}»؟</h3>
            <p className="mt-1 text-center text-[13px] leading-5 text-cmuted">
              الگو از کتابخانه حذف می‌شود؛ رویدادهایی که قبلاً از روی آن ساخته شده‌اند سرِ جای خود می‌مانند.
            </p>
            <div className="mt-4 flex gap-2">
              <AdminButton onClick={() => setDeleting(null)}>انصراف</AdminButton>
              <AdminButton
                tone="primary"
                className="!bg-cdanger"
                onClick={async () => {
                  try {
                    await deleteMeetingTemplate(deleting.id);
                    toast.success(`الگوی «${deleting.name}» حذف شد`);
                    setTemplates((prev) => prev.filter((x) => x.id !== deleting.id));
                  } catch (error) {
                    toast.error(errorMessage(error));
                  } finally {
                    setDeleting(null);
                  }
                }}
              >
                <Trash2 size={13} />
                حذف الگو
              </AdminButton>
            </div>
          </div>
        </div>
      )}
    </AdminCard>
  );
}

/** دیالوگ ساخت/ویرایش الگو — فیلدهای قابل استفادهٔ مجدد؛ اعضا از کاربران فعال */
function TemplateFormDialog({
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
