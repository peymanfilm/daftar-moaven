"use client";

// کتابخانهٔ «الگوهای رویداد» — چرخهٔ کامل مدیریت در موبایل
//  • فهرست + جست‌وجوی فارسی (نرمال‌سازی ی/ي، ک/ك، فاصله)
//  • ساخت الگوی نو از صفر (بدون نیاز به رویداد قبلی)
//  • ویرایش الگو (نام/عنوان/نوع/ساعت/مکان/دستور جلسه/پذیرایی/تدریس/اعضا)
//  • حذف با تأیید دوم
//  • استفاده برای ثبت رویداد — تاریخ/ساعت اجرای جدید را کاربر صریحاً تعیین می‌کند
// مجوزها: فهرست = همهٔ واردشده‌ها؛ ویرایش/حذف = سازندهٔ الگو یا دفتر (هم‌راستا با سرور)

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Bookmark,
  Check,
  ChevronLeft,
  Clock,
  MapPin,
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
  type MeetingTemplate,
} from "@/lib/endpoints";
import {
  MEETING_TYPE_LABEL,
  meetingBadgeLabel,
  type Meeting,
  type MeetingType,
  type ParticipantRole,
} from "@/lib/types";
import { MEAL_TYPE_LABEL } from "@/lib/sms-templates";
import { fmtTime, toFa } from "@/lib/format";
import { fmtJDate } from "@/lib/jalali";
import { dayKeyInTz } from "@/lib/now";
import { norm } from "@/lib/persian";
import { useMe, usePeople } from "@/hooks/use-people";
import { isAdminRole } from "@/lib/store";
import { Sheet, TimePickerSheet } from "@/components/app/Pickers";
import { meetingToTemplateInput } from "./TemplateSheetHelpers";

type TemplateFormState = {
  name: string;
  title: string;
  type: MeetingType;
  start: number;
  end: number;
  location: string;
  agenda: string;
  mealEnabled: boolean;
  mealType: Meeting["mealType"];
  term: string;
  courseName: string;
  participants: { userId: string; role?: ParticipantRole }[];
};

const EMPTY_FORM: TemplateFormState = {
  name: "",
  title: "",
  type: "internal_deputy",
  start: 9 * 60,
  end: 10 * 60 + 30,
  location: "",
  agenda: "",
  mealEnabled: false,
  mealType: null,
  term: "",
  courseName: "",
  participants: [],
};

