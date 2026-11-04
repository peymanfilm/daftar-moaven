// منطق دامنهٔ «مکان‌های برگزاری رویداد» — فهرست مرجع مدیریت‌شده از پنل
//
// پیش از این، نام مکان در رویدادها متن آزاد بود و تکرار/غلط‌املایی ایجاد می‌کرد.
// اکنون یک جدول مرجع با کلید طبیعی «نام یکتا» داریم؛ رویدادها نام را به‌عنوان
// عکس لحظه‌ای نگه می‌دارند و در صورت تطابق، به رکورد مرجع پیوند می‌خورند.

import type { LocationKind, Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { ApiError } from "../http";

export async function listLocations(filter: {
  includeInactive?: boolean;
  kind?: LocationKind;
} = {}) {
  return prisma.location.findMany({
    where: {
      ...(filter.includeInactive ? {} : { isActive: true }),
      ...(filter.kind ? { kind: filter.kind } : {}),
    },
    orderBy: [{ sort: "asc" }, { name: "asc" }],
  });
}

export async function getLocation(id: string) {
  const location = await prisma.location.findUnique({ where: { id } });
  if (!location) throw ApiError.notFound("مکان یافت نشد");
  return location;
}

export async function createLocation(input: {
  name: string;
  kind?: LocationKind;
  capacity?: number | null;
  sort?: number;
}) {
  const clash = await prisma.location.findUnique({ where: { name: input.name } });
  if (clash) throw ApiError.conflict("مکانی با این نام از قبل ثبت شده است");

  return prisma.location.create({
    data: {
      name: input.name,
      kind: input.kind ?? "room",
      capacity: input.capacity ?? null,
      sort: input.sort ?? 0,
    },
  });
}

export async function updateLocation(
  id: string,
  patch: {
    name?: string;
    kind?: LocationKind;
    capacity?: number | null;
    isActive?: boolean;
    sort?: number;
  },
) {
  await getLocation(id);

  if (patch.name) {
    const clash = await prisma.location.findUnique({ where: { name: patch.name } });
    if (clash && clash.id !== id) {
      throw ApiError.conflict("این نام برای مکان دیگری ثبت شده است");
    }
  }

  const updated = await prisma.location.update({ where: { id }, data: patch });

  // اگر نام مکان تغییر کرد، نام «عکس لحظه‌ای» رویدادها پیوندخورده هم هم‌راستا می‌شود
  if (patch.name) {
    await prisma.meeting.updateMany({
      where: { locationId: id },
      data: { location: patch.name },
    });
  }

  return updated;
}

/**
 * غیرفعال‌سازی (حذف نرم) — مکان از فرم‌های جدید حذف می‌شود ولی سابقهٔ رویدادها
 * و پیوند تاریخی دست‌نخورده می‌ماند.
 */
export async function deactivateLocation(id: string) {
  await getLocation(id);
  return prisma.location.update({ where: { id }, data: { isActive: false } });
}

export async function activateLocation(id: string) {
  await getLocation(id);
  return prisma.location.update({ where: { id }, data: { isActive: true } });
}

/** شمار رویدادها پیوندخورده به هر مکان — برای نمایش در پنل */
export async function countMeetingsByLocation(): Promise<Record<string, number>> {
  const rows = await prisma.meeting.groupBy({
    by: ["locationId"],
    _count: { _all: true },
    where: { locationId: { not: null } },
  });
  const out: Record<string, number> = {};
  for (const row of rows) {
    if (row.locationId) out[row.locationId] = row._count._all;
  }
  return out;
}

/**
 * تطبیق «نام مکان» با فهرست مرجع → شناسهٔ مکان.
 * اگر نامی با یک مکان فعال یکی باشد، پیوند برقرار می‌شود؛ در غیر این صورت
 * null برمی‌گردد (متن آزاد همچنان پذیرفته است تا فرم‌های موجود نشکنند).
 */
export async function resolveLocationId(name: string | null | undefined): Promise<string | null> {
  const clean = name?.trim();
  if (!clean) return null;
  const found = await prisma.location.findUnique({
    where: { name: clean },
    select: { id: true, isActive: true },
  });
  return found?.id ?? null;
}

export type LocationRecord = Prisma.LocationGetPayload<Record<string, never>>;
