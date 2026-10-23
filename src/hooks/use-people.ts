"use client";

// هوک‌های کاربران — جایگزین دادهٔ هاردکد `PEOPLE`/`personById`
//
// این هوک‌ها از وضعیت سرور-محور می‌خوانند، پس با هر همگام‌سازی به‌روز می‌شوند.
// `usePersonLookup` عمداً یک تابع برمی‌گرداند تا فراخوانی‌های موجود
// `personById(id)` بدون تغییر باقی بمانند.

import { useCallback, useMemo } from "react";
import { useApp } from "@/lib/store";
import type { Person } from "@/lib/types";

/** فهرست کاربران فعال (واکنشی) */
export function usePeople(): Person[] {
  return useApp((s) => s.people);
}

/** کاربر جاری */
export function useMe() {
  return useApp((s) => s.me);
}

/** تابع جست‌وجوی کاربر بر اساس شناسه — سازگار با `personById` قدیمی */
export function usePersonLookup(): (id: string) => Person {
  const people = useApp((s) => s.people);
  return useCallback(
    (id: string) =>
      people.find((p) => p.id === id) ?? {
        id,
        name: id,
        role: "",
        color: "#64748b",
        kind: "expert" as const,
      },
    [people],
  );
}

/** یک کاربر مشخص (واکنشی) */
export function usePerson(id: string): Person {
  const people = useApp((s) => s.people);
  return useMemo(
    () =>
      people.find((p) => p.id === id) ?? {
        id,
        name: id,
        role: "",
        color: "#64748b",
        kind: "expert" as const,
      },
    [people, id],
  );
}

/** مدیران کل و رئیس (واکنشی) */
export function useDirectors(): Person[] {
  const people = useApp((s) => s.people);
  return useMemo(
    () => people.filter((p) => p.kind === "director" || p.kind === "boss"),
    [people],
  );
}
