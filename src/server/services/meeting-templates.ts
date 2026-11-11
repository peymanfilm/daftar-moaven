// منطق دامنهٔ «الگوهای رویداد پرتکرار با تاریخ نامنظم»
//
// هدف: ثبت دوبارهٔ رویدادهایی مثل «شورای مدیران» که اعضا و مشخصات مشابه دارند
// ولی زمان‌بندی تقویمی ثابتی ندارند — بدون اشتباه گرفتن با تکرار خودکار تقویمی.
//
// قواعد مهم:
//   • الگو فقط دادهٔ قابل استفادهٔ مجدد را نگه می‌دارد (عنوان/اعضا/مکان/تنظیمات).
//   • داده‌های اختصاصی هر اجرا (وضعیت برگزاری، وضعیت پاسخ حاضرین، یادداشت
//     محرمانه، نتیجه) عمداً در الگو ذخیره نمی‌شوند.
//   • ساخت رویداد از الگو در سرویس meeting انجام می‌شود و هیچ تغییری در
//     رویداد مبدأ ایجاد نمی‌کند؛ الگو فقط آخرین استفاده (lastUsedAt) را به‌روز می‌کند.
//   • دسترسی: همهٔ کاربرانِ لاگین‌شده فهرست مشترک الگوها را می‌بینند؛ ساخت/حذف
//     الگو تابع همان مجوزهای ثبت رویداد است (سازنده یا دفتر می‌تواند حذف کند).

import type { MealType, MeetingType, Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { ApiError } from "../http";
import { norm } from "@/lib/persian";

const templateInclude = {
  createdBy: { select: { id: true, name: true } },
} satisfies Prisma.MeetingTemplateInclude;

export type TemplateRecord = Prisma.MeetingTemplateGetPayload<{ include: typeof templateInclude }>;

export async function listTemplates(q?: string) {
  const templates = await prisma.meetingTemplate.findMany({
    include: templateInclude,
    orderBy: [{ lastUsedAt: "desc" }, { updatedAt: "desc" }],
    take: 200,
  });
  // جست‌وجوی فارسی نرمال‌شده (ی/ي، ک/ك، اعراب، فاصله) روی نام/عنوان/مکان/دستور جلسه
  const needle = (q ?? "").trim();
  if (!needle) return templates;
  const n = norm(needle);
  return templates.filter((t) =>
    [t.name, t.title, t.location, t.agenda ?? ""].some((field) => norm(field).includes(n)),
  );
}

export async function getTemplate(id: string) {
  const t = await prisma.meetingTemplate.findUnique({ where: { id }, include: templateInclude });
  if (!t) throw ApiError.notFound("الگو یافت نشد");
  return t;
}

export async function createTemplate(
  input: {
    name: string;
    title: string;
    type: MeetingType;
    start: number;
    end: number;
    location: string;
    locationAddress?: string | null;
    locationNotes?: string | null;
    agenda?: string | null;
    mealEnabled?: boolean;
    mealType?: MealType | null;
    mealNotes?: string | null;
    term?: string | null;
    courseName?: string | null;
    participants?: { userId: string; role?: string }[];
    guests?: unknown[];
    organizerUnitId?: string | null;
    hostUnitId?: string | null;
    relatedUnitIds?: string[];
  },
  actor: { id: string },
) {
  if (input.end <= input.start) throw ApiError.badRequest("ساعت پایان باید بعد از شروع باشد");
  return prisma.meetingTemplate.create({
    data: {
      name: input.name,
      title: input.title,
      type: input.type,
      start: input.start,
      end: input.end,
      location: input.location,
      locationAddress: input.locationAddress ?? null,
      locationNotes: input.locationNotes ?? null,
      agenda: input.agenda ?? null,
      mealEnabled: input.mealEnabled ?? false,
      mealType: input.mealType ?? null,
      mealNotes: input.mealNotes ?? null,
      term: input.term ?? null,
      courseName: input.courseName ?? null,
      participants: (input.participants ?? []) as Prisma.InputJsonValue,
      guests: (input.guests ?? []) as Prisma.InputJsonValue,
      organizerUnitId: input.organizerUnitId ?? null,
      hostUnitId: input.hostUnitId ?? null,
      relatedUnitIds: (input.relatedUnitIds ?? []) as Prisma.InputJsonValue,
      createdById: actor.id,
    },
    include: templateInclude,
  });
}

/** ویرایش الگو — سازندهٔ الگو یا دفتر (رئیس/مسئول دفتر) مجاز است.
 *  الگو فقط دادهٔ قابل استفادهٔ مجدد را نگه می‌دارد؛ رویدادهای ساخته‌شده از آن
 *  snapshot مستقل دارند و با این ویرایش هیچ تغییری نمی‌کنند. */
export async function updateTemplate(
  id: string,
  input: {
    name: string;
    title: string;
    type: MeetingType;
    start: number;
    end: number;
    location: string;
    locationAddress?: string | null;
    locationNotes?: string | null;
    agenda?: string | null;
    mealEnabled?: boolean;
    mealType?: MealType | null;
    mealNotes?: string | null;
    term?: string | null;
    courseName?: string | null;
    participants?: { userId: string; role?: string }[];
    guests?: unknown[];
    organizerUnitId?: string | null;
    hostUnitId?: string | null;
    relatedUnitIds?: string[];
  },
  actor: { id: string; userRole: string },
) {
  if (input.end <= input.start) throw ApiError.badRequest("ساعت پایان باید بعد از شروع باشد");
  const t = await getTemplate(id);
  const isOffice = actor.userRole === "boss" || actor.userRole === "secretary";
  if (!isOffice && t.createdById !== actor.id) {
    throw ApiError.forbidden("فقط سازندهٔ الگو یا دفتر می‌تواند ویرایش کند");
  }
  return prisma.meetingTemplate.update({
    where: { id },
    data: {
      name: input.name,
      title: input.title,
      type: input.type,
      start: input.start,
      end: input.end,
      location: input.location,
      locationAddress: input.locationAddress ?? null,
      locationNotes: input.locationNotes ?? null,
      agenda: input.agenda ?? null,
      mealEnabled: input.mealEnabled ?? false,
      mealType: input.mealType ?? null,
      mealNotes: input.mealNotes ?? null,
      term: input.term ?? null,
      courseName: input.courseName ?? null,
      participants: (input.participants ?? []) as Prisma.InputJsonValue,
      guests: (input.guests ?? []) as Prisma.InputJsonValue,
      organizerUnitId: input.organizerUnitId ?? null,
      hostUnitId: input.hostUnitId ?? null,
      relatedUnitIds: (input.relatedUnitIds ?? []) as Prisma.InputJsonValue,
    },
    include: templateInclude,
  });
}

/** حذف الگو — سازندهٔ الگو یا دفتر (رئیس/مسئول دفتر) مجاز است */
export async function deleteTemplate(id: string, actor: { id: string; userRole: string }) {
  const t = await getTemplate(id);
  const isOffice = actor.userRole === "boss" || actor.userRole === "secretary";
  if (!isOffice && t.createdById !== actor.id) {
    throw ApiError.forbidden("فقط سازندهٔ الگو یا دفتر می‌تواند حذف کند");
  }
  await prisma.meetingTemplate.delete({ where: { id } });
  return { deleted: true };
}

/** ثبت استفاده از الگو — پس از ساخت رویداد موفق از روی الگو صدا زده می‌شود */
export async function touchTemplate(id: string) {
  await prisma.meetingTemplate.update({
    where: { id },
    data: { lastUsedAt: new Date() },
  });
  return { ok: true };
}
