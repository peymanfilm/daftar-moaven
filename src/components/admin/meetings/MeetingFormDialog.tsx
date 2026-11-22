"use client";

// دیالوگ ثبت/ویرایش رویداد — هم‌راستا با «فرم ثبت رویداد» اپ موبایل:
// نوع و دامنه، شرح/دستور جلسه، زمان و مکان تفصیلی (نام آزاد + آدرس + توضیح)،
// واحدهای سازمانی (برگزارکننده/میزبان/مرتبط + ثبت واحد جدید)، شرکت‌کنندگان
// داخلی با نقش، مهمانان بیرونی (دفترچه/گوشی/دستی)، پذیرایی، تدریس، تکرار
// و یادداشت محرمانه.
// (بخش‌های نمایشی به siblingهای پوشهٔ meeting-form/ جدا شده‌اند — طرح تقسیم، ردیف ۲)

import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import {
  createMeeting,
  createMeetingTemplate,
  createOrgUnit,
  fetchOrgUnits,
  touchMeetingTemplate,
  updateMeeting,
  type AdminLocation,
  type MeetingTemplate,
  type OrgUnit,
} from "@/lib/admin-api";
import { errorMessage } from "@/lib/api";
import {
  type Meeting,
  type MeetingScope,
  type MeetingType,
  type MealType,
  type Mission,
  type ParticipantRole,
} from "@/lib/types";
import type { ServerUser } from "@/lib/endpoints";
import { dayKeyInTz } from "@/lib/now";
import { clockToMin, minToClock } from "@/lib/format";
import { JalaliDatePicker } from "@/components/app/Pickers";
import {
  CATEGORIES,
  JALASEH_SUBTYPES,
  TYPE_FOR,
  categoryOf,
  type TopCategory,
} from "@/components/app/create-meeting/config";
import { pushBackHandler } from "@/lib/back-handler";
import { ACCENTS, CATEGORY_TONES, STEP_HINTS, STEPS } from "./meeting-form/constants";
import type { GuestRow } from "./GuestsEditor";
import { MeetingFormFooter, MeetingFormHeader, MeetingFormSteps } from "./meeting-form/FormChrome";
import { TypeScopeSection } from "./meeting-form/TypeScopeSection";
import { WhenSection } from "./meeting-form/WhenSection";
import { GuestsSection, PeopleSection, UnitsSection } from "./meeting-form/UnitsPeopleSections";
import { MealSection, TeachingSection } from "./meeting-form/MealTeachingSections";
import { AdvancedSection } from "./meeting-form/AdvancedSection";
import { SummaryAside } from "./meeting-form/SummaryAside";

