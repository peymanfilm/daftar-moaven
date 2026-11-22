// مکان‌ها و سالن‌ها — از admin-api.ts جدا شده (طرح تقسیم، ردیف ۱۸)
import { apiDelete, apiGet, apiPatch, apiPost } from "../api";

// ---------------- مکان‌ها ----------------

export type LocationKind = "room" | "hall" | "external" | "online" | "other";

export interface AdminLocation {
  id: string;
  name: string;
  kind: LocationKind;
  capacity: number | null;
  isActive: boolean;
  sort: number;
  createdAt: number;
  /** شمار رویدادها پیوندخورده — فقط برای نقش‌های مدیریتی */
  meetingCount?: number;
}

export const LOCATION_KIND_LABEL: Record<LocationKind, string> = {
  room: "اتاق رویداد",
  hall: "سالن",
  external: "بیرون سازمان",
  online: "برگزاری برخط",
  other: "سایر",
};

export async function fetchLocations(includeInactive = true): Promise<AdminLocation[]> {
  const data = await apiGet<{ locations: AdminLocation[] }>("/api/locations", {
    query: { includeInactive: String(includeInactive) },
  });
  return data.locations;
}

export interface LocationInput {
  name?: string;
  kind?: LocationKind;
  capacity?: number | null;
  sort?: number;
  isActive?: boolean;
}

/** ورودی ایجاد مکان — نام الزامی است */
export type CreateLocationInput = LocationInput & { name: string };

export async function createLocation(input: CreateLocationInput): Promise<AdminLocation> {
  const data = await apiPost<{ location: AdminLocation }>("/api/locations", input);
  return data.location;
}

export async function updateLocation(id: string, patch: LocationInput): Promise<AdminLocation> {
  const data = await apiPatch<{ location: AdminLocation }>(`/api/locations/${id}`, patch);
  return data.location;
}

export async function deactivateLocation(id: string): Promise<AdminLocation> {
  const data = await apiDelete<{ location: AdminLocation }>(`/api/locations/${id}`);
  return data.location;
}

