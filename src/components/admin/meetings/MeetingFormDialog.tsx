"use client";

// دیالوگ ثبت/ویرایش رویداد — هم‌راستا با «فرم ثبت رویداد» اپ موبایل:
// نوع و دامنه، شرح/دستور جلسه، زمان و مکان تفصیلی (نام آزاد + آدرس + توضیح)،
// واحدهای سازمانی (برگزارکننده/میزبان/مرتبط + ثبت واحد جدید)، شرکت‌کنندگان
// داخلی با نقش، مهمانان بیرونی (دفترچه/گوشی/دستی)، پذیرایی، تدریس، تکرار
// و یادداشت محرمانه.

import { useEffect, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import {
  AlertTriangle,
  Bookmark,
  Building2,
  CalendarClock,
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Circle,
  Clock3,
  Coffee,
  Globe,
  GraduationCap,
  ListChecks,
  MapPin,
  Network,
  Plus,
  Repeat,
  Search,
  Settings2,
  Tag,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import { toast } from "sonner";
import {
  createMeeting,
  createMeetingTemplate,
  createOrgUnit,
  fetchMeetingTemplates,
  fetchOrgUnits,
  touchMeetingTemplate,
  updateMeeting,
  type AdminLocation,
  type MeetingTemplate,
  type OrgUnit,
} from "@/lib/admin-api";
import { errorMessage } from "@/lib/api";
import {
  meetingBadgeLabel,
  type Meeting,
  type MeetingScope,
  type MeetingType,
  type MealType,
  type Mission,
  type ParticipantRole,
} from "@/lib/types";
import { MEAL_TYPE_LABEL } from "@/lib/sms-templates";
import type { ServerUser } from "@/lib/endpoints";
import { J_WEEKDAYS, dateToKey, fmtJDate, fmtJDateLong, jalaliDow, keyToDate } from "@/lib/jalali";
import { dayKeyInTz } from "@/lib/now";
import { norm } from "@/lib/persian";
import { clockToMin, fmtTime, minToClock, toFa } from "@/lib/format";
import { JalaliDatePicker } from "@/components/app/Pickers";
import {
  CATEGORIES,
  DURATIONS,
  JALASEH_SUBTYPES,
  SUBTYPE_SHORT,
  TYPE_FOR,
  categoryOf,
  durationChipLabel,
  type TopCategory,
} from "@/components/app/create-meeting/config";
import { pushBackHandler } from "@/lib/back-handler";
import {
  AdminButton,
  AdminInput,
  AdminSelect,
  AdminTextarea,
  Badge,
  Field,
  inputClass,
} from "../ui";
import { TimeField } from "../TimeField";
import { GuestsEditor, type GuestRow } from "./GuestsEditor";

type AccentTone = "primary" | "info" | "success" | "warn" | "neutral";

const ACCENTS: Record<AccentTone, { color: string; soft: string }> = {
  primary: { color: "var(--primary)", soft: "var(--primary-soft)" },
  info: { color: "var(--indigo)", soft: "color-mix(in srgb, var(--indigo) 12%, transparent)" },
  success: { color: "var(--success)", soft: "color-mix(in srgb, var(--success) 12%, transparent)" },
  warn: { color: "var(--warn)", soft: "color-mix(in srgb, var(--warn) 12%, transparent)" },
  neutral: { color: "var(--text-soft)", soft: "color-mix(in srgb, var(--text-soft) 10%, transparent)" },
};

const CATEGORY_TONES: Record<TopCategory, AccentTone> = {
  jalaseh: "primary",
  malalez: "info",
  bazdid: "warn",
  amoozesh: "success",
};

/** مراحل فرم — هر مرحله یک رنگ تأکید دارد تا فرم یکنواخت نباشد */
const STEPS: { key: string; label: string; tone: AccentTone; icon: React.ElementType }[] = [
  { key: "type", label: "نوع رویداد", tone: "primary", icon: Tag },
  { key: "when", label: "زمان و مکان", tone: "info", icon: CalendarClock },
  { key: "people", label: "افراد", tone: "success", icon: Users },
  { key: "extra", label: "تکمیل و تنظیمات", tone: "warn", icon: Settings2 },
];

/** راهنمای کوتاه هر مرحله — مرحله‌های بدون راهنما خالی می‌مانند */
const STEP_HINTS = [
  "دسته و دامنه را انتخاب کنید؛ زیرنوع‌های جلسهٔ درون‌سازمانی در همین مرحله مشخص می‌شوند.",
  "",
  "",
  "واحدها، پذیرایی، تدریس و تکرار را اینجا کامل کنید — سپس رویداد را ثبت کنید.",
];

const MEAL_TYPES: MealType[] = ["breakfast", "lunch", "dinner", "other"];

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

  const stepReady = step !== 1 || requiredOk;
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
        {/* ——— سربرگ ——— */}
        <header className="flex shrink-0 items-center gap-3 border-b border-cborder px-3.5 py-3 sm:px-4">
          <span
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
            style={{ background: activeTone.soft, color: activeTone.color }}
            aria-hidden
          >
            <ActiveCategoryIcon size={18} />
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <h2 id="meeting-form-title" className="truncate text-[16px] font-black text-ctext">
                {isEdit ? "ویرایش رویداد" : "رویداد جدید"}
              </h2>
              <span className="hidden shrink-0 rounded-full border border-cborder bg-ccard2 px-2 py-0.5 text-[11px] font-bold text-csoft sm:inline-flex">
                {meetingBadgeLabel(type)}
              </span>
            </div>
            <p className="mt-0.5 flex items-center gap-1.5 truncate text-[12px] font-semibold text-cmuted">
              <span style={{ color: activeTone.color }}>{activeCategory.label}</span>
              <span aria-hidden>·</span>
              {scope === "internal" ? "درون سازمانی" : "برون سازمانی"}
              <span aria-hidden>·</span>
              <span className="num">{fmtJDateLong(date)}</span>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-cborder bg-ccard2 text-cmuted transition-colors hover:text-ctext"
            aria-label="بستن فرم"
          >
            <X size={16} />
          </button>
        </header>

        {/* ——— نشانگر مراحل ——— */}
        <ol
          className="no-scrollbar flex shrink-0 items-stretch gap-1.5 overflow-x-auto border-b border-cborder px-3 py-2 sm:px-4"
          aria-label="مراحل ثبت رویداد"
        >
          {STEPS.map((s, i) => {
            const tone = ACCENTS[s.tone];
            const active = i === step;
            // «کامل‌شده» با وضعیت واقعی فرم — نه فقط ایندکس مرحله
            const done = i < step && stepOk[i];
            const Icon = s.icon;
            return (
              <li key={s.key} className="min-w-0 flex-1">
                <button
                  type="button"
                  onClick={() => goToStep(i)}
                  aria-current={active ? "step" : undefined}
                  title={done ? `${s.label} — کامل‌شده` : s.label}
                  className={
                    "flex w-full items-center gap-2 rounded-xl border px-2.5 py-2 text-right transition-colors " +
                    (active ? "bg-ccard2" : "border-transparent hover:bg-ccard2/60")
                  }
                  style={active ? { borderColor: tone.color, background: tone.soft } : undefined}
                >
                  <span
                    className="num flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11.5px] font-black"
                    style={{
                      background: done ? "color-mix(in srgb, var(--success) 14%, transparent)" : tone.soft,
                      color: done ? "var(--success)" : tone.color,
                    }}
                    aria-hidden
                  >
                    {done ? <Check size={12} /> : toFa(i + 1)}
                  </span>
                  <span
                    className={"min-w-0 flex-1 truncate text-[12.5px] font-extrabold " + (active ? "" : "text-csoft")}
                    style={active ? { color: tone.color } : undefined}
                  >
                    {s.label}
                  </span>
                  <Icon
                    size={13}
                    className="hidden shrink-0 sm:block"
                    style={{ color: active ? tone.color : "var(--muted)" }}
                    aria-hidden
                  />
                </button>
              </li>
            );
          })}
        </ol>

        {/* ——— بدنه: فرم + خلاصهٔ زنده ——— */}
        <div className="flex min-h-0 flex-1">
          <div className="slim-scroll min-w-0 flex-1 space-y-2.5 overflow-y-auto px-3 py-3 sm:px-4">
            {/* ۱ · نوع و دامنه */}
            <Section
              id="type"
              open={step === 0}
              tone="primary"
              icon={<Tag size={15} />}
              title="نوع و دامنه"
              hint="دسته‌بندی رویداد و سطح برگزاری"
              status={meetingBadgeLabel(type)}
            >
              {/* ثبت سریع — الگوهای رویدادهای پرتکرار با تاریخ نامنظم */}
              <details
                className="rounded-xl border border-cborder bg-ccard2"
                onToggle={(e) => {
                  const open = (e.target as HTMLDetailsElement).open;
                  if (open && templates === null && !templatesLoading) {
                    setTemplatesLoading(true);
                    void fetchMeetingTemplates()
                      .then(setTemplates)
                      .catch(() => setTemplates([]))
                      .finally(() => setTemplatesLoading(false));
                  }
                }}
              >
                <summary className="flex cursor-pointer select-none items-center gap-2 px-3 py-2.5 text-[13px] font-extrabold text-csoft">
                  <Bookmark size={15} className="text-cprimary" aria-hidden />
                  استفاده از الگو — ثبت سریع رویدادهای پرتکرار
                  <span className="ms-auto rounded-full bg-ccard px-2 py-0.5 text-[10.5px] font-bold text-cmuted">
                    اختیاری
                  </span>
                </summary>
                <div className="space-y-1.5 px-2.5 pb-2.5">
                  {templatesLoading && (
                    <p className="py-3 text-center text-[12px] font-bold text-cmuted">در حال بارگذاری الگوها…</p>
                  )}
                  {!templatesLoading && (templates?.length ?? 0) === 0 && (
                    <p className="py-3 text-center text-[12px] leading-5 text-cmuted">
                      هنوز الگویی ذخیره نشده است. پس از ثبت یک رویداد، از مرحلهٔ آخر فرم
                      «ذخیره به‌عنوان الگو» را بزنید تا دفعهٔ بعد سریع ثبت شود.
                    </p>
                  )}
                  {templates?.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => applyTemplateToForm(t)}
                      className="flex w-full items-center gap-2 rounded-lg border border-cborder bg-ccard px-2.5 py-2 text-right transition-colors hover:border-cprimary/50"
                    >
                      <Bookmark size={14} className="shrink-0 text-cprimary" aria-hidden />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[13px] font-extrabold text-ctext">{t.name}</span>
                        <span className="num block truncate text-[11px] font-bold text-cmuted">
                          {fmtTime(t.start)}–{fmtTime(t.end)} · {meetingBadgeLabel(t.type)} ·{" "}
                          {toFa(t.participants?.length ?? 0)} نفر
                        </span>
                      </span>
                      <ChevronLeft size={14} className="shrink-0 text-cmuted" aria-hidden />
                    </button>
                  ))}
                  <p className="px-1 pt-1 text-[10.5px] leading-4 text-cmuted">
                    با اعمال الگو، همه‌چیز قابل ویرایش است؛ تاریخ اجرای جدید را خودتان تعیین می‌کنید.
                  </p>
                </div>
              </details>

              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {CATEGORIES.map((c) => {
                  const selected = c.key === topCategory;
                  const tone = ACCENTS[CATEGORY_TONES[c.key]];
                  const Icon = c.icon;
                  return (
                    <button
                      key={c.key}
                      type="button"
                      onClick={() => applyCategory(c.key)}
                      aria-pressed={selected}
                      style={selected ? { borderColor: tone.color, background: tone.soft, color: tone.color } : undefined}
                      className={`relative flex min-h-[62px] items-center justify-center gap-2 rounded-xl border px-2 text-[13px] font-bold transition-colors ${
                        selected ? "" : "border-cborder bg-ccard text-csoft hover:border-cprimary/40 hover:text-ctext"
                      }`}
                    >
                      <Icon size={16} aria-hidden />
                      {c.label}
                      {selected && (
                        <CheckCircle2
                          size={13}
                          className="absolute top-1.5 end-1.5"
                          style={{ color: tone.color }}
                          aria-hidden
                        />
                      )}
                    </button>
                  );
                })}
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => applyScope("internal")}
                  aria-pressed={scope === "internal"}
                  style={
                    scope === "internal"
                      ? { borderColor: ACCENTS.primary.color, background: ACCENTS.primary.soft, color: ACCENTS.primary.color }
                      : undefined
                  }
                  className={`flex min-h-[46px] items-center justify-center gap-2 rounded-xl border px-3 text-[13px] font-bold transition-colors ${
                    scope === "internal" ? "" : "border-cborder bg-ccard text-csoft hover:border-cprimary/40"
                  }`}
                >
                  <Building2 size={15} aria-hidden />
                  درون سازمانی
                </button>
                <button
                  type="button"
                  onClick={() => applyScope("external")}
                  aria-pressed={scope === "external"}
                  style={
                    scope === "external"
                      ? { borderColor: ACCENTS.info.color, background: ACCENTS.info.soft, color: ACCENTS.info.color }
                      : undefined
                  }
                  className={`flex min-h-[46px] items-center justify-center gap-2 rounded-xl border px-3 text-[13px] font-bold transition-colors ${
                    scope === "external" ? "" : "border-cborder bg-ccard text-csoft hover:border-cprimary/40"
                  }`}
                >
                  <Globe size={15} aria-hidden />
                  برون سازمانی
                </button>
              </div>

              {topCategory === "jalaseh" && scope === "internal" && (
                <div>
                  <p className="mb-1.5 text-[12px] font-bold text-cmuted">سطح برگزاری</p>
                  <div className="flex flex-wrap gap-2">
                    {JALASEH_SUBTYPES.map((t) => {
                      const selected = type === t;
                      return (
                        <button
                          key={t}
                          type="button"
                          onClick={() => setType(t)}
                          aria-pressed={selected}
                          className={`min-h-[38px] rounded-xl border px-3.5 text-[12.5px] font-bold transition-colors ${
                            selected
                              ? "border-cprimary bg-cprimary-soft text-cprimary"
                              : "border-cborder bg-ccard text-csoft hover:border-cprimary/40"
                          }`}
                        >
                          {SUBTYPE_SHORT[t]}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </Section>

            {/* ۲ · زمان، مکان و شرح */}
            <Section
              id="when"
              open={step === 1}
              tone="info"
              icon={<CalendarClock size={15} />}
              title="زمان و مکان"
              hint="عنوان، تاریخ، ساعت، محل و دستور جلسه"
              status={
                filledRequired === requiredChecks.length ? "کامل" : `${toFa(filledRequired)}/${toFa(requiredChecks.length)}`
              }
            >
              <Field label="عنوان جلسه *">
                <AdminInput
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="مثال: جلسهٔ هم‌اندیشی برنامهٔ عملیاتی"
                  aria-invalid={showErrors && title.trim().length < 2}
                  className={showErrors && title.trim().length < 2 ? "border-cdanger/60" : ""}
                />
                {showErrors && title.trim().length < 2 && <ErrorNote>عنوان باید حداقل ۲ حرف باشد.</ErrorNote>}
              </Field>

              <Field label="شرح جلسه / دستور جلسه (اختیاری)">
                <AdminTextarea
                  value={agenda}
                  onChange={(e) => setAgenda(e.target.value)}
                  placeholder="مثال: بررسی پیشنهادهای همکاری و تعیین مسئول پیگیری"
                />
              </Field>

              <div>
                <div className="mb-1.5 flex items-center justify-between gap-2">
                  <span className="text-[13px] font-bold text-csoft">تاریخ برگزاری</span>
                  <div className="flex items-center gap-1.5">
                    {QUICK_DATE_OFFSETS.map((q) => {
                      // میان‌برهای تاریخ بر مبنای «امروزِ تهران» — هماهنگ با کل برنامه
                      const key = shiftDayKeys(dayKeyInTz(new Date()), q.days);
                      const selected = key === date;
                      return (
                        <button
                          key={q.days}
                          type="button"
                          onClick={() => setDate(key)}
                          aria-pressed={selected}
                          className={`rounded-full border px-2.5 py-1 text-[11.5px] font-bold transition-colors ${
                            selected
                              ? "border-cprimary bg-cprimary-soft text-cprimary"
                              : "border-cborder bg-ccard text-cmuted hover:text-ctext"
                          }`}
                        >
                          {q.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
                <button
                  type="button"
                  className={inputClass + " flex items-center justify-between gap-2"}
                  onClick={() => setPickDate(true)}
                >
                  <span className="num">{fmtJDateLong(date)}</span>
                  <CalendarDays size={15} className="text-cmuted" aria-hidden />
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <Field label="ساعت شروع">
                  <TimeField value={start} onChange={setStart} ariaLabel="ساعت شروع" showPresets={false} />
                </Field>
                <Field label="ساعت پایان">
                  <TimeField value={end} onChange={setEnd} ariaLabel="ساعت پایان" showPresets={false} />
                </Field>
              </div>
              {showErrors && clockToMin(end) <= clockToMin(start) && (
                <ErrorNote>ساعت پایان باید بعد از ساعت شروع باشد.</ErrorNote>
              )}

              <div>
                <p className="mb-1.5 text-[12px] font-bold text-cmuted">میان‌بر مدت رویداد</p>
                <div className="no-scrollbar flex gap-2 overflow-x-auto pb-0.5">
                  {DURATIONS.map((d) => {
                    const selected = clockToMin(end) - clockToMin(start) === d;
                    return (
                      <button
                        key={d}
                        type="button"
                        onClick={() => setEnd(minToClock(Math.min(24 * 60, clockToMin(start) + d)))}
                        aria-pressed={selected}
                        className={
                          "min-h-[34px] shrink-0 rounded-full border px-3.5 text-[12.5px] font-bold transition-colors " +
                          (selected
                            ? "border-cprimary bg-cprimary text-white"
                            : "border-cborder bg-ccard text-csoft hover:border-cprimary/40 hover:text-ctext")
                        }
                      >
                        {durationChipLabel(d)}
                      </button>
                    );
                  })}
                </div>
                <p className="mt-1.5 flex items-center gap-1.5 text-[11.5px] font-semibold text-cmuted">
                  <Clock3 size={12} aria-hidden />
                  مدت این رویداد
                  <span className="num font-extrabold text-ctext">
                    {toFa(Math.max(0, clockToMin(end) - clockToMin(start)))} دقیقه
                  </span>
                </p>
              </div>

              {conflicts.length > 0 && (
                <div className="rounded-xl border border-cwarn/40 bg-cwarn/8 px-3 py-2.5">
                  <p className="flex items-center gap-1.5 text-[13px] font-extrabold text-cwarn">
                    <AlertTriangle size={14} aria-hidden />
                    تداخل زمانی با {toFa(conflicts.length)} رویداد دیگر
                  </p>
                  <ul className="mt-1.5 space-y-1">
                    {conflicts.slice(0, 4).map((c) => (
                      <li key={c.id} className="num text-[12px] font-semibold text-csoft">
                        {fmtJDate(c.dateKey, { withYear: false })} · {fmtTime(c.start)}–{fmtTime(c.end)} · {c.title}
                      </li>
                    ))}
                  </ul>
                  {suggestion && (
                    <button
                      type="button"
                      onClick={() => {
                        setStart(minToClock(suggestion.start));
                        setEnd(minToClock(suggestion.end));
                      }}
                      className="mt-2 inline-flex min-h-[34px] items-center gap-1.5 rounded-lg bg-cwarn px-3 text-[12.5px] font-bold text-white transition-opacity hover:opacity-90"
                    >
                      <Clock3 size={13} aria-hidden />
                      استفاده از بازهٔ بدون تداخل: <span className="num">{fmtTime(suggestion.start)}–{fmtTime(suggestion.end)}</span>
                    </button>
                  )}
                </div>
              )}

              <Field label="مکان رویداد *">
                <LocationCombobox
                  value={location}
                  onChange={setLocation}
                  options={locations}
                  invalid={showErrors && !location.trim()}
                />
                {showErrors && !location.trim() ? (
                  <ErrorNote>نام مکان الزامی است — از پیشنهادها انتخاب کنید یا نام جدید بنویسید.</ErrorNote>
                ) : (
                  locations.length > 0 && (
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      <span className="text-[11px] font-bold text-cmuted">مکان‌های پرکاربرد:</span>
                      {locations.slice(0, 4).map((l) => (
                        <button
                          key={l.id}
                          type="button"
                          onClick={() => setLocation(l.name)}
                          className={
                            "rounded-full border px-2.5 py-0.5 text-[11.5px] font-bold transition-colors " +
                            (location === l.name
                              ? "border-cprimary bg-cprimary-soft text-cprimary"
                              : "border-cborder bg-ccard text-cmuted hover:text-ctext")
                          }
                        >
                          {l.name}
                        </button>
                      ))}
                    </div>
                  )
                )}
              </Field>

              <Field label="آدرس مکان (اختیاری)">
                <AdminInput
                  value={locationAddress}
                  onChange={(e) => setLocationAddress(e.target.value)}
                  placeholder="مثال: ساختمان مرکزی، طبقهٔ دوم"
                />
              </Field>
            </Section>

            {/* ۳ · واحدهای سازمانی */}
            <Section
              id="units"
              open={step === 3}
              tone="neutral"
              icon={<Network size={15} />}
              title="واحدهای سازمانی"
              hint="برگزارکننده، میزبان و واحدهای مرتبط"
              status={relatedUnitIds.length ? `${toFa(relatedUnitIds.length)} واحد مرتبط` : undefined}
            >
              <div className="grid gap-2.5 sm:grid-cols-2">
                <Field label="واحد برگزارکننده (اختیاری)">
                  <AdminSelect value={organizerUnitId} onChange={(e) => setOrganizerUnitId(e.target.value)}>
                    <option value="">—</option>
                    {units.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.name}
                      </option>
                    ))}
                  </AdminSelect>
                </Field>
                <Field label="واحد میزبان (اختیاری)">
                  <AdminSelect value={hostUnitId} onChange={(e) => setHostUnitId(e.target.value)}>
                    <option value="">—</option>
                    {units.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.name}
                      </option>
                    ))}
                  </AdminSelect>
                </Field>
              </div>

              <Field label="سایر واحدهای مرتبط (جلسهٔ مشترک)">
                <div className="flex flex-wrap gap-2">
                  {units
                    .filter((u) => u.id !== organizerUnitId && u.id !== hostUnitId)
                    .map((u) => {
                      const on = relatedUnitIds.includes(u.id);
                      return (
                        <button
                          key={u.id}
                          type="button"
                          onClick={() => setRelatedUnitIds((prev) => toggle(prev, u.id))}
                          aria-pressed={on}
                          className={`inline-flex min-h-[34px] items-center gap-1 rounded-full border px-3 text-[12.5px] font-bold transition-colors ${
                            on
                              ? "border-cprimary bg-cprimary-soft text-cprimary"
                              : "border-cborder bg-ccard text-csoft hover:border-cprimary/40"
                          }`}
                        >
                          {on && <Check size={11} aria-hidden />}
                          {u.name}
                        </button>
                      );
                    })}
                </div>
              </Field>

              <div className="flex gap-2">
                <AdminInput
                  value={newUnitName}
                  onChange={(e) => setNewUnitName(e.target.value)}
                  placeholder="نام واحد جدید — مثال: معاونت برنامه‌ریزی و توسعه"
                  aria-label="نام واحد جدید"
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      void addUnit();
                    }
                  }}
                />
                <AdminButton tone="primary" busy={creatingUnit} onClick={() => void addUnit()} className="shrink-0">
                  <Plus size={13} />
                  ثبت
                </AdminButton>
              </div>
            </Section>

            {/* ۴ · شرکت‌کنندگان داخلی */}
            <Section
              id="people"
              open={step === 2}
              tone="success"
              icon={<Users size={15} />}
              title="شرکت‌کنندگان داخلی"
              status={participants.length ? `${toFa(participants.length)} نفر` : undefined}
            >
              <div className="flex items-center gap-2">
                <div className="relative min-w-0 flex-1">
                  <Search
                    size={14}
                    className="pointer-events-none absolute top-1/2 start-3 -translate-y-1/2 text-cmuted"
                    aria-hidden
                  />
                  <AdminInput
                    value={userQuery}
                    onChange={(e) => setUserQuery(e.target.value)}
                    placeholder="جست‌وجوی نام…"
                    className="ps-9"
                    aria-label="جست‌وجوی شرکت‌کننده"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const allOn = activeUsers.length > 0 && participants.length === activeUsers.length;
                    setParticipants(allOn ? [] : activeUsers.map((u) => u.id));
                  }}
                  aria-pressed={activeUsers.length > 0 && participants.length === activeUsers.length}
                  className={
                    "flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-xl border px-3 text-[12.5px] font-bold transition-colors " +
                    (activeUsers.length > 0 && participants.length === activeUsers.length
                      ? "border-cprimary bg-cprimary text-white"
                      : "border-cborder bg-ccard text-csoft hover:border-cprimary/50 hover:text-cprimary")
                  }
                >
                  <Check size={13} aria-hidden />
                  {activeUsers.length > 0 && participants.length === activeUsers.length ? "لغو همه" : "همه"}
                </button>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {activeUsers
                  .filter((u) => !userQuery.trim() || norm(u.name).includes(norm(userQuery.trim())))
                  .map((u) => {
                    const on = participants.includes(u.id);
                    return (
                      <button
                        key={u.id}
                        type="button"
                        onClick={() => setParticipants((prev) => toggle(prev, u.id))}
                        aria-pressed={on}
                        className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-full border px-3 text-[12.5px] font-bold transition-colors ${
                          on
                            ? "border-csuccess bg-csuccess/10 text-csuccess"
                            : "border-cborder bg-ccard text-csoft hover:border-csuccess/40"
                        }`}
                      >
                        {on ? <Check size={11} aria-hidden /> : null}
                        {u.name}
                      </button>
                    );
                  })}
                {activeUsers.filter((u) => !userQuery.trim() || norm(u.name).includes(norm(userQuery.trim()))).length === 0 && (
                  <p className="text-[12px] font-semibold text-cmuted">نفری با این نام پیدا نشد.</p>
                )}
              </div>
            </Section>

            {/* ۵ · مهمانان بیرونی */}
            <Section
              id="guests"
              open={step === 2}
              tone="warn"
              icon={<UserPlus size={15} />}
              title="مهمانان بیرونی"
              hint="بدون حساب کاربری — نام الزامی؛ شماره فقط برای پیامک"
              status={guests.length ? `${toFa(guests.length)} مهمان` : undefined}
            >
              <GuestsEditor guests={guests} onChange={setGuests} />
            </Section>

            {/* ۶ · پذیرایی */}
            <Section
              id="meal"
              open={step === 3}
              tone="primary"
              icon={<Coffee size={15} />}
              title="پذیرایی و وعدهٔ غذایی"
              hint="اختیاری — فقط رویدادهای همراه وعده"
              status={mealEnabled ? MEAL_TYPE_LABEL[mealType] : undefined}
            >
              <ToggleRow
                checked={mealEnabled}
                onChange={setMealEnabled}
                icon={<Coffee size={15} />}
                label="این رویداد همراه با وعدهٔ غذایی است"
                description="با فعال‌کردن، نوع وعده و توضیحات پذیرایی نمایش داده می‌شود"
              />

              {mealEnabled && (
                <>
                  <div className="flex flex-wrap gap-2">
                    {MEAL_TYPES.map((mt) => (
                      <button
                        key={mt}
                        type="button"
                        onClick={() => setMealType(mt)}
                        aria-pressed={mealType === mt}
                        className={`min-h-[36px] rounded-xl border px-3.5 text-[12.5px] font-bold transition-colors ${
                          mealType === mt
                            ? "border-cprimary bg-cprimary-soft text-cprimary"
                            : "border-cborder bg-ccard text-csoft hover:border-cprimary/40"
                        }`}
                      >
                        {MEAL_TYPE_LABEL[mt]}
                      </button>
                    ))}
                  </div>
                  <AdminInput
                    value={mealNotes}
                    onChange={(e) => setMealNotes(e.target.value)}
                    placeholder="توضیحات پذیرایی — مثال: رستوران طبقهٔ همکف"
                    aria-label="توضیحات پذیرایی"
                  />
                </>
              )}
            </Section>

            {/* ۷ · مشخصات آموزشی */}
            {isTeaching && (
              <Section
                id="teaching"
                open={step === 3}
                tone="warn"
                icon={<GraduationCap size={15} />}
                title="مشخصات آموزشی"
                hint="فقط برای رویدادهای تدریس"
                status={courseName.trim() ? courseName.trim() : undefined}
              >
                <div className="grid grid-cols-2 gap-2.5">
                  <Field label="ترم">
                    <AdminInput value={term} onChange={(e) => setTerm(e.target.value)} placeholder="مثال: ۱۴۰۴-۲" />
                  </Field>
                  <Field label="نام درس">
                    <AdminInput value={courseName} onChange={(e) => setCourseName(e.target.value)} />
                  </Field>
                  <Field label="کلاس/رشته">
                    <AdminInput
                      value={className}
                      onChange={(e) => setClassName(e.target.value)}
                      placeholder="مثال: دهم ریاضی"
                    />
                  </Field>
                  <Field label="شماره جلسه">
                    <AdminInput
                      dir="ltr"
                      className="num text-left"
                      value={sessionNumber}
                      onChange={(e) => setSessionNumber(e.target.value)}
                      placeholder="1"
                    />
                  </Field>
                </div>
              </Section>
            )}

            {/* ۸ · تنظیمات پیشرفته */}
            <Section
              id="advanced"
              open={step === 3}
              tone="neutral"
              icon={<Settings2 size={15} />}
              title="تنظیمات پیشرفته"
              hint="ماموریت، تکرار و یادداشت محرمانه"
              status={recurring ? (recurPattern === "weekly" ? "تکرار هفتگی" : "تکرار ماهانه") : undefined}
            >
              {/* پیوند ماموریت — فقط وقتی ماموریت جاری/آینده وجود دارد نمایش داده می‌شود */}
              {missionOptions.length > 0 && (
                <Field label="پیوند ماموریت (اختیاری)">
                  <AdminSelect value={missionId} onChange={(e) => setMissionId(e.target.value)}>
                    <option value="">—</option>
                    {missionOptions.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.title}
                      </option>
                    ))}
                  </AdminSelect>
                </Field>
              )}

              <ToggleRow
                checked={recurring}
                onChange={(v) => {
                  setRecurring(v);
                  if (v && recurDays.length === 0) setRecurDays([jalaliDow(keyToDate(date))]);
                }}
                icon={<Repeat size={15} />}
                label="تکرار رویداد"
                description="برای جلسات دوره‌ای — هفتگی یا ماهانه"
              />

              {recurring && (
                <div className="space-y-2.5 rounded-xl border border-cborder bg-ccard2 p-2.5">
                  <div className="flex rounded-lg border border-cborder bg-ccard p-1">
                    {(
                      [
                        { key: "weekly", label: "هفتگی" },
                        { key: "monthly", label: "ماهانه" },
                      ] as { key: "weekly" | "monthly"; label: string }[]
                    ).map((p) => (
                      <button
                        key={p.key}
                        type="button"
                        onClick={() => setRecurPattern(p.key)}
                        aria-pressed={recurPattern === p.key}
                        className={`min-h-[32px] flex-1 rounded-md text-[12.5px] font-bold transition-colors ${
                          recurPattern === p.key ? "bg-cprimary text-white" : "text-cmuted hover:text-ctext"
                        }`}
                      >
                        {p.label}
                      </button>
                    ))}
                  </div>

                  {recurPattern === "weekly" ? (
                    <div className="flex flex-wrap gap-1.5">
                      {J_WEEKDAYS.map((d, i) => {
                        const on = recurDays.includes(i);
                        return (
                          <button
                            key={d}
                            type="button"
                            onClick={() =>
                              setRecurDays((prev) => (prev.includes(i) ? prev.filter((x) => x !== i) : [...prev, i]))
                            }
                            aria-pressed={on}
                            className={`min-h-[34px] rounded-lg border px-3 text-[12.5px] font-bold transition-colors ${
                              on ? "border-cprimary bg-cprimary text-white" : "border-cborder bg-ccard text-cmuted"
                            }`}
                          >
                            {d}
                          </button>
                        );
                      })}
                      {showErrors && recurDays.length === 0 && <ErrorNote>حداقل یک روز هفته را انتخاب کنید.</ErrorNote>}
                    </div>
                  ) : (
                    <Field label="روز ماه">
                      <AdminInput
                        dir="ltr"
                        className="num text-left"
                        type="number"
                        min={1}
                        max={31}
                        value={recurDayOfMonth}
                        onChange={(e) => setRecurDayOfMonth(Math.min(31, Math.max(1, Number(e.target.value) || 1)))}
                      />
                    </Field>
                  )}

                  <Field label="تاریخ پایان تکرار (اختیاری)">
                    <button
                      type="button"
                      className={inputClass + " flex items-center justify-between gap-2"}
                      onClick={() => setPickRecurEnd(true)}
                    >
                      <span className="num">{recurEnd ? fmtJDateLong(recurEnd) : "بدون پایان"}</span>
                      <CalendarDays size={15} className="text-cmuted" aria-hidden />
                    </button>
                  </Field>
                </div>
              )}

              <Field label="یادداشت محرمانه">
                <AdminTextarea value={note} onChange={(e) => setNote(e.target.value)} />
              </Field>

              {/* ذخیره به‌عنوان الگو — برای ثبت سریع رویدادهای پرتکرار با تاریخ نامنظم */}
              {!isEdit && (
                <div className="rounded-xl border border-cborder bg-ccard2 p-2.5">
                  <p className="mb-1.5 flex items-center gap-1.5 text-[12.5px] font-extrabold text-csoft">
                    <Bookmark size={14} className="text-cprimary" aria-hidden />
                    ذخیره به‌عنوان الگو
                  </p>
                  <p className="mb-2 text-[11px] leading-4 text-cmuted">
                    عنوان، اعضا، مکان و تنظیمات فعلی برای ثبت سریع دوباره ذخیره می‌شود — وضعیت
                    برگزاری، پاسخ حاضرین و یادداشت محرمانه در الگو ذخیره نمی‌شود.
                  </p>
                  <div className="flex items-center gap-1.5">
                    <input
                      value={tplName}
                      onChange={(e) => setTplName(e.target.value)}
                      placeholder="نام الگو — مثال: شورای مدیران"
                      className="min-w-0 flex-1 rounded-lg border border-cborder bg-ccard px-2.5 py-2 text-[12.5px] font-bold outline-none placeholder:text-cmuted focus:border-cprimary/60"
                    />
                    <button
                      type="button"
                      onClick={() => void saveTemplateFromForm()}
                      disabled={tplSaving}
                      className="flex h-[38px] shrink-0 items-center gap-1 rounded-lg bg-cprimary px-3 text-[12.5px] font-extrabold text-white transition-transform active:scale-95 disabled:opacity-60"
                      aria-busy={tplSaving}
                    >
                      <Bookmark size={13} aria-hidden />
                      {tplSaving ? "…" : "ذخیره"}
                    </button>
                  </div>
                </div>
              )}
            </Section>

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

          {/* ——— ستون خلاصهٔ زنده (دسکتاپ) ——— */}
          <aside className="slim-scroll hidden w-[286px] shrink-0 space-y-2.5 overflow-y-auto border-s border-cborder bg-ccard2/40 p-3 lg:block">
            <div className="rounded-xl border border-cborder bg-ccard p-3">
              <span
                className="mb-2 block h-0.5 w-9 rounded-full"
                style={{ background: activeTone.color }}
                aria-hidden
              />
              <p className="text-[11px] font-bold text-cmuted">پیش‌نمایش رویداد</p>
              <h3 className="mt-1 line-clamp-2 text-[14px] font-black leading-6 text-ctext">
                {title.trim() || "بدون عنوان"}
              </h3>
              <div className="mt-2.5 space-y-1.5">
                <SummaryRow icon={<CalendarDays size={13} />}>
                  <span className="num">{fmtJDateLong(date)}</span>
                </SummaryRow>
                <SummaryRow icon={<Clock3 size={13} />}>
                  <span className="num">
                    {fmtTime(clockToMin(start))}–{fmtTime(clockToMin(end))}
                  </span>
                  <span className="text-cmuted">· {toFa(Math.max(0, clockToMin(end) - clockToMin(start)))} دقیقه</span>
                </SummaryRow>
                <SummaryRow icon={<MapPin size={13} />}>
                  <span className="truncate">{location.trim() || "مکان تعیین نشده"}</span>
                </SummaryRow>
                {organizerUnitId && (
                  <SummaryRow icon={<Network size={13} />}>
                    <span className="truncate">{units.find((u) => u.id === organizerUnitId)?.name}</span>
                  </SummaryRow>
                )}
              </div>

              <div className="mt-2.5 flex flex-wrap gap-1.5">
                <Badge tone="primary">{meetingBadgeLabel(type)}</Badge>
                <Badge tone={participants.length ? "success" : "neutral"}>{toFa(participants.length)} نفر داخلی</Badge>
                <Badge tone={guests.length ? "warn" : "neutral"}>{toFa(guests.length)} مهمان</Badge>
                {mealEnabled && <Badge tone="primary">{MEAL_TYPE_LABEL[mealType]}</Badge>}
                {recurring && <Badge tone="neutral">{recurPattern === "weekly" ? "هفتگی" : "ماهانه"}</Badge>}
                {isTeaching && <Badge tone="neutral">تدریس</Badge>}
              </div>
            </div>

            <div className="rounded-xl border border-cborder bg-ccard p-3">
              <div className="flex items-center justify-between gap-2">
                <p className="flex items-center gap-1.5 text-[11.5px] font-bold text-cmuted">
                  <ListChecks size={13} aria-hidden />
                  پیش‌نیازهای ثبت
                </p>
                <span className="num text-[12px] font-extrabold text-csoft">
                  {toFa(filledRequired)}/{toFa(requiredChecks.length)}
                </span>
              </div>
              <ul className="mt-2 space-y-1.5">
                {requiredChecks.map((c) => (
                  <li key={c.key} className="flex items-center gap-1.5 text-[12px] font-bold">
                    {c.ok ? (
                      <CheckCircle2 size={13} className="text-csuccess" aria-hidden />
                    ) : (
                      <Circle size={13} className="text-cmuted/60" aria-hidden />
                    )}
                    <span className={c.ok ? "text-csoft" : "text-cmuted"}>{c.label}</span>
                  </li>
                ))}
              </ul>
            </div>

            {conflicts.length > 0 && (
              <div className="rounded-xl border border-cwarn/40 bg-cwarn/8 p-3">
                <p className="flex items-center gap-1.5 text-[12px] font-extrabold text-cwarn">
                  <AlertTriangle size={13} aria-hidden />
                  {toFa(conflicts.length)} تداخل زمانی
                </p>
                <p className="mt-1 text-[11.5px] font-semibold leading-5 text-csoft">
                  در همین بازه، رویداد دیگری برای افراد انتخاب‌شده ثبت شده است.
                </p>
              </div>
            )}

            <p className="rounded-xl border border-dashed border-cborder p-3 text-[11.5px] font-semibold leading-5 text-cmuted">
              پس از ثبت، رویداد فوراً در فهرست و تقویم معاونت دیده می‌شود. دعوت و پیامک از همین صفحه، بعد از ثبت، در دسترس است.
            </p>
          </aside>
        </div>

        {/* ——— پانوشت چسبان ——— */}
        <footer className="shrink-0 border-t border-cborder bg-ccard-solid px-3.5 py-2.5 sm:px-4">
          <div className="flex items-center justify-end gap-1.5">
            {step > 0 && (
              <AdminButton
                onClick={() => setStep((s) => Math.max(0, s - 1))}
                className="min-h-[40px] px-2.5"
                aria-label="مرحلهٔ قبل"
                title="مرحلهٔ قبل"
              >
                <ChevronRight size={16} aria-hidden />
              </AdminButton>
            )}
            <AdminButton onClick={onClose} className="min-h-[40px]">
              انصراف
            </AdminButton>
            {step < STEPS.length - 1 ? (
              <AdminButton tone="primary" onClick={goNext} className="min-h-[40px] px-4">
                مرحلهٔ بعد
                <ChevronLeft size={15} aria-hidden />
              </AdminButton>
            ) : (
              <AdminButton
                tone="primary"
                busy={busy}
                onClick={() => void submit()}
                className="min-h-[40px] px-4"
              >
                <Check size={15} />
                {isEdit ? "ذخیرهٔ تغییرات" : "ثبت رویداد"}
              </AdminButton>
            )}
          </div>
          <p className="mt-1.5 hidden text-[11px] font-semibold text-cmuted sm:block">
            میان‌بر: <span className="rounded border border-cborder bg-ccard2 px-1 py-0.5 text-[10.5px]">Ctrl</span> +{" "}
            <span className="rounded border border-cborder bg-ccard2 px-1 py-0.5 text-[10.5px]">Enter</span> برای ثبت —
            کلید Esc فرم را می‌بندد.
          </p>
        </footer>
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

/** بازه‌های تاریخ پیشنهادی برای انتخاب یک‌ضربه‌ای */
const QUICK_DATE_OFFSETS = [
  { label: "امروز", days: 0 },
  { label: "فردا", days: 1 },
  { label: "هفتهٔ بعد", days: 7 },
] as const;

function shiftDays(base: Date, days: number) {
  const d = new Date(base);
  d.setDate(d.getDate() + days);
  return d;
}

/** جابه‌جایی dateKey شمسی به‌صورت امن (بدون درگیری با timezone) */
function shiftDayKeys(baseKey: string, days: number): string {
  const d = keyToDate(baseKey);
  return dateToKey(shiftDays(d, days));
}

/** کارت مرحله — سربرگ رنگیِ ثابت، بدون تاشو (نمایش فقط در مرحلهٔ فعال) */
function Section({
  id,
  open,
  tone,
  icon,
  title,
  hint,
  status,
  children,
}: {
  id: string;
  open: boolean;
  /** سازگاری با فراخوانی‌های قبلی — دیگر استفاده نمی‌شود */
  onToggle?: () => void;
  tone: AccentTone;
  icon: ReactNode;
  title: string;
  hint?: string;
  status?: string;
  children: ReactNode;
}) {
  if (!open) return null;
  const accent = ACCENTS[tone];
  return (
    <section className="overflow-hidden rounded-xl border border-cborder bg-ccard">
      <header
        className="flex items-center gap-2.5 border-b border-cborder px-3 py-2.5"
        style={{ background: accent.soft }}
      >
        <span
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-ccard-solid"
          style={{ color: accent.color }}
          aria-hidden
        >
          {icon}
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <h3 className="truncate text-[13px] font-extrabold text-ctext">{title}</h3>
            {status && (
              <span className="max-w-[45%] truncate rounded-full bg-ccard-solid px-2 py-0.5 text-[10.5px] font-bold text-csoft">
                {status}
              </span>
            )}
          </div>
          {hint && <p className="mt-0.5 truncate text-[11.5px] font-semibold text-csoft/80">{hint}</p>}
        </div>
      </header>
      <div id={`meeting-sec-${id}`} className="space-y-2.5 px-3 py-3">
        {children}
      </div>
    </section>
  );
}

/** ردیف خلاصه در ستون کنار */
function SummaryRow({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return (
    <p className="flex items-center gap-1.5 text-[12px] font-semibold text-csoft">
      <span className="text-cmuted" aria-hidden>
        {icon}
      </span>
      {children}
    </p>
  );
}

/** کلید تعویضی (سوییچ) — دسترس‌پذیر، بدون سایه */
function ToggleRow({
  checked,
  onChange,
  icon,
  label,
  description,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  icon: ReactNode;
  label: string;
  description?: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className={
        "flex w-full items-center gap-2.5 rounded-xl border px-3 py-2.5 text-right transition-colors " +
        (checked ? "border-cprimary/45 bg-cprimary-soft" : "border-cborder bg-ccard hover:border-cprimary/40")
      }
    >
      <span
        className={"flex h-8 w-8 shrink-0 items-center justify-center rounded-lg " + (checked ? "text-cprimary" : "text-cmuted")}
        style={{ background: "color-mix(in srgb, currentColor 12%, transparent)" }}
        aria-hidden
      >
        {icon}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[13px] font-extrabold text-ctext">{label}</span>
        {description && <span className="mt-0.5 block text-[11.5px] font-semibold text-cmuted">{description}</span>}
      </span>
      <span
        className={
          "relative h-5 w-9 shrink-0 rounded-full transition-colors " + (checked ? "bg-cprimary" : "bg-cmuted/35")
        }
        aria-hidden
      >
        <span
          className={
            "absolute top-0.5 h-4 w-4 rounded-full bg-ccard-solid transition-all " +
            (checked ? "start-[18px]" : "start-0.5")
          }
        />
      </span>
    </button>
  );
}

/** خطای درون‌فرمی — کنار همان فیلد */
function ErrorNote({ children }: { children: ReactNode }) {
  return (
    <p className="mt-1 flex items-start gap-1 text-[11.5px] font-bold text-cdanger">
      <AlertTriangle size={11} className="mt-0.5 shrink-0" aria-hidden />
      {children}
    </p>
  );
}

/**
 * کمبوباکس مکان رویداد — جایگزین input+datalist.
 * چرا: datalist مرورگرها با مقدارِ موجود (حالت ویرایش) رفتار ناسازگار دارد —
 * فهرست پیشنهاد یا باز نمی‌شود یا فقط موارد مطابق همان مقدار را نشان می‌دهد.
 * اینجا: باز کردن فهرست همیشه «همهٔ» مکان‌ها را نشان می‌دهد؛ با تایپ کردن،
 * پیشنهادها با نرمال‌سازی حروف فارسی فیلتر می‌شوند؛ تایپ آزاد هم مجاز است.
 */
function LocationCombobox({
  value,
  onChange,
  options,
  invalid,
}: {
  value: string;
  onChange: (v: string) => void;
  options: AdminLocation[];
  invalid?: boolean;
}) {
  const [open, setOpen] = useState(false);
  // null = کاربر در این باز شدن هنوز چیزی تایپ نکرده — همهٔ گزینه‌ها نشان داده می‌شود
  const [query, setQuery] = useState<string | null>(null);
  const [active, setActive] = useState(0);
  const wrapRef = useRef<HTMLDivElement>(null);

  // بستن با کلیک بیرون — مقدار تایپ‌شده از قبل اعمال شده است، فقط فهرست بسته می‌شود
  useEffect(() => {
    if (!open) return;
    const onDocDown = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
        setQuery(null);
      }
    };
    document.addEventListener("mousedown", onDocDown);
    return () => document.removeEventListener("mousedown", onDocDown);
  }, [open]);

  const filtered = useMemo(() => {
    const q = query === null ? "" : norm(query.trim());
    if (!q) return options;
    return options.filter((o) => norm(o.name).includes(q));
  }, [options, query]);

  const openList = () => {
    setActive(0);
    setOpen(true);
  };
  const closeList = () => {
    setOpen(false);
    setQuery(null);
  };
  const select = (name: string) => {
    onChange(name);
    closeList();
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      if (!open) openList();
      else setActive((i) => Math.min(filtered.length - 1, i + 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((i) => Math.max(0, i - 1));
    } else if (e.key === "Enter" && open && filtered[active]) {
      e.preventDefault();
      select(filtered[active].name);
    } else if (e.key === "Escape" && open) {
      // فقط فهرست بسته شود — بازشدگی Esc به دیالوگ اصلی نشت نمی‌کند
      e.preventDefault();
      e.stopPropagation();
      closeList();
    }
  };

  return (
    <div ref={wrapRef} className="relative">
      <div className="relative">
        <input
          value={query ?? value}
          onChange={(e) => {
            setQuery(e.target.value);
            onChange(e.target.value);
            setActive(0);
            if (!open) setOpen(true);
          }}
          onFocus={openList}
          onKeyDown={onKeyDown}
          role="combobox"
          aria-expanded={open}
          aria-controls="meeting-location-options"
          aria-autocomplete="list"
          aria-label="نام مکان رویداد"
          aria-invalid={invalid || undefined}
          placeholder="نام مکان — آزاد (مثلاً سالن فرمانداری)"
          className={inputClass + " pe-9 " + (invalid ? "border-cdanger/60" : "")}
        />
        <button
          type="button"
          onClick={() => (open ? closeList() : openList())}
          aria-label={open ? "بستن فهرست مکان‌ها" : "نمایش فهرست مکان‌ها"}
          className="absolute top-1/2 end-2.5 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-lg text-cmuted transition-colors hover:text-ctext"
        >
          <ChevronDown size={15} className={"transition-transform " + (open ? "rotate-180" : "")} aria-hidden />
        </button>
      </div>

      {open && (
        <div
          id="meeting-location-options"
          role="listbox"
          aria-label="مکان‌های پیشنهادی"
          className="slim-scroll mt-1.5 max-h-56 space-y-0.5 overflow-y-auto rounded-xl border border-cborder bg-ccard-solid p-1.5"
        >
          {filtered.map((o, i) => {
            const selected = o.name === value.trim();
            return (
              <button
                key={o.id}
                type="button"
                role="option"
                aria-selected={selected}
                // mousedown تا پیش از blur شدن input، انتخاب ثبت شود
                onMouseDown={(e) => {
                  e.preventDefault();
                  select(o.name);
                }}
                onMouseEnter={() => setActive(i)}
                className={
                  "flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-right text-[13px] font-bold transition-colors " +
                  (i === active ? "bg-cprimary-soft text-cprimary" : "text-csoft hover:bg-ccard2")
                }
              >
                <MapPin size={13} className="shrink-0 opacity-70" aria-hidden />
                <span className="min-w-0 flex-1 truncate">{o.name}</span>
                {selected && <Check size={13} className="shrink-0" aria-hidden />}
              </button>
            );
          })}
          {filtered.length === 0 && (
            <p className="px-2.5 py-2 text-[12px] font-semibold text-cmuted">
              موردی مطابق این نام نیست — همان نام جدید ثبت می‌شود.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
