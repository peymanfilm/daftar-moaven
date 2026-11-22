"use client";

// شرح، پذیرایی، مکان تفصیلی، واحدها و مهمانان — جدایش از useCreateMeeting (فقط جابجایی کد)
import { useEffect, useState } from "react";
import type { Meeting, MealType } from "@/lib/types";
import { fetchOrgUnits, type OrgUnit } from "@/lib/endpoints";
import type { GuestRow } from "./useCreateMeetingTypes";

export function useCreateMeetingMeta(base: Meeting | undefined) {
  // ---- شرح، پذیرایی، مکان تفصیلی، واحدها و مهمانان ----
  const [agenda, setAgenda] = useState(base?.agenda ?? "");
  const [locationAddress, setLocationAddress] = useState(base?.locationAddress ?? "");
  const [locationNotes, setLocationNotes] = useState(base?.locationNotes ?? "");
  const [mealEnabled, setMealEnabled] = useState(Boolean(base?.mealEnabled));
  const [mealType, setMealType] = useState<MealType>(base?.mealType ?? "lunch");
  const [mealNotes, setMealNotes] = useState(base?.mealNotes ?? "");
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
  const [units, setUnits] = useState<OrgUnit[]>([]);
  const [organizerUnitId, setOrganizerUnitId] = useState(base?.organizerUnitId ?? "");
  const [hostUnitId, setHostUnitId] = useState(base?.hostUnitId ?? "");
  const [relatedUnitIds, setRelatedUnitIds] = useState<string[]>(base?.relatedUnitIds ?? []);

  useEffect(() => {
    void (async () => {
      try {
        setUnits(await fetchOrgUnits());
      } catch {
        /* فهرست واحدها بحرانی نیست */
      }
    })();
  }, []);

  const refreshOrgUnits = () => {
    void (async () => {
      try {
        setUnits(await fetchOrgUnits());
      } catch {
        /* همگام‌سازی واحدها بحرانی نیست */
      }
    })();
  };

  return {
    agenda, setAgenda, locationAddress, setLocationAddress, locationNotes, setLocationNotes,
    mealEnabled, setMealEnabled, mealType, setMealType, mealNotes, setMealNotes,
    guests, setGuests, units, organizerUnitId, setOrganizerUnitId,
    hostUnitId, setHostUnitId, relatedUnitIds, setRelatedUnitIds, refreshOrgUnits,
  };
}