export function TemplateSheet({
  open,
  onClose,
  onSelect,
}: {
  open: boolean;
  onClose: () => void;
  onSelect: (t: MeetingTemplate) => void;
}) {
  const me = useMe();
  const isOffice = isAdminRole(me);
  const [templates, setTemplates] = useState<MeetingTemplate[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [query, setQuery] = useState("");

  // حالت‌های مدیریت
  const [editorOpen, setEditorOpen] = useState(false);
  const [editing, setEditing] = useState<MeetingTemplate | null>(null); // null = الگوی نو
  const [deleting, setDeleting] = useState<MeetingTemplate | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setTemplates(await fetchMeetingTemplates());
    } catch {
      toast.error("بارگذاری الگوها ناموفق بود");
      setTemplates([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (open) void load();
  }, [open, load]);

  // جست‌وجوی نرمال‌شدهٔ فارسی — سمت کلاینت روی فهرست کامل (سرور هم q را پشتیبانی می‌کند)
  const filtered = useMemo(() => {
    const list = templates ?? [];
    const n = norm(query.trim());
    if (!n) return list;
    return list.filter((t) => [t.name, t.title, t.location, t.agenda ?? ""].some((f) => norm(f).includes(n)));
  }, [templates, query]);

  const remove = async (t: MeetingTemplate) => {
    try {
      await deleteMeetingTemplate(t.id);
      toast.success(`الگوی «${t.name}» حذف شد`);
      setTemplates((prev) => prev?.filter((x) => x.id !== t.id) ?? null);
      setDeleting(null);
    } catch {
      toast.error("حذف الگو ناموفق بود");
    }
  };

  const openCreate = () => {
    setEditing(null);
    setEditorOpen(true);
  };

  const openEdit = (t: MeetingTemplate) => {
    setEditing(t);
    setEditorOpen(true);
  };

  return (
    <Sheet open={open} onClose={onClose} title="الگوهای رویداد">
      <div className="pb-4">
        <p className="mb-3 rounded-xl border border-cborder bg-ccard2 px-3 py-2.5 text-[12px] leading-5 text-cmuted">
          برای رویدادهای پرتکرار با تاریخ نامنظم (مثل شورای مدیران) الگو بسازید؛ انتخاب الگو، عنوان، اعضا، مکان و
          تنظیمات را پر می‌کند و <span className="font-extrabold text-csoft">تاریخ و ساعت اجرای جدید</span> را شما تعیین
          می‌کنید. ویرایش یا حذف الگو، رویدادهای قبلاً ساخته‌شده را تغییر نمی‌دهد.
        </p>

        {/* ساخت الگوی نو از صفر — بدون نیاز به رویداد قبلی */}
        <button
          type="button"
          onClick={openCreate}
          className="mb-3 flex min-h-[46px] w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-cprimary text-[14px] font-extrabold text-white transition-transform active:scale-[0.98]"
        >
          <Plus size={16} strokeWidth={2.5} aria-hidden />
          الگوی جدید
        </button>

        {/* جست‌وجوی الگوها */}
        {(templates?.length ?? 0) > 0 && (
          <div className="relative mb-3">
            <Search size={15} className="absolute right-3 top-1/2 -translate-y-1/2 text-cmuted" aria-hidden />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              type="search"
              placeholder="جست‌وجو در نام، عنوان، مکان…"
              aria-label="جست‌وجوی الگوها"
              className="w-full rounded-xl border border-cborder bg-ccard2 py-2.5 pl-9 pr-9 text-[13.5px] font-semibold outline-none placeholder:text-cmuted/70 focus:border-cprimary/60"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery("")}
                className="absolute left-2.5 top-1/2 flex h-6 w-6 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full bg-ccard text-cmuted"
                aria-label="پاک‌کردن جست‌وجو"
              >
                <X size={12} aria-hidden />
              </button>
            )}
          </div>
        )}

        {loading ? (
          <div className="flex items-center justify-center gap-2 py-10 text-[13px] font-bold text-cmuted">
            <RefreshCw size={15} className="animate-spin" aria-hidden />
            در حال بارگذاری الگوها…
          </div>
        ) : (templates?.length ?? 0) === 0 ? (
          <div className="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-cborder bg-ccard2 px-4 py-8 text-center">
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-cprimary-soft">
              <Bookmark size={20} className="text-cprimary" aria-hidden />
            </span>
            <p className="text-[14px] font-extrabold text-ctext">هنوز الگویی ذخیره نشده</p>
            <p className="max-w-[260px] text-[12px] leading-5 text-cmuted">
              همین حالا با «الگوی جدید» بسازید، یا رویدادهای پرتکرار را یک‌بار کامل ثبت کنید و از صفحهٔ جزئیات یا
              مرحلهٔ آخر فرم، «ذخیره به‌عنوان الگو» را بزنید.
            </p>
          </div>
        ) : filtered.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-cborder bg-ccard2 px-4 py-6 text-center text-[13px] font-bold text-cmuted">
            الگویی با این عبارت پیدا نشد.
          </div>
        ) : (
          <ul className="space-y-2">
            {filtered.map((t) => (
              <li key={t.id} className="flex items-stretch gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onSelect(t);
                    onClose();
                  }}
                  className="flex min-h-[64px] min-w-0 flex-1 cursor-pointer items-center gap-3 rounded-xl border border-cborder bg-ccard2 px-3 py-2.5 text-right transition-all hover:border-cprimary/50 active:scale-[0.99]"
                  aria-label={`استفاده از الگو ${t.name}`}
                >
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-cprimary-soft">
                    <Bookmark size={17} className="text-cprimary" aria-hidden />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[14px] font-extrabold text-ctext">{t.name}</span>
                    <span className="mt-0.5 flex items-center gap-1.5 truncate text-[11.5px] font-bold text-cmuted">
                      <span className="num">
                        {fmtTime(t.start)}–{fmtTime(t.end)}
                      </span>
                      · {meetingBadgeLabel(t.type)}
                      ·{" "}
                      <span className="num flex items-center gap-0.5">
                        <Users size={10} aria-hidden />
                        {toFa(t.participants?.length ?? 0)}
                      </span>
                      {t.lastUsedAt ? (
                        <span className="num">
                          · آخرین استفاده {fmtJDate(dayKeyInTz(new Date(t.lastUsedAt)), { withYear: false })}
                        </span>
                      ) : null}
                    </span>
                  </span>
                  <ChevronLeft size={16} className="shrink-0 text-cmuted" aria-hidden />
                </button>
                {(isOffice || t.createdById === me?.id) && (
                  <>
                    <button
                      type="button"
                      onClick={() => openEdit(t)}
                      className="flex w-11 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-cborder bg-ccard2 text-cmuted transition-colors hover:border-cprimary/50 hover:text-cprimary"
                      aria-label={`ویرایش الگو ${t.name}`}
                    >
                      <Pencil size={15} aria-hidden />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleting(t)}
                      className="flex w-11 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-cborder bg-ccard2 text-cmuted transition-colors hover:border-cdanger/40 hover:text-cdanger"
                      aria-label={`حذف الگو ${t.name}`}
                    >
                      <Trash2 size={15} aria-hidden />
                    </button>
                  </>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* ویرایش‌گر الگو — ساخت از صفر یا ویرایش الگوی موجود */}
      {editorOpen && (
        <TemplateEditorSheet
          template={editing}
          onClose={() => setEditorOpen(false)}
          onSaved={(saved, isNew) => {
            setTemplates((prev) => {
              const base = prev ?? [];
              return isNew ? [saved, ...base] : base.map((x) => (x.id === saved.id ? saved : x));
            });
            setEditorOpen(false);
          }}
        />
      )}

      {/* حذف با تأیید دوم — ویرایش/حذف الگو اثری بر رویدادهای ساخته‌شده ندارد */}
      {deleting && (
        <div className="absolute inset-0 z-[60] flex items-end justify-center p-4 sm:items-center">
          <div className="absolute inset-0 bg-black/65 backdrop-blur-sm" onClick={() => setDeleting(null)} />
          <div className="glass-card relative z-10 w-full max-w-[380px] p-5" style={{ animation: "screen-in .2s ease-out" }}>
            <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-cdanger/15 text-cdanger">
              <Trash2 size={22} aria-hidden />
            </span>
            <h3 className="mt-3 text-center text-[16px] font-extrabold">حذف الگوی «{deleting.name}»؟</h3>
            <p className="mt-1 text-center text-[13px] leading-5 text-cmuted">
              الگو از کتابخانه حذف می‌شود؛ رویدادهایی که قبلاً از روی آن ساخته شده‌اند سرِ جای خود می‌مانند.
            </p>
            <div className="mt-4 flex gap-2">
              <button
                type="button"
                onClick={() => setDeleting(null)}
                className="min-h-[46px] flex-1 rounded-xl border border-cborder bg-ccard2 text-[14.5px] font-bold text-csoft"
              >
                انصراف
              </button>
              <button
                type="button"
                onClick={() => void remove(deleting)}
                className="min-h-[46px] flex-1 rounded-xl bg-cdanger text-[14.5px] font-bold text-white"
              >
                حذف الگو
              </button>
            </div>
          </div>
        </div>
      )}
    </Sheet>
  );
}

