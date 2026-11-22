"use client";

import { useCallback, useMemo, useState } from "react";
import { toast } from "sonner";
import { useApp, newId, isAdminRole } from "@/lib/store";
import { useMe, usePeople } from "@/hooks/use-people";
import { useMeetingConflicts } from "@/hooks/use-meeting-conflicts";
import type { Meeting, MeetingTemplate, MeetingType, MealType } from "@/lib/types";
import { MEETING_TYPE_ICONS } from "@/lib/constants";
import { touchMeetingTemplate } from "@/lib/endpoints";
import { LEGACY_TYPE_MAP, categoryOf } from "./config";
import { addDaysKey } from "@/lib/jalali";
import { dayKeyInTz } from "@/lib/now";
import { norm } from "@/lib/persian";
import { useCreateMeetingBase } from "./useCreateMeetingBase";
import { useCreateMeetingRecurring } from "./useCreateMeetingRecurring";
import { useCreateMeetingMeta } from "./useCreateMeetingMeta";
import { useCreateMeetingPickers } from "./useCreateMeetingPickers";
import type { UseCreateMeetingProps, UseCreateMeetingReturn } from "./useCreateMeetingTypes";

export type { GuestRow, UseCreateMeetingProps, UseCreateMeetingReturn } from "./useCreateMeetingTypes";

