"use client";

// ثابت‌های نمایش حالت سفر — از TripModeScreen جدا شده (تقسیم مکانیکی)

import {
  BedDouble,
  Briefcase,
  CarFront,
  Coffee,
  Landmark,
  Plane,
  TrainFront,
} from "lucide-react";
import type { TripStopKind } from "@/lib/types";

export const KIND_ICON: Record<TripStopKind, React.ElementType> = {
  flight: Plane,
  train: TrainFront,
  car: CarFront,
  meeting: Briefcase,
  visit: Landmark,
  rest: Coffee,
  checkin: BedDouble,
};

/** رنگ تخت هر نوع آیتم — هم‌تراز با توکن‌های globals.css */
export const KIND_TONE: Record<TripStopKind, { bg: string; fg: string }> = {
  flight: { bg: "color-mix(in srgb, var(--indigo) 14%, transparent)", fg: "var(--indigo)" },
  train: { bg: "color-mix(in srgb, var(--indigo) 14%, transparent)", fg: "var(--indigo)" },
  car: { bg: "color-mix(in srgb, var(--indigo) 14%, transparent)", fg: "var(--indigo)" },
  meeting: { bg: "color-mix(in srgb, var(--primary) 14%, transparent)", fg: "var(--primary)" },
  visit: { bg: "color-mix(in srgb, var(--success) 14%, transparent)", fg: "var(--success)" },
  rest: { bg: "var(--ccard2)", fg: "var(--muted)" },
  checkin: { bg: "var(--ccard2)", fg: "var(--muted)" },
};

export const DAY_ORDINAL = ["اول", "دوم", "سوم", "چهارم", "پنجم", "ششم", "هفتم"];