/** ویرایش‌گر الگو — فیلدهای قابل استفادهٔ مجدد؛ اعضا از فهرست کاربران فعال چیده می‌شوند */
function TemplateEditorSheet({
  template,
  onClose,
  onSaved,
}: {
  template: MeetingTemplate | null;
  onClose: () => void;
  onSaved: (t: MeetingTemplate, isNew: boolean) => void;
}) {
  const people = usePeople();
  const me = useMe();
  const canManage = isAdminRole(me) || template?.createdById === me?.id;
  const isNew = !template;
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState<TemplateFormState>(() =>
    template
      ? {
          name: template.name,
          title: template.title,
          type: template.type,
          start: template.start,
          end: template.end,
          location: template.location,
          agenda: template.agenda ?? "",
          mealEnabled: Boolean(template.mealEnabled),
          mealType: template.mealType ?? null,
          term: template.term ?? "",
          courseName: template.courseName ?? "",
          participants: (template.participants ?? []).map((p) => ({
            userId: p.userId,
            ...(p.role ? { role: p.role } : {}),
          })),
        }
      : EMPTY_FORM,
  );
  const [timePick, setTimePick] = useState<"start" | "end" | null>(null);
  const [peopleOpen, setPeopleOpen] = useState(false);
  const set = <K extends keyof TemplateFormState>(k: K, v: TemplateFormState[K]) => setForm((f) => ({ ...f, [k]: v }));

  const isTeaching = form.type.endsWith("teaching");
  const timeError = form.end <= form.start;
  const nameOk = form.name.trim().length >= 2;
  const titleOk = form.title.trim().length >= 2;
  const locationOk = form.location.trim().length >= 1;
  const canSave = nameOk && titleOk && locationOk && !timeError && !busy;

  const save = async () => {
    if (!canSave) return;
    setBusy(true);
    try {
      const payload = {
        name: form.name.trim(),
        title: form.title.trim(),
        type: form.type,
        start: form.start,
        end: form.end,
        location: form.location.trim(),
        agenda: form.agenda.trim() || null,
        mealEnabled: form.mealEnabled,
        mealType: form.mealEnabled ? (form.mealType ?? "other") : null,
        mealNotes: null,
        term: isTeaching && form.term.trim() ? form.term.trim() : null,
        courseName: isTeaching && form.courseName.trim() ? form.courseName.trim() : null,
        participants: form.participants,
        guests: template?.guests ?? [],
        organizerUnitId: template?.organizerUnitId ?? null,
        hostUnitId: template?.hostUnitId ?? null,
        relatedUnitIds: template?.relatedUnitIds ?? [],
      };
      const saved = isNew ? await createMeetingTemplate(payload) : await updateMeetingTemplate(template!.id, payload);
      toast.success(isNew ? `الگوی «${saved.name}» ساخته شد` : `الگوی «${saved.name}» به‌روزرسانی شد`);
      onSaved(saved, isNew);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "ذخیرهٔ الگو ناموفق بود");
    } finally {
      setBusy(false);
    }
  };

  const personById = useCallback((id: string) => people.find((p) => p.id === id), [people]);
  const togglePerson = (id: string) =>
    setForm((f) => ({
      ...f,
      participants: f.participants.some((p) => p.userId === id)
        ? f.participants.filter((p) => p.userId !== id)
        : [...f.participants, { userId: id }],
    }));

  return (
    <>
      <Sheet open onClose={onClose} title={isNew ? "الگوی جدید" : "ویرایش الگو"}>
        <div className="space-y-3 pb-4">
          {!isNew && !canManage && (
            <p className="rounded-xl border border-cwarn/40 bg-cwarn/10 px-3 py-2 text-[12px] font-bold text-cwarn">
              فقط سازندهٔ الگو یا دفتر می‌تواند ویرایش کند.
            </p>
          )}

          <Field label="نام الگو" hint="نمایش در فهرست انتخاب — مثال: شورای مدیران">
            <input
              value={form.name}
              onChange={(e) => set("name", e.target.value)}
              disabled={!isNew && !canManage}
              placeholder="نام الگو"
              className="w-full rounded-xl border border-cborder bg-ccard2 px-3.5 py-2.5 text-[14px] font-bold outline-none placeholder:text-cmuted/70 focus:border-cprimary/60"
            />
            {!nameOk && form.name.length > 0 && <ErrorLine text="نام الگو دست‌کم ۲ حرف باشد" />}
          </Field>

          <Field label="عنوان رویداد">
            <input
              value={form.title}
              onChange={(e) => set("title", e.target.value)}
              disabled={!isNew && !canManage}
              placeholder="مثال: شورای مدیران"
              className="w-full rounded-xl border border-cborder bg-ccard2 px-3.5 py-2.5 text-[14px] font-bold outline-none placeholder:text-cmuted/70 focus:border-cprimary/60"
            />
          </Field>

          <Field label="نوع رویداد">
            <div className="grid grid-cols-2 gap-1.5">
              {(Object.keys(MEETING_TYPE_LABEL) as MeetingType[]).map((t) => (
                <button
                  key={t}
                  type="button"
                  disabled={!isNew && !canManage}
                  onClick={() => set("type", t)}
                  className={
                    "flex min-h-[40px] cursor-pointer items-center justify-center rounded-xl border px-2 text-[12px] font-extrabold transition-all " +
                    (form.type === t
                      ? "border-cprimary/60 bg-cprimary-soft text-cprimary"
                      : "border-cborder bg-ccard2 text-csoft")
                  }
                  aria-pressed={form.type === t}
                >
                  {meetingBadgeLabel(t)}
                </button>
              ))}
            </div>
          </Field>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={!isNew && !canManage}
              onClick={() => setTimePick("start")}
              className="flex min-h-[52px] cursor-pointer flex-col items-start justify-center rounded-xl border border-cborder bg-ccard2 px-3 text-right disabled:opacity-60"
            >
              <span className="flex items-center gap-1 text-[10.5px] font-bold text-cmuted">
                <Clock size={11} aria-hidden /> ساعت شروع پیشنهادی
              </span>
              <span className="num text-[14px] font-extrabold">{fmtTime(form.start)}</span>
            </button>
            <button
              type="button"
              disabled={!isNew && !canManage}
              onClick={() => setTimePick("end")}
              className="flex min-h-[52px] cursor-pointer flex-col items-start justify-center rounded-xl border border-cborder bg-ccard2 px-3 text-right disabled:opacity-60"
            >
              <span className="flex items-center gap-1 text-[10.5px] font-bold text-cmuted">
                <Clock size={11} aria-hidden /> ساعت پایان پیشنهادی
              </span>
              <span className={"num text-[14px] font-extrabold " + (timeError ? "text-cdanger" : "")}>{fmtTime(form.end)}</span>
            </button>
          </div>
          {timeError && <ErrorLine text="ساعت پایان باید بعد از شروع باشد" />}

          <Field label="مکان پیشنهادی">
            <div className="relative">
              <MapPin size={14} className="absolute right-3 top-1/2 -translate-y-1/2 text-cmuted" aria-hidden />
              <input
                value={form.location}
                onChange={(e) => set("location", e.target.value)}
                disabled={!isNew && !canManage}
                placeholder="مثال: اتاق جلسات معاونت"
                className="w-full rounded-xl border border-cborder bg-ccard2 py-2.5 pl-3 pr-9 text-[14px] font-bold outline-none placeholder:text-cmuted/70 focus:border-cprimary/60"
              />
            </div>
          </Field>

          <Field label="دستور جلسه (اختیاری)">
            <textarea
              value={form.agenda}
              onChange={(e) => set("agenda", e.target.value)}
              disabled={!isNew && !canManage}
              rows={2}
              className="w-full resize-none rounded-xl border border-cborder bg-ccard2 px-3.5 py-2.5 text-[14px] font-semibold outline-none placeholder:text-cmuted/70 focus:border-cprimary/60"
            />
          </Field>

          {isTeaching && (
            <div className="grid grid-cols-2 gap-2">
              <Field label="ترم">
                <input
                  value={form.term}
                  onChange={(e) => set("term", e.target.value)}
                  disabled={!isNew && !canManage}
                  placeholder="۱۴۰۴-۲"
                  className="w-full rounded-xl border border-cborder bg-ccard2 px-3 py-2.5 text-[13.5px] font-bold outline-none focus:border-cprimary/60"
                />
              </Field>
              <Field label="نام درس">
                <input
                  value={form.courseName}
                  onChange={(e) => set("courseName", e.target.value)}
                  disabled={!isNew && !canManage}
                  className="w-full rounded-xl border border-cborder bg-ccard2 px-3 py-2.5 text-[13.5px] font-bold outline-none focus:border-cprimary/60"
                />
              </Field>
            </div>
          )}

          <button
            type="button"
            disabled={!isNew && !canManage}
            onClick={() => set("mealEnabled", !form.mealEnabled)}
            className={
              "flex min-h-[46px] w-full cursor-pointer items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-[13.5px] font-bold transition-colors " +
              (form.mealEnabled ? "border-cprimary/50 bg-cprimary-soft text-cprimary" : "border-cborder bg-ccard2 text-csoft")
            }
            aria-pressed={form.mealEnabled}
          >
            همراه با وعدهٔ پذیرایی
            {form.mealEnabled && <Check size={15} aria-hidden />}
          </button>
          {form.mealEnabled && (
            <div className="flex flex-wrap gap-1.5">
              {(["breakfast", "lunch", "dinner", "other"] as const).map((mt) => (
                <button
                  key={mt}
                  type="button"
                  disabled={!isNew && !canManage}
                  onClick={() => set("mealType", mt)}
                  className={
                    "rounded-full border px-3 py-1.5 text-[12px] font-extrabold transition-colors " +
                    (form.mealType === mt ? "border-cprimary/60 bg-cprimary-soft text-cprimary" : "border-cborder bg-ccard2 text-csoft")
                  }
                  aria-pressed={form.mealType === mt}
                >
                  {MEAL_TYPE_LABEL[mt]}
                </button>
              ))}
            </div>
          )}

          {/* اعضای الگو — از کاربران فعال؛ وضعیت پاسخ در رویداد جدید همیشه «در انتظار» است */}
          <Field label={`اعضای الگو (${toFa(form.participants.length)} نفر)`}>
            <button
              type="button"
              disabled={!isNew && !canManage}
              onClick={() => setPeopleOpen(true)}
              className="flex min-h-[46px] w-full cursor-pointer items-center justify-between gap-2 rounded-xl border border-cborder bg-ccard2 px-3.5 text-[13.5px] font-bold text-csoft disabled:opacity-60"
            >
              <span className="flex items-center gap-1.5">
                <Users size={14} aria-hidden />
                انتخاب اعضا از فهرست همکاران
              </span>
              <span className="num rounded-full bg-ccard px-2 py-0.5 text-[11.5px] font-extrabold text-cmuted">
                {toFa(form.participants.length)} نفر
              </span>
            </button>
            {form.participants.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {form.participants.map((p) => {
                  const person = personById(p.userId);
                  return (
                    <button
                      key={p.userId}
                      type="button"
                      disabled={!isNew && !canManage}
                      onClick={() => togglePerson(p.userId)}
                      className="flex cursor-pointer items-center gap-1 rounded-full border border-cborder bg-ccard px-2.5 py-1 text-[12px] font-bold text-csoft"
                      aria-label={`حذف ${person?.name ?? "عضو"} از الگو`}
                    >
                      {person?.name ?? p.userId}
                      <X size={11} aria-hidden />
                    </button>
                  );
                })}
              </div>
            )}
            {!isNew && (
              <p className="mt-1.5 text-[11px] leading-4 text-cmuted">
                مهمانان الگو فقط از طریق «ذخیره به‌عنوان الگو» روی یک رویداد واقعی به‌روزرسانی می‌شوند.
              </p>
            )}
          </Field>

          <div className="flex gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[48px] flex-1 rounded-xl border border-cborder bg-ccard2 text-[14.5px] font-extrabold text-csoft"
            >
              انصراف
            </button>
            <button
              type="button"
              disabled={!canSave}
              onClick={() => void save()}
              className="flex min-h-[48px] flex-[1.4] items-center justify-center gap-1.5 rounded-xl bg-cprimary text-[14.5px] font-extrabold text-white disabled:opacity-60"
              aria-busy={busy}
            >
              <Check size={15} aria-hidden />
              {busy ? "در حال ذخیره…" : isNew ? "ساخت الگو" : "ذخیرهٔ تغییرات"}
            </button>
          </div>
        </div>
      </Sheet>

      {/* انتخاب اعضا */}
      {peopleOpen && (
        <Sheet open onClose={() => setPeopleOpen(false)} title="انتخاب اعضای الگو">
          <div className="max-h-[52vh] space-y-1.5 overflow-y-auto pb-4 slim-scroll">
            {people.map((p) => {
              const selected = form.participants.some((x) => x.userId === p.id);
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => togglePerson(p.id)}
                  className={
                    "flex min-h-[48px] w-full cursor-pointer items-center gap-2.5 rounded-xl border px-3 py-2 text-right transition-colors " +
                    (selected ? "border-cprimary/60 bg-cprimary-soft" : "border-cborder bg-ccard2")
                  }
                  aria-pressed={selected}
                >
                  <span
                    className={
                      "flex h-5 w-5 shrink-0 items-center justify-center rounded-md border " +
                      (selected ? "border-cprimary bg-cprimary text-white" : "border-cborder bg-ccard")
                    }
                    aria-hidden
                  >
                    {selected && <Check size={12} />}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13.5px] font-bold">{p.name}</span>
                    <span className="block truncate text-[11px] text-cmuted">{p.role}</span>
                  </span>
                </button>
              );
            })}
          </div>
        </Sheet>
      )}

      <TimePickerSheet
        open={timePick === "start"}
        onClose={() => setTimePick(null)}
        value={form.start}
        onChange={(min) => set("start", min)}
      />
      <TimePickerSheet
        open={timePick === "end"}
        onClose={() => setTimePick(null)}
        value={form.end}
        onChange={(min) => set("end", min)}
      />
    </>
  );
}

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="mb-1 text-[11.5px] font-bold text-cmuted">{label}</p>
      {children}
      {hint && <p className="mt-1 text-[10.5px] text-cmuted/80">{hint}</p>}
    </div>
  );
}

function ErrorLine({ text }: { text: string }) {
  return <p className="mt-1 text-[11.5px] font-bold text-cdanger">{text}</p>;
}

// re-export برای سازگاری با مسیرهای import فعلی
export { meetingToTemplateInput };
