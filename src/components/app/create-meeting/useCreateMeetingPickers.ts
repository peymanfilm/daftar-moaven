"use client";

// وضعیت باز/بستهٔ شیت‌های انتخابگر فرم — جدایش از useCreateMeeting (فقط جابجایی کد)
import { useState } from "react";

export function useCreateMeetingPickers() {
  const [pickDate, setPickDate] = useState(false);
  const [pickStart, setPickStart] = useState(false);
  const [pickEnd, setPickEnd] = useState(false);
  const [pickLoc, setPickLoc] = useState(false);
  const [pickPeople, setPickPeople] = useState(false);
  const [pickMission, setPickMission] = useState(false);
  const [pickRecurEnd, setPickRecurEnd] = useState(false);
  const [pickGuests, setPickGuests] = useState(false);
  const [pickContactsPeople, setPickContactsPeople] = useState(false);
  return {
    pickDate, setPickDate, pickStart, setPickStart, pickEnd, setPickEnd,
    pickLoc, setPickLoc, pickPeople, setPickPeople, pickMission, setPickMission,
    pickRecurEnd, setPickRecurEnd, pickGuests, setPickGuests,
    pickContactsPeople, setPickContactsPeople,
  };
}