export function useCreateMeeting({
  onDone,
  editId,
  initialMissionId,
  fromId,
}: UseCreateMeetingProps): UseCreateMeetingReturn {
  const meetings = useApp((s) => s.meetings);
  const missions = useApp((s) => s.missions);
  const settings = useApp((s) => s.settings);
  const locations = useApp((s) => s.locations);
  const addMeeting = useApp((s) => s.addMeeting);
  const updateMeeting = useApp((s) => s.updateMeeting);
  const people = usePeople();
  // نقش کاربر جاری — مبنای فهرست قابل انتخاب حاضرین
  const me = useMe();
  const isOffice = isAdminRole(me);

  const editing = editId ? meetings.find((m) => m.id === editId) : undefined;
  // مبدأ «ثبت دوباره» — فقط دادهٔ قابل استفادهٔ مجدد از آن برداشته می‌شود؛
  // وضعیت برگزاری، وضعیت پاسخ حاضرین، یادداشت محرمانه و نتیجه عمداً کپی نمی‌شوند
  // و هیچ تغییری در رویداد مبدأ ایجاد نمی‌شود.
  const fromMeeting = !editId && fromId ? meetings.find((m) => m.id === fromId) : undefined;
  const base = editing ?? fromMeeting;

  const initialType: MeetingType = base?.type
    ? (LEGACY_TYPE_MAP[base.type] ?? (base.type as MeetingType))
    : "internal_deputy";

  const form = useCreateMeetingBase({ base, editing, locations, initialMissionId, initialType });
  const {
    title, setTitle, dateKey, start, setStart, end, setEnd,
    participants, setParticipants, location, setLocation, missionId, setMissionId,
    meetingType, setMeetingType, setTopCategory, setScope,
    term, setTerm, courseName, setCourseName,
    requiredParticipants, setRequiredParticipants,
  } = form;

  const recur = useCreateMeetingRecurring(editing, dateKey);
  const { isRecurring, recurPattern, recurDays, recurringConfig } = recur;

  const pickers = useCreateMeetingPickers();
  const { setPickGuests } = pickers;

  const meta = useCreateMeetingMeta(base);
  const {
    agenda, setAgenda, locationAddress, setLocationAddress, locationNotes, setLocationNotes,
    mealEnabled, setMealEnabled, mealType, setMealType, mealNotes, setMealNotes,
    guests, setGuests, organizerUnitId, setOrganizerUnitId, hostUnitId, setHostUnitId,
    relatedUnitIds, setRelatedUnitIds,
  } = meta;

  // الگوی استفاده‌شده برای این فرم — پس از ثبت موفق، lastUsedAt الگو به‌روز می‌شود
  const [sourceTemplateId, setSourceTemplateId] = useState<string | null>(null);

  const [titleError, setTitleError] = useState<string | null>(null);
  const focusTitle = useCallback(() => {
    document.getElementById("meeting-title")?.focus();
  }, []);

  const selectedMission = missions.find((m) => m.id === missionId);
  const { conflicts, suggested } = useMeetingConflicts({
    meetings,
    participants,
    dateKey,
    start,
    end,
    bufferMin: 0,
    editingId: editing?.id,
    workStart: settings.workStart,
    workEnd: settings.workEnd,
  });

  // فهرست قابل انتخاب حاضرین:
  //   دفتر (معاون/مسئول دفتر) همه را می‌بیند؛
  //   مدیرکل رئیس و سایر مدیران را نمی‌تواند دعوت کند (خودش مجاز است)؛
  //   افراد انتخاب‌شده در حالت ویرایش همیشه نمایان می‌مانند.
  const selectable = people.filter(
    (p) =>
      (isOffice || p.kind !== "boss" || participants.includes(p.id)) &&
      (isOffice || p.kind !== "director" || p.id === me?.id || participants.includes(p.id)),
  );
  const isTeaching = meetingType.endsWith("_teaching");
  const TimeIcon = MEETING_TYPE_ICONS[meetingType];
  const timeError = end <= start ? "زمان پایان باید بعد از زمان شروع باشد" : null;

  const dateShortcuts = useMemo(() => {
    // مبنا «امروزِ تهران» — هماهنگ با نوار هفته و نشانگر «الان»
    const today = dayKeyInTz(new Date());
    return [
      { key: today, label: "امروز" },
      { key: addDaysKey(today, 1), label: "فردا" },
      { key: addDaysKey(today, 2), label: "پس‌فردا" },
    ];
  }, []);

  const applySuggested = () => {
    if (!suggested) return;
    setStart(suggested.start);
    setEnd(suggested.end);
  };

  /**
   * اعمال الگو روی فرم — دادهٔ قابل استفادهٔ مجدد پیش‌پر می‌شود و کاربر فقط
   * باید تاریخ/ساعت اجرای جدید را تأیید کند (ساعت پیشنهادی الگو پر می‌شود ولی
   * با نشان «نیاز به تأیید» در مرحلهٔ زمان یادآوری می‌شود).
   */
  const applyTemplate = (t: MeetingTemplate) => {
    setTitle(t.title);
    setMeetingType(t.type);
    setTopCategory(categoryOf(t.type));
    setScope(t.type.startsWith("external") ? "external" : "internal");
    setStart(t.start);
    setEnd(t.end);
    setLocation(t.location || locations[0]?.name || "");
    setLocationAddress(t.locationAddress ?? "");
    setLocationNotes(t.locationNotes ?? "");
    setAgenda(t.agenda ?? "");
    setMealEnabled(Boolean(t.mealEnabled));
    setMealType((t.mealType ?? "lunch") as MealType);
    setMealNotes(t.mealNotes ?? "");
    setTerm(t.term ?? "");
    setCourseName(t.courseName ?? "");
    // اعضا — وضعیت پاسخ جدید همیشه pending است (در handleSubmit از editing نمی‌آید)
    setParticipants((t.participants ?? []).map((p) => p.userId).filter((id) => id));
    setRequiredParticipants([]);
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
    setMissionId("");
    setSourceTemplateId(t.id);
    setTitleError(null);
  };

  const handleSubmit = () => {
    if (!title.trim()) {
      setTitleError("عنوان رویداد را وارد کنید");
      focusTitle();
      return;
    }
    if (end <= start) {
      toast.error("زمان پایان باید بعد از زمان شروع باشد");
      return;
    }
    if (conflicts.length > 0) {
      toast.error("تداخل با رویدادها قبلی در این ساعت وجود دارد");
      return;
    }
    if (isRecurring && recurPattern === "weekly" && recurDays.length === 0) {
      toast.error("برای تکرار هفتگی حداقل یک روز هفته را انتخاب کنید");
      return;
    }
    // مهمان‌ها — نام الزامی و بدون تکرار (نام+شماره)
    const seenGuests = new Set<string>();
    for (const g of guests) {
      if (!g.name.trim()) {
        toast.error("نام همهٔ مهمانان الزامی است — ردیف‌های خالی را حذف کنید");
        setPickGuests(true);
        return;
      }
      const key = `${norm(g.name)}::${g.mobile.replace(/[^\d]/g, "")}`;
      if (seenGuests.has(key)) {
        toast.error("مهمان تکراری — هر فرد فقط یک‌بار اضافه می‌شود");
        setPickGuests(true);
        return;
      }
      seenGuests.add(key);
    }

    // وضعیت قبلی شرکت‌کنندگان در حالت ویرایش — مبنای حفظ وضعیت هر عضو
    const prevStatus = new Map(
      (editing?.participants ?? []).map((p) => [p.personId, p.status] as const),
    );

    // پایهٔ مشترک — بدون owners و note:
    //   ویرایش: غیبت این دو فیلد یعنی سرور مقدار فعلی را حفظ کند (مدل کلاینت
    //   گرداننده‌ها/یادداشت محرمانه را ندارد و ارسال مقدار خالی آن‌ها را پاک می‌کرد)
    //   ثبت جدید: سرور سازنده را گرداننده می‌کند و note پیش‌فرض "" دارد
    const payload: Omit<Meeting, "owners" | "note"> = {
      id: editing?.id ?? newId("mtg"),
      title: title.trim(),
      dateKey,
      start,
      end,
      type: meetingType,
      missionId: missionId || undefined,
      term: isTeaching ? term : undefined,
      courseName: isTeaching ? courseName : undefined,
      location,
      locationAddress: locationAddress.trim() || null,
      locationNotes: locationNotes.trim() || null,
      agenda: agenda.trim() || null,
      mealEnabled,
      mealType: mealEnabled ? mealType : null,
      mealNotes: mealEnabled && mealNotes.trim() ? mealNotes.trim() : null,
      organizerUnitId: organizerUnitId || null,
      hostUnitId: hostUnitId || null,
      relatedUnitIds: relatedUnitIds.filter((id) => id && id !== organizerUnitId && id !== hostUnitId),
      guests: guests
        .filter((g) => g.name.trim())
        .map((g, gi) => ({
          // شناسهٔ نمایشی موقت — پس از پاسخ سرور با شناسهٔ واقعی جایگزین می‌شود
          id: `guest-local-${gi}-${Date.now()}`,
          name: g.name.trim(),
          position: g.position.trim() || null,
          org: g.org.trim() || null,
          mobile: g.mobile.trim() || null,
          role: g.role,
          contactId: g.contactId ?? null,
        })),
      // ثبت جدید = «در انتظار پاسخ» (عضو باید حضور را تایید کند)؛
      // ویرایش = حفظ وضعیت قبلی هر شرکت‌کننده
      participants: participants.map((pid) => ({
        personId: pid,
        status: prevStatus.get(pid) ?? "pending",
      })),
      createdAt: editing?.createdAt ?? Date.now(),
      ...(isRecurring ? { recurring: recurringConfig } : {}),
      ...(requiredParticipants.length > 0 ? { requiredParticipants } : {}),
    };

    if (editing) {
      updateMeeting(editing.id, payload);
      toast.success("رویداد به‌روزرسانی شد");
    } else {
      // رکورد خوش‌بینانهٔ کلاینت به owners/note نیاز دارد؛ پاسخ سرور جایگزینش می‌کند
      addMeeting({ ...payload, owners: [], note: "" });
      toast.success("رویداد ثبت شد");
      // استفادهٔ موفق از الگو — برای مرتب‌سازی فهرست الگوها بر اساس کاربرد واقعی
      if (sourceTemplateId) void touchMeetingTemplate(sourceTemplateId);
    }
    onDone();
  };

  const canSubmit = Boolean(title.trim()) && !timeError && conflicts.length === 0;
  const blockReason = !title.trim()
    ? "برای ثبت، عنوان رویداد را وارد کنید"
    : (timeError ?? (conflicts.length ? "این بازه با رویدادها موجود تداخل دارد" : null));

  return {
    ...form,
    ...recur,
    ...pickers,
    ...meta,
    missions,
    editing,
    fromMeeting,
    selectedMission,
    conflicts,
    suggested,
    selectable,
    isTeaching,
    TimeIcon,
    timeError,
    dateShortcuts,
    titleError,
    setTitleError,
    focusTitle,
    canSubmit,
    blockReason,
    applySuggested,
    applyTemplate,
    handleSubmit,
  };
}

export type WizardCtl = ReturnType<typeof useCreateMeeting>;