export function MeetingFormDialog({
  meeting,
  fromMeeting,
  initialTemplate,
  users,
  locations,
  missions,
  meetings,
  defaultMissionId,
  onClose,
  onDone,
}: {
  meeting?: Meeting | null;
  /** ثبت دوباره از روی رویداد قبلی — فقط دادهٔ قابل استفادهٔ مجدد پیش‌پر می‌شود */
  fromMeeting?: Meeting | null;
  /** ثبت از روی الگو (از مدیریت الگوها) — همان پیش‌پرکردن + ثبت استفاده */
  initialTemplate?: MeetingTemplate | null;
  users: ServerUser[];
  locations: AdminLocation[];
  missions: Mission[];
  meetings?: Meeting[];
  defaultMissionId?: string;
  onClose: () => void;
  /** پس از ذخیرهٔ موفق — رویداد ساخته‌شده (برای اطلاع فیلتر) */
  onDone: (created?: Meeting) => void;
}) {
  const isEdit = Boolean(meeting);
  // الگوی منبع برای ثبت سریع — پس از ساخت موفق رویداد، lastUsedAt به‌روز می‌شود
  const [sourceTemplateId, setSourceTemplateId] = useState<string | null>(null);
  // مبدأ «ثبت دوباره» — وضعیت برگزاری/پاسخ حاضرین/یادداشت محرمانه کپی نمی‌شود
  const base = meeting ?? fromMeeting ?? null;
  const activeUsers = useMemo(() => users.filter((u) => u.isActive !== false), [users]);

  const initialType = base?.type ?? "internal_deputy";
  const [topCategory, setTopCategory] = useState<TopCategory>(() => categoryOf(initialType));
  const [scope, setScope] = useState<MeetingScope>(initialType.startsWith("external_") ? "external" : "internal");
  const [type, setType] = useState<MeetingType>(initialType);
  const [title, setTitle] = useState(base?.title ?? "");
  const [agenda, setAgenda] = useState(base?.agenda ?? "");
  // تاریخ اجرای جدید تصمیم کاربر است — حتی در ثبت دوباره از امروز شروع می‌شود
  // (مبنای «امروزِ تهران» — هماهنگ با کل برنامه، نه ساعت دستگاه)
  const [date, setDate] = useState(meeting?.dateKey ?? dayKeyInTz(new Date()));
  // ساعت پیشنهادی از مبدأ — کاربر در مرحلهٔ زمان آن را تأیید/اصلاح می‌کند
  const [start, setStart] = useState(minToClock(base?.start ?? 10 * 60));
  const [end, setEnd] = useState(minToClock(base?.end ?? 11 * 60));
  const [location, setLocation] = useState(base?.location ?? locations[0]?.name ?? "");
  const [locationAddress, setLocationAddress] = useState(base?.locationAddress ?? "");
  const [locationNotes, setLocationNotes] = useState(base?.locationNotes ?? "");
  const [participants, setParticipants] = useState<string[]>(
    (base?.participants ?? []).map((p) => p.personId),
  );
  const [roles, setRoles] = useState<Record<string, ParticipantRole>>(() => {
    const map: Record<string, ParticipantRole> = {};
    for (const p of base?.participants ?? []) if (p.role) map[p.personId] = p.role;
    return map;
  });
  const [guests, setGuests] = useState<GuestRow[]>(() =>
    (base?.guests ?? []).map((g) => ({
      name: g.name,
      position: g.position ?? "",
      org: g.org ?? "",
      mobile: g.mobile ?? "",
      role: g.role ?? "member",
      contactId: g.contactId ?? null,
    })),
  );
  // واحدهای سازمانی
  const [units, setUnits] = useState<OrgUnit[]>([]);
  const [organizerUnitId, setOrganizerUnitId] = useState(base?.organizerUnitId ?? "");
  const [hostUnitId, setHostUnitId] = useState(base?.hostUnitId ?? "");
  const [relatedUnitIds, setRelatedUnitIds] = useState<string[]>(base?.relatedUnitIds ?? []);
  const [newUnitName, setNewUnitName] = useState("");
  const [creatingUnit, setCreatingUnit] = useState(false);

  // پذیرایی — دادهٔ قابل استفادهٔ مجدد (از رویداد مبدأ ثبت دوباره هم می‌آید)
  const [mealEnabled, setMealEnabled] = useState(Boolean(base?.mealEnabled));
  const [mealType, setMealType] = useState<MealType>(base?.mealType ?? "lunch");
  const [mealNotes, setMealNotes] = useState(base?.mealNotes ?? "");

  // ماموریت اختصاصی همان اجرا است — از مبدأ «ثبت دوباره» کپی نمی‌شود
  const [missionId, setMissionId] = useState(meeting?.missionId ?? defaultMissionId ?? "");
  const [term, setTerm] = useState(base?.term ?? "");
  const [courseName, setCourseName] = useState(base?.courseName ?? "");
  const [className, setClassName] = useState(meeting?.className ?? "");
  const [sessionNumber, setSessionNumber] = useState(
    meeting?.sessionNumber != null ? String(meeting.sessionNumber) : "",
  );
  const [recurring, setRecurring] = useState(Boolean(meeting?.recurring));
  const [recurPattern, setRecurPattern] = useState<"weekly" | "monthly">(
    meeting?.recurring?.pattern ?? "weekly",
  );
  const [recurDays, setRecurDays] = useState<number[]>(meeting?.recurring?.daysOfWeek ?? []);
  const [recurDayOfMonth, setRecurDayOfMonth] = useState(meeting?.recurring?.dayOfMonth ?? 1);
  const [recurEnd, setRecurEnd] = useState(meeting?.recurring?.endDateKey ?? "");
  // یادداشت محرمانه اختصاصی همان اجرا است — در ثبت دوباره کپی نمی‌شود
  const [note, setNote] = useState(meeting?.note ?? "");

  const [pickDate, setPickDate] = useState(false);
  const [pickRecurEnd, setPickRecurEnd] = useState(false);
  const [busy, setBusy] = useState(false);

  // افزودنی‌های تجربهٔ کاربری (بازطراحی دیالوگ) — بخشی از payload نیستند
  const [step, setStep] = useState(0);
  const [showErrors, setShowErrors] = useState(false);
  const [userQuery, setUserQuery] = useState("");
  // کتابخانهٔ الگوها — ثبت سریع رویدادهای پرتکرار
  const [templates, setTemplates] = useState<MeetingTemplate[] | null>(null);
  const [templatesLoading, setTemplatesLoading] = useState(false);
  const [tplSaving, setTplSaving] = useState(false);
  const [tplName, setTplName] = useState("");

  // پیش‌نیازهای ثبت — برای نوار پیشرفت، چک‌لیست کنار فرم و بازخورد درون‌فرمی
  const requiredChecks = [
    { key: "title", label: "عنوان رویداد", ok: title.trim().length >= 2 },
    { key: "date", label: "تاریخ برگزاری", ok: Boolean(date) },
    { key: "time", label: "ساعت پایان بعد از شروع", ok: clockToMin(end) > clockToMin(start) },
    { key: "location", label: "مکان رویداد", ok: location.trim().length > 0 },
  ];
  const filledRequired = requiredChecks.filter((c) => c.ok).length;
  const requiredOk = filledRequired === requiredChecks.length;
  // اعتبار مهمان‌ها — برای وضعیت مرحلهٔ «افراد»
  const guestsOk = guests.every((g) => g.name.trim().length > 0);
  const recurringOk = !recurring || (recurPattern === "weekly" ? recurDays.length > 0 : true);

  // وضعیت واقعی هر مرحله — مبنای نشانگر مراحل
  const stepOk = [true, requiredOk, guestsOk, requiredOk && recurringOk] as const;
  const activeStep = STEPS[Math.min(step, STEPS.length - 1)];
  const activeStepTone = ACCENTS[activeStep.tone];
  const StepIcon = activeStep.icon;

  /** ورود به مرحلهٔ مقصد — عقب آزاد، جلو فقط با رعایت اعتبارسنجی مراحل بین راه */
  const goToStep = (target: number) => {
    if (target === step) return;
    if (target < step) {
      setStep(target);
      return;
    }
    for (let k = step; k < target; k++) {
      if (!stepOk[k]) {
        setShowErrors(true);
        toast.info(`برای رفتن به «${STEPS[target].label}» ابتدا «${STEPS[k].label}» را کامل کنید`);
        setStep(k);
        return;
      }
    }
    setStep(target);
  };

  const goNext = () => {
    if (!stepOk[step]) {
      setShowErrors(true);
      toast.info(
        step === 1
          ? "برای رفتن به مرحلهٔ بعد، عنوان، تاریخ، ساعت و مکان را کامل کنید"
          : `مرحلهٔ «${STEPS[step].label}» کامل نیست`,
      );
      return;
    }
    setShowErrors(false);
    setStep((s) => Math.min(STEPS.length - 1, s + 1));
  };

  // فهرست واحدهای سازمانی
  useEffect(() => {
    void (async () => {
      try {
        setUnits(await fetchOrgUnits());
      } catch {
        /* فهرست واحدها بحرانی نیست */
      }
    })();
  }, []);

  // وضعیت پاسخ قبلی شرکت‌کنندگان هنگام ویرایش حفظ می‌شود؛ اعضای تازه pending می‌مانند تا حضورشان را تایید کنند.
  const priorStatus = useMemo(
    () => new Map((meeting?.participants ?? []).map((p) => [p.personId, p.status])),
    [meeting],
  );

  const isTeaching = type.endsWith("_teaching");
  const activeCategory = CATEGORIES.find((c) => c.key === topCategory) ?? CATEGORIES[0];
  const ActiveCategoryIcon = activeCategory.icon;
  const activeTone = ACCENTS[CATEGORY_TONES[topCategory]];

  // تشخیص تداخل با جلسات موجود (شرکت‌کنندگان و مالکان تقویم)
  const conflicts = useMemo(() => {
    const s = clockToMin(start);
    const e = clockToMin(end);
    const watch = new Set([...participants, ...(meeting?.owners ?? [])]);
    return (meetings ?? []).filter(
      (m) =>
        m.id !== meeting?.id &&
        m.status !== "cancelled" &&
        m.dateKey === date &&
        m.start < e &&
        m.end > s &&
        (m.owners.some((o) => watch.has(o)) || m.participants.some((p) => watch.has(p.personId))),
    );
  }, [meetings, meeting?.id, date, start, end, meeting?.owners, participants]);

  const suggestion = useMemo(() => {
    if (conflicts.length === 0) return null;
    const s = clockToMin(start);
    const e = clockToMin(end);
    const dur = Math.max(30, e - s);
    const after = Math.max(...conflicts.map((c) => c.end));
    return { start: after, end: after + dur };
  }, [conflicts, start, end]);

  // پیوند ماموریت — فقط ماموریت‌های جاری/آینده پیشنهاد می‌شوند؛
  // ماموریت‌های پایان‌یافته یا با تاریخ گذشته هرگز در فهرست انتخاب نمی‌آیند
  const todayKey = dayKeyInTz(new Date());
  const futureMissions = useMemo(
    () => missions.filter((m) => !m.closed && m.endDateKey >= todayKey),
    [missions, todayKey],
  );
  // ماموریت پیوندخوردهٔ فعلی رویداد (ویرایش) — اگر جزو ماموریت‌های جاری نباشد،
  // فقط برای نمایش درستِ وضعیت فعلی به فهرست اضافه می‌شود تا پیوند موجود گم نشود
  const missionOptions = useMemo(() => {
    if (missionId && !futureMissions.some((m) => m.id === missionId)) {
      const bound = missions.find((m) => m.id === missionId);
      if (bound) return [bound, ...futureMissions];
    }
    return futureMissions;
  }, [futureMissions, missions, missionId]);

  const toggle = (list: string[], id: string) =>
    list.includes(id) ? list.filter((x) => x !== id) : [...list, id];

  const applyCategory = (cat: TopCategory) => {
    setTopCategory(cat);
    if (cat === "jalaseh" && scope === "internal") {
      if (!JALASEH_SUBTYPES.includes(type)) setType("internal_deputy");
    } else {
      setType(TYPE_FOR[cat][scope]);
    }
  };

  const applyScope = (s: MeetingScope) => {
    setScope(s);
    if (topCategory === "jalaseh" && s === "internal") {
      if (!JALASEH_SUBTYPES.includes(type)) setType("internal_deputy");
    } else {
      setType(TYPE_FOR[topCategory][s]);
    }
  };

  /** اعمال الگو روی فرم — دادهٔ قابل استفادهٔ مجدد پیش‌پر می‌شود؛ تاریخ/ساعت جدید با کاربر است */
  // الگوی انتخاب‌شده از مدیریت الگوها — یک‌بار هنگام باز شدن فرم اعمال می‌شود
  const [appliedInitialTemplate, setAppliedInitialTemplate] = useState(false);
  useEffect(() => {
    if (initialTemplate && !appliedInitialTemplate && !isEdit) {
      applyTemplateToForm(initialTemplate);
      setAppliedInitialTemplate(true);
    }
  }, [initialTemplate, appliedInitialTemplate, isEdit]);

  const applyTemplateToForm = (t: MeetingTemplate) => {
    setTitle(t.title);
    setAgenda(t.agenda ?? "");
    setTopCategory(categoryOf(t.type));
    setScope(t.type.startsWith("external") ? "external" : "internal");
    setType(t.type);
    setStart(minToClock(t.start));
    setEnd(minToClock(t.end));
    setLocation(t.location || locations[0]?.name || "");
    setLocationAddress(t.locationAddress ?? "");
    setLocationNotes(t.locationNotes ?? "");
    setParticipants((t.participants ?? []).map((p) => p.userId).filter(Boolean));
    setRoles(Object.fromEntries((t.participants ?? []).filter((p) => p.role).map((p) => [p.userId, p.role!])));
    setGuests(
      (t.guests ?? []).map((g) => ({
        name: g.name,
        position: g.position ?? "",
        org: g.org ?? "",
        mobile: g.mobile ?? "",
        role: g.role ?? "member",
        contactId: g.contactId ?? null,
      })),
    );
    setOrganizerUnitId(t.organizerUnitId ?? "");
    setHostUnitId(t.hostUnitId ?? "");
    setRelatedUnitIds(t.relatedUnitIds ?? []);
    setMealEnabled(Boolean(t.mealEnabled));
    setMealType(t.mealType ?? "lunch");
    setMealNotes(t.mealNotes ?? "");
    setTerm(t.term ?? "");
    setCourseName(t.courseName ?? "");
    setMissionId("");
    setSourceTemplateId(t.id);
    setShowErrors(false);
    toast.success(`الگوی «${t.name}» اعمال شد`, { description: "تاریخ اجرای جدید را در مرحلهٔ زمان تعیین کنید" });
  };

  /** ذخیرهٔ وضعیت فعلی فرم به‌عنوان الگو */
  const saveTemplateFromForm = async () => {
    const name = tplName.trim() || title.trim();
    if (name.length < 2) {
      toast.error("نام الگو را وارد کنید");
      return;
    }
    if (clockToMin(end) <= clockToMin(start)) {
      toast.error("ساعت پایان باید بعد از شروع باشد");
      return;
    }
    setTplSaving(true);
    try {
      await createMeetingTemplate({
        name,
        title: title.trim(),
        type,
        start: clockToMin(start),
        end: clockToMin(end),
        location: location.trim(),
        locationAddress: locationAddress.trim() || null,
        locationNotes: locationNotes.trim() || null,
        agenda: agenda.trim() || null,
        mealEnabled,
        mealType: mealEnabled ? mealType : null,
        mealNotes: mealEnabled && mealNotes.trim() ? mealNotes.trim() : null,
        term: isTeaching && term.trim() ? term.trim() : null,
        courseName: isTeaching && courseName.trim() ? courseName.trim() : null,
        participants: participants.map((id) => ({ userId: id, ...(roles[id] ? { role: roles[id] } : {}) })),
        guests: guests
          .filter((g) => g.name.trim())
          .map((g) => ({
            name: g.name.trim(),
            position: g.position.trim() || null,
            org: g.org.trim() || null,
            mobile: g.mobile.trim() || null,
            role: g.role,
            contactId: g.contactId ?? null,
          })),
        organizerUnitId: organizerUnitId || null,
        hostUnitId: hostUnitId || null,
        relatedUnitIds: relatedUnitIds.filter((id) => id && id !== organizerUnitId && id !== hostUnitId),
      });
      toast.success(`الگوی «${name}» ذخیره شد`, { description: "دفعهٔ بعد از مرحلهٔ «نوع رویداد» سریع اعمال کنید" });
      setTplName("");
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setTplSaving(false);
    }
  };

  const addUnit = async () => {
    const name = newUnitName.trim();
    if (name.length < 2) {
      toast.error("نام واحد را وارد کنید");
      return;
    }
    setCreatingUnit(true);
    try {
      const unit = await createOrgUnit(name);
      setUnits((prev) => (prev.some((u) => u.id === unit.id) ? prev : [...prev, unit]));
      setNewUnitName("");
      toast.success(`واحد «${unit.name}» ثبت شد`);
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setCreatingUnit(false);
    }
  };

  // اعتبارسنجی مهمان‌ها — نام الزامی؛ شماره فقط برای پیامک
  const guestsInvalid = guests.some((g) => g.name.trim().length === 0);
  const guestsDuplicate = (() => {
    const seen = new Set<string>();
    for (const g of guests) {
      const key = `${g.name.trim()}::${g.mobile.replace(/[^\d]/g, "")}`;
      if (seen.has(key)) return true;
      if (g.name.trim()) seen.add(key);
    }
    return false;
  })();

  const submit = async () => {
    // بازخورد درون‌فرمی + هدایت به مرحله و فیلد مربوط به خطا
    setShowErrors(true);
    if (title.trim().length < 2) {
      toast.error("عنوان جلسه را وارد کنید");
      setStep(1);
      return;
    }
    if (clockToMin(end) <= clockToMin(start)) {
      toast.error("ساعت پایان باید بعد از شروع باشد");
      setStep(1);
      return;
    }
    if (!location.trim()) {
      toast.error("مکان جلسه را وارد کنید");
      setStep(1);
      return;
    }
    if (guestsInvalid) {
      toast.error("نام همهٔ مهمانان الزامی است — ردیف‌های خالی را حذف کنید");
      setStep(2);
      return;
    }
    if (guestsDuplicate) {
      toast.error("مهمان تکراری — هر فرد فقط یک‌بار در جلسه اضافه می‌شود");
      setStep(2);
      return;
    }
    if (recurring && recurPattern === "weekly" && recurDays.length === 0) {
      toast.error("برای تکرار هفتگی حداقل یک روز هفته را انتخاب کنید");
      setStep(3);
      return;
    }

    const payload = {
      title: title.trim(),
      date,
      start: clockToMin(start),
      end: clockToMin(end),
      type,
      location: location.trim(),
      owners: meeting?.owners ?? [],
      participants: participants.map((id) => ({
        userId: id,
        // وضعیت پاسخ قبلی حفظ می‌شود؛ اعضای تازه pending می‌مانند
        status: priorStatus.get(id) ?? ("pending" as const),
        role: roles[id],
      })),
      required: participants,
      guests: guests
        .filter((g) => g.name.trim())
        .map((g) => ({
          name: g.name.trim(),
          position: g.position.trim() || null,
          org: g.org.trim() || null,
          mobile: g.mobile.trim() || null,
          role: g.role,
          contactId: g.contactId ?? null,
        })),
      agenda: agenda.trim() || null,
      locationAddress: locationAddress.trim() || null,
      locationNotes: locationNotes.trim() || null,
      organizerUnitId: organizerUnitId || null,
      hostUnitId: hostUnitId || null,
      relatedUnitIds: relatedUnitIds.filter((id) => id && id !== organizerUnitId && id !== hostUnitId),
      mealEnabled,
      mealType: mealEnabled ? mealType : null,
      mealNotes: mealEnabled && mealNotes.trim() ? mealNotes.trim() : null,
      missionId: missionId || null,
      note,
      ...(isTeaching
        ? {
            term: term.trim() || null,
            courseName: courseName.trim() || null,
            className: className.trim() || null,
            sessionNumber: sessionNumber ? Number(sessionNumber) : null,
          }
        : {}),
      ...(recurring
        ? {
            recurrence: {
              ...(recurPattern === "weekly"
                ? { pattern: "weekly" as const, daysOfWeek: recurDays }
                : { pattern: "monthly" as const, dayOfMonth: recurDayOfMonth }),
              endDate: recurEnd || undefined,
            },
          }
        : { recurrence: null }),
    };

    setBusy(true);
    try {
      if (isEdit && meeting) {
        const updated = await updateMeeting(meeting.id, payload);
        toast.success("رویداد ویرایش شد");
        onDone(updated);
      } else {
        const created = await createMeeting(payload);
        if (sourceTemplateId) void touchMeetingTemplate(sourceTemplateId);
        toast.success("رویداد ثبت شد", { description: "فهرست بدون رفرش به‌روز می‌شود" });
        onDone(created);
      }
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setBusy(false);
    }
  };

  // دکمهٔ بازگشت اندروید: همین دیالوگ بسته می‌شود
  useEffect(
    () =>
      pushBackHandler(() => {
        onClose();
        return true;
      }),
    [onClose],
  );

  // میان‌برها: Esc = بستن، Ctrl/Cmd + Enter = ثبت
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (pickDate || pickRecurEnd) return;
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
      } else if ((event.ctrlKey || event.metaKey) && event.key === "Enter") {
        event.preventDefault();
        if (!busy) void submit();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  return (
    <div
      className="fixed inset-0 z-50 flex items-stretch justify-center sm:items-center sm:p-4"
      role="dialog"
      aria-modal
      aria-labelledby="meeting-form-title"
    >
      <div className="fixed inset-0 bg-black/75" onClick={onClose} />

      <div className="relative flex h-[100dvh] w-full flex-col overflow-hidden border border-cborder bg-ccard-solid sm:h-auto sm:max-h-[92dvh] sm:max-w-5xl sm:rounded-2xl">
        <MeetingFormHeader
          isEdit={isEdit}
          type={type}
          scope={scope}
          date={date}
          activeCategory={activeCategory}
          ActiveCategoryIcon={ActiveCategoryIcon}
          activeTone={activeTone}
          onClose={onClose}
        />

        <MeetingFormSteps step={step} stepOk={stepOk} goToStep={goToStep} />

        {/* ——— بدنه: فرم + خلاصهٔ زنده ——— */}
        <div className="flex min-h-0 flex-1">
          <div className="slim-scroll min-w-0 flex-1 space-y-2.5 overflow-y-auto px-3 py-3 sm:px-4">
            {/* ۱ · نوع و دامنه */}
            <TypeScopeSection
              step={step}
              type={type}
              topCategory={topCategory}
              scope={scope}
              templates={templates}
              templatesLoading={templatesLoading}
              setTemplates={setTemplates}
              setTemplatesLoading={setTemplatesLoading}
              applyTemplateToForm={applyTemplateToForm}
              applyCategory={applyCategory}
              applyScope={applyScope}
              setType={setType}
            />

            {/* ۲ · زمان، مکان و شرح */}
            <WhenSection
              step={step}
              title={title}
              setTitle={setTitle}
              agenda={agenda}
              setAgenda={setAgenda}
              date={date}
              setDate={setDate}
              start={start}
              setStart={setStart}
              end={end}
              setEnd={setEnd}
              showErrors={showErrors}
              filledRequired={filledRequired}
              requiredChecks={requiredChecks}
              conflicts={conflicts}
              suggestion={suggestion}
              location={location}
              setLocation={setLocation}
              locations={locations}
              locationAddress={locationAddress}
              setLocationAddress={setLocationAddress}
              setPickDate={setPickDate}
            />

            {/* ۳ · واحدهای سازمانی */}
            <UnitsSection
              step={step}
              units={units}
              organizerUnitId={organizerUnitId}
              setOrganizerUnitId={setOrganizerUnitId}
              hostUnitId={hostUnitId}
              setHostUnitId={setHostUnitId}
              relatedUnitIds={relatedUnitIds}
              setRelatedUnitIds={setRelatedUnitIds}
              newUnitName={newUnitName}
              setNewUnitName={setNewUnitName}
              creatingUnit={creatingUnit}
              addUnit={addUnit}
              toggle={toggle}
            />

            {/* ۴ · شرکت‌کنندگان داخلی */}
            <PeopleSection
              step={step}
              activeUsers={activeUsers}
              participants={participants}
              setParticipants={setParticipants}
              userQuery={userQuery}
              setUserQuery={setUserQuery}
              toggle={toggle}
            />

            {/* ۵ · مهمانان بیرونی */}
            <GuestsSection step={step} guests={guests} setGuests={setGuests} />

            {/* ۶ · پذیرایی */}
            <MealSection
              step={step}
              mealEnabled={mealEnabled}
              setMealEnabled={setMealEnabled}
              mealType={mealType}
              setMealType={setMealType}
              mealNotes={mealNotes}
              setMealNotes={setMealNotes}
            />

            {/* ۷ · مشخصات آموزشی */}
            {isTeaching && (
              <TeachingSection
                step={step}
                term={term}
                setTerm={setTerm}
                courseName={courseName}
                setCourseName={setCourseName}
                className={className}
                setClassName={setClassName}
                sessionNumber={sessionNumber}
                setSessionNumber={setSessionNumber}
              />
            )}

            {/* ۸ · تنظیمات پیشرفته */}
            <AdvancedSection
              step={step}
              missionOptions={missionOptions}
              missionId={missionId}
              setMissionId={setMissionId}
              recurring={recurring}
              setRecurring={setRecurring}
              recurPattern={recurPattern}
              setRecurPattern={setRecurPattern}
              recurDays={recurDays}
              setRecurDays={setRecurDays}
              recurDayOfMonth={recurDayOfMonth}
              setRecurDayOfMonth={setRecurDayOfMonth}
              recurEnd={recurEnd}
              setRecurEnd={setRecurEnd}
              setPickRecurEnd={setPickRecurEnd}
              date={date}
              note={note}
              setNote={setNote}
              showErrors={showErrors}
              isEdit={isEdit}
              tplName={tplName}
              setTplName={setTplName}
              tplSaving={tplSaving}
              saveTemplateFromForm={saveTemplateFromForm}
            />

            {/* راهنمای مرحله — فقط برای مرحله‌هایی که راهنما دارند */}
            {STEP_HINTS[step] && (
              <div
                className="flex items-start gap-2 rounded-xl border px-3 py-2.5"
                style={{
                  borderColor: `color-mix(in srgb, ${activeStepTone.color} 30%, transparent)`,
                  background: `color-mix(in srgb, ${activeStepTone.color} 7%, transparent)`,
                }}
              >
                <span
                  className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full"
                  style={{ background: activeStepTone.soft, color: activeStepTone.color }}
                  aria-hidden
                >
                  <StepIcon size={11} />
                </span>
                <p className="text-[11.5px] font-semibold leading-5 text-csoft">{STEP_HINTS[step]}</p>
              </div>
            )}
          </div>

          <SummaryAside
            activeTone={activeTone}
            title={title}
            date={date}
            start={start}
            end={end}
            location={location}
            organizerUnitId={organizerUnitId}
            units={units}
            type={type}
            participants={participants}
            guests={guests}
            mealEnabled={mealEnabled}
            mealType={mealType}
            recurring={recurring}
            recurPattern={recurPattern}
            isTeaching={isTeaching}
            filledRequired={filledRequired}
            requiredChecks={requiredChecks}
            conflicts={conflicts}
          />
        </div>

        <MeetingFormFooter
          step={step}
          setStep={setStep}
          goNext={goNext}
          busy={busy}
          submit={submit}
          isEdit={isEdit}
          onClose={onClose}
        />
      </div>

      <JalaliDatePicker open={pickDate} onClose={() => setPickDate(false)} value={date} onChange={setDate} />
      <JalaliDatePicker
        open={pickRecurEnd}
        onClose={() => setPickRecurEnd(false)}
        value={recurEnd || date}
        onChange={setRecurEnd}
      />
    </div>
  );
}
