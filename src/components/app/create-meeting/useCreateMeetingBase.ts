"use client";

// حالت پایهٔ فرم رویداد — جدایش از useCreateMeeting (فقط جابجایی کد)
import { useState } from "react";
import type { Meeting, MeetingScope, MeetingType } from "@/lib/types";
import { JALASEH_SUBTYPES, TYPE_FOR, TopCategory, categoryOf } from "./config";
import { dayKeyInTz } from "@/lib/now";

export function useCreateMeetingBase({
  base,
  editing,
  locations,
  initialMissionId,
  initialType,
}: {
  base: Meeting | undefined;
  editing: Meeting | undefined;
  locations: { id: string; name: string; kind: string }[];
  initialMissionId?: string;
  initialType: MeetingType;
}) {
  const [title, setTitle] = useState(base?.title ?? "");
  // تاریخ رویداد جدید همیشه امروز شروع می‌شود — حتی در «ثبت دوباره» (تاریخ اجرای جدید
  // تصمیم کاربر است و از رویداد مبدأ کپی نمی‌شود). مبنا «امروزِ تهران» است نه ساعت دستگاه.
  const [dateKey, setDateKey] = useState(editing?.dateKey ?? dayKeyInTz(new Date()));
  // ساعت پیشنهادی از مبدأ (ویرایش/ثبت دوباره) — کاربر در مرحلهٔ زمان آن را تأیید/اصلاح می‌کند
  const [start, setStart] = useState(base?.start ?? 10 * 60);
  const [end, setEnd] = useState(base?.end ?? 11 * 60 + 30);
  const [participants, setParticipants] = useState<string[]>(
    (base?.participants ?? []).map((p) => p.personId),
  );
  const [location, setLocation] = useState(base?.location ?? locations[0]?.name ?? "");
  // ماموریت اختصاصی همان اجرا است — از رویداد مبدأِ «ثبت دوباره» کپی نمی‌شود
  const [missionId, setMissionId] = useState(editing?.missionId ?? initialMissionId ?? "");

  const [topCategory, setTopCategory] = useState<TopCategory>(categoryOf(initialType));
  const [scope, setScope] = useState<MeetingScope>(initialType.startsWith("external") ? "external" : "internal");
  const [meetingType, setMeetingType] = useState<MeetingType>(initialType);

  const [term, setTerm] = useState(base?.term ?? "");
  const [courseName, setCourseName] = useState(base?.courseName ?? "");
  const [requiredParticipants, setRequiredParticipants] = useState<string[]>(base?.requiredParticipants ?? []);

  const applyCategory = (cat: TopCategory) => {
    setTopCategory(cat);
    if (cat === "jalaseh" && scope === "internal") {
      if (!JALASEH_SUBTYPES.includes(meetingType)) setMeetingType("internal_deputy");
    } else {
      setMeetingType(TYPE_FOR[cat][scope]);
    }
  };

  const applyScope = (s: MeetingScope) => {
    setScope(s);
    if (topCategory === "jalaseh" && s === "internal") {
      if (!JALASEH_SUBTYPES.includes(meetingType)) setMeetingType("internal_deputy");
    } else {
      setMeetingType(TYPE_FOR[topCategory][s]);
    }
  };

  return {
    title, setTitle, dateKey, setDateKey, start, setStart, end, setEnd,
    participants, setParticipants, location, setLocation, missionId, setMissionId,
    topCategory, setTopCategory, scope, setScope, meetingType, setMeetingType,
    term, setTerm, courseName, setCourseName, requiredParticipants, setRequiredParticipants,
    applyCategory, applyScope,
  };
}
