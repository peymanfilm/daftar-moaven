// منطق دامنهٔ رویدادها — چرخهٔ عمر، شرکت‌کنندگان، مهمانان، واحدها، پذیرایی، تکرار و حذف فیزیکی

import type { MeetingStatus, MeetingType, ParticipantRole, ParticipantStatus, Prisma } from "@prisma/client";

/**Mapping old MeetingType values to new ones for backward compatibility */
const TYPE_LEGACY_MAP: Record<string, MeetingType> = {
  urgent: "internal_external_deputy",
  internal: "internal_deputy",
  guest: "internal_applicant",
  prayer: "internal_training",
  teaching: "internal_teaching",
  council: "internal_presidency",
};

/**Get the new MeetingType from a potential old value */
function mapType(type?: string): MeetingType | undefined {
  return type ? (TYPE_LEGACY_MAP[type] ?? (type as MeetingType)) : undefined;
}
import { prisma } from "@/lib/db";
import { ApiError } from "../http";
import { canManage, meetingVisibility, type Viewer } from "../scope";
import { keyToDateUTC, dateUTCToKey, todayKey, meetingStartUTC } from "../date";
import { addDaysKey, diffDaysKeys, jalaliDow, jalaliMonthLength, keyToDate, parseJKey } from "@/lib/jalali";
import type { CreateMeetingInput } from "../validators";
import { resolveLocationId } from "./locations";
import { normalizeMobile } from "../sms";
import { maybeAutoScheduleReminder } from "./meeting-sms";

/**
 * محدودیت دعوت برای غیر-دفتری‌ها: مدیرکل فقط برای خودش رویداد ثبت می‌کند، پس
 * نمی‌تواند معاون یا مدیرکل دیگری را به‌عنوان شرکت‌کننده/مخاطب اجباری بیاورد
 * (دعوت مدیران کار دفتر است). دعوت سایر کاربران (مسئول دفتر/کارشناس) بلامانع است.
 */
async function assertInviteTargetsAllowed(userIds: string[], actorId: string): Promise<void> {
  const ids = Array.from(new Set(userIds.filter((uid) => uid && uid !== actorId)));
  if (!ids.length) return;
  const users = await prisma.user.findMany({
    where: { id: { in: ids } },
    select: { id: true, userRole: true },
  });
  if (users.some((u) => u.userRole === "boss" || u.userRole === "director")) {
    throw ApiError.forbidden(
      "دعوت معاون یا مدیرکل دیگر به رویداد فقط توسط معاون یا مسئول دفتر مجاز است",
    );
  }
}

/** روابطی که همیشه همراه رویداد برگردانده می‌شوند */
export const meetingInclude = {
  owners: true,
  participants: true,
  required: true,
  recurrence: true,
  guests: true,
  relatedUnits: { include: { unit: true } },
  organizerUnit: true,
  hostUnit: true,
} satisfies Prisma.MeetingInclude;

/**
 * معاون پژوهش (نقش boss) نیازی به تأیید حضور ندارد — حضورش همیشه تأیید است.
 * شناسهٔ کاربران با نقش boss را برمی‌گرداند تا در ایجاد/ویرایش رویداد، وضعیت
 * شرکت‌کنندگی‌شان خودکار «تأیید» ثبت شود.
 */
async function bossUserIds(): Promise<Set<string>> {
  const rows = await prisma.user.findMany({
    where: { userRole: "boss", isActive: true },
    select: { id: true },
  });
  return new Set(rows.map((r) => r.id));
}

/** وضعیت نهایی ثبت شرکت‌کننده — معاون (boss) همیشه «تأیید» با پاسخ ثبت‌شده */
function participantData(
  p: { userId: string; status: ParticipantStatus; role?: ParticipantRole },
  bosses: Set<string>,
): { userId: string; status: ParticipantStatus; role?: ParticipantRole; respondedAt?: Date } {
  if (bosses.has(p.userId)) {
    return {
      userId: p.userId,
      status: "accepted",
      ...(p.role ? { role: p.role } : {}),
      respondedAt: new Date(),
    };
  }
  return {
    userId: p.userId,
    status: p.status,
    ...(p.role ? { role: p.role } : {}),
    ...(p.status === "pending" ? {} : { respondedAt: new Date() }),
  };
}

/**
 * حذف تکراری مهمانان — کلید یکتایی: نام نرمال + موبایل نرمال.
 * از افزودن دو ردیف یکسان به همان جلسه جلوگیری می‌شود.
 */
export function dedupeGuests(
  guests: NonNullable<CreateMeetingInput["guests"]>,
): { name: string; position?: string | null; org?: string | null; mobile?: string | null; role?: ParticipantRole; contactId?: string | null }[] {
  const seen = new Set<string>();
  const out: { name: string; position?: string | null; org?: string | null; mobile?: string | null; role?: ParticipantRole; contactId?: string | null }[] = [];
  for (const g of guests) {
    const name = g.name.trim();
    if (!name) continue;
    const mobile = normalizeMobile(g.mobile);
    const key = `${name}::${mobile ?? ""}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({
      name,
      position: g.position?.trim() || null,
      org: g.org?.trim() || null,
      mobile,
      role: g.role,
      contactId: g.contactId ?? null,
    });
  }
  return out;
}

/** اعتبارسنجی واحدها و برگرداندن شناسه‌های معتبر */
async function validUnitIds(organizerUnitId?: string | null, hostUnitId?: string | null, relatedUnitIds?: string[]): Promise<{
  organizerUnitId: string | null | undefined;
  hostUnitId: string | null | undefined;
  relatedUnitIds: string[] | undefined;
}> {
  const requested = [...(organizerUnitId ? [organizerUnitId] : []), ...(hostUnitId ? [hostUnitId] : []), ...(relatedUnitIds ?? [])];
  if (requested.length === 0) {
    return { organizerUnitId, hostUnitId, relatedUnitIds };
  }
  const unique = Array.from(new Set(requested));
  const found = await prisma.orgUnit.findMany({ where: { id: { in: unique } }, select: { id: true } });
  const foundSet = new Set(found.map((u) => u.id));
  for (const uid of unique) {
    if (!foundSet.has(uid)) throw ApiError.badRequest("واحد سازمانی انتخاب‌شده یافت نشد");
  }
  return { organizerUnitId, hostUnitId, relatedUnitIds: relatedUnitIds ? Array.from(new Set(relatedUnitIds)) : undefined };
}

/** دادهٔ ایجاد مهمان‌ها برای tx */
function guestCreate(guests: ReturnType<typeof dedupeGuests>) {
  return guests.map((g) => ({
    name: g.name,
    position: g.position ?? null,
    org: g.org ?? null,
    mobile: g.mobile ?? null,
    role: g.role ?? ("member" as ParticipantRole),
    contactId: g.contactId ?? null,
  }));
}

export type MeetingRecord = Prisma.MeetingGetPayload<{ include: typeof meetingInclude }>;

/** سقف امن تعداد نمونه‌های تولیدشده برای یک سری تکراری */
const MAX_INSTANCES = 104;

export type RecurrenceSpec = {
  pattern: "weekly" | "monthly";
  daysOfWeek?: number[];
  dayOfMonth?: number | null;
  endDate?: string | null;
  occurrences?: number | null;
};

/**
 * تاریخ‌های شمسی «نمونه‌های آینده» یک رویداد تکراری — از روز بعد از ریشه تا
 * پایان تکرار/تعداد. ریشه خودش نمونهٔ اول است و در خروجی نمی‌آید.
 *
 * • weekly: هر روز هفتهٔ انتخاب‌شده (۰=شنبه … ۶=جمعه)
 * • monthly: روز مشخص هر ماه (ماهی که آن روز را ندارد رد می‌شود)
 * • بدون endDate/occurrences: پیش‌فرض تا یک سال، حداکثر MAX_INSTANCES نمونه
 */
export function recurrenceInstanceDateKeys(rootDateKey: string, rec: RecurrenceSpec): string[] {
  const keys: string[] = [];
  const horizon = rec.endDate ?? addDaysKey(rootDateKey, 370);
  const budget = rec.occurrences ? Math.max(0, rec.occurrences - 1) : MAX_INSTANCES;

  if (rec.pattern === "weekly") {
    const days = Array.from(new Set(rec.daysOfWeek ?? [])).sort((a, b) => a - b);
    if (days.length === 0) return keys;
    let k = addDaysKey(rootDateKey, 1);
    let guard = 0;
    while (keys.length < budget && guard < 800) {
      guard += 1;
      if (diffDaysKeys(k, horizon) > 0) break;
      if (days.includes(jalaliDow(keyToDate(k)))) keys.push(k);
      k = addDaysKey(k, 1);
    }
    return keys;
  }

  const dom = rec.dayOfMonth ?? null;
  if (!dom) return keys;
  const start = parseJKey(rootDateKey);
  let jy = start.jy;
  let jm = start.jm;
  let guard = 0;
  while (keys.length < budget && guard < 48) {
    guard += 1;
    jm += 1;
    if (jm > 12) {
      jm = 1;
      jy += 1;
    }
    if (dom > jalaliMonthLength(jy, jm)) continue;
    const key = `${jy}-${String(jm).padStart(2, "0")}-${String(dom).padStart(2, "0")}`;
    if (diffDaysKeys(key, rootDateKey) <= 0) continue;
    if (diffDaysKeys(key, horizon) > 0) break;
    keys.push(key);
  }
  return keys;
}

/** لیست رویدادها — به‌صورت پیش‌فرض لغوشده‌ها حذف می‌شوند (حفظ تاریخچه در دیتابیس) */
export async function listMeetings(
  filter: {
  fromKey?: string;
  toKey?: string;
  ownerId?: string;
  missionId?: string;
  type?: MeetingType;
  status?: MeetingStatus;
  includeCancelled?: boolean;
  },
  viewer?: Viewer,
): Promise<MeetingRecord[]> {
  const dateFilter: Prisma.DateTimeFilter = {};
  if (filter.fromKey) dateFilter.gte = keyToDateUTC(filter.fromKey);
  if (filter.toKey) dateFilter.lte = keyToDateUTC(filter.toKey);

  return prisma.meeting.findMany({
    where: {
      ...(viewer ? meetingVisibility(viewer) : {}),
      ...(Object.keys(dateFilter).length ? { date: dateFilter } : {}),
      ...(filter.ownerId ? { owners: { some: { userId: filter.ownerId } } } : {}),
      ...(filter.missionId ? { missionId: filter.missionId } : {}),
      ...(filter.type ? { type: filter.type } : {}),
      ...(filter.status
        ? { status: filter.status }
        : filter.includeCancelled
          ? {}
          // پیش‌فرض: رویدادهای تنظیم‌شده + انجام‌شده؛ لغوشده فقط با includeCancelled
          : { status: { in: ["scheduled", "done"] as const } }),
    },
    include: meetingInclude,
    orderBy: [{ date: "asc" }, { start: "asc" }],
  });
}

export async function getMeeting(id: string): Promise<MeetingRecord> {
  const m = await prisma.meeting.findUnique({ where: { id }, include: meetingInclude });
  if (!m) throw ApiError.notFound("رویداد یافت نشد");
  return m;
}

/** ساخت رویداد جدید + روابط وابسته در یک تراکنش */
export async function createMeeting(input: CreateMeetingInput, actor: { id: string; userRole: string }) {
  const { date, recurrence, missionId, guests, relatedUnitIds, ...rest } = input;
  const participants = input.participants ?? [];
  const required = input.required ?? [];
  // owners در اسکیمای ثبت با default([]) اختیاری شده — مانند participants/required اینجا نرمال می‌شود
  const ownersIn = input.owners ?? [];
  // قاعدهٔ دسترسی: معاون/مسئول دفتر می‌توانند برای هر کس رویداد ثبت کنند؛ مدیرکل
  // فقط برای خودش. تلاش برای تعیین گردانندهٔ دیگران صریحاً رد می‌شود.
  if (!canManage(actor.userRole)) {
    const others = ownersIn.filter((uid) => uid !== actor.id);
    if (others.length) {
      throw ApiError.forbidden("ثبت رویداد برای دیگران فقط توسط معاون یا مسئول دفتر مجاز است");
    }
    // دعوت مدیران دیگر و جعلِ پاسخ شرکت‌کنندگان برای غیر-دفتری‌ها ممنوع است:
    // پاسخ هر عضو باید خودش از مسیر «پاسخ به دعوت» ثبت کند، نه ثبت‌کننده.
    await assertInviteTargetsAllowed(
      [...participants.map((p) => p.userId), ...required],
      actor.id,
    );
  }
  const owners = canManage(actor.userRole) && ownersIn.length ? ownersIn : [actor.id];
  const safeParticipants = canManage(actor.userRole)
    ? participants
    : participants.map((p) => (p.userId === actor.id ? p : { ...p, status: "pending" as const }));
  // حضور معاون پژوهش همیشه خودکار تأیید است — حتی اگر ثبت‌کننده وضعیت دیگری بفرستد
  const bosses = await bossUserIds();
  // پیوند خودکار به فهرست مرجع مکان‌ها در صورت تطابق نام
  const locationId = await resolveLocationId(rest.location!);
  const units = await validUnitIds(rest.organizerUnitId, rest.hostUnitId, relatedUnitIds);
  const safeGuests = dedupeGuests(guests ?? []);

  // بسط رویداد تکراری — تاریخ‌های نمونه‌های آینده (ریشه خودش نمونهٔ اول است)
  const instanceKeys = recurrence ? recurrenceInstanceDateKeys(date, recurrence) : [];

  const created = await prisma.$transaction(async (tx) => {
    const created = await tx.meeting.create({
      data: {
        ...rest,
        ...(units.organizerUnitId !== undefined ? { organizerUnitId: units.organizerUnitId ?? null } : {}),
        ...(units.hostUnitId !== undefined ? { hostUnitId: units.hostUnitId ?? null } : {}),
        date: keyToDateUTC(date),
        locationId,
        missionId: missionId ?? null,
        status: "scheduled",
        createdById: actor.id,
        owners: { create: owners.map((userId) => ({ userId })) },
        participants: {
          create: safeParticipants.map((p) => participantData(p, bosses)),
        },
        required: { create: required.map((userId) => ({ userId })) },
        guests: { create: guestCreate(safeGuests) },
        ...(units.relatedUnitIds
          ? { relatedUnits: { create: units.relatedUnitIds.map((unitId) => ({ unitId })) } }
          : {}),
        ...(recurrence
          ? {
              recurrence: {
                create: {
                  pattern: recurrence.pattern,
                  daysOfWeek: recurrence.daysOfWeek ?? [],
                  dayOfMonth: recurrence.dayOfMonth ?? null,
                  endDate: recurrence.endDate ? keyToDateUTC(recurrence.endDate) : null,
                  occurrences: recurrence.occurrences ?? null,
                },
              },
            }
          : {}),
      },
      include: meetingInclude,
    });

    // هر نمونه یک رویداد مستقل با چرخهٔ عمر خودش است؛ فقط برای ردگیری به ریشه لینک می‌شود
    for (const k of instanceKeys) {
      await tx.meeting.create({
        data: {
          ...rest,
          ...(units.organizerUnitId !== undefined ? { organizerUnitId: units.organizerUnitId ?? null } : {}),
          ...(units.hostUnitId !== undefined ? { hostUnitId: units.hostUnitId ?? null } : {}),
          date: keyToDateUTC(k),
          locationId,
          missionId: missionId ?? null,
          status: "scheduled",
          createdById: actor.id,
          recurrenceOfId: created.id,
          owners: { create: owners.map((userId) => ({ userId })) },
          participants: {
            create: safeParticipants.map((p) => participantData(p, bosses)),
          },
          required: { create: required.map((userId) => ({ userId })) },
          guests: { create: guestCreate(safeGuests) },
          ...(units.relatedUnitIds
            ? { relatedUnits: { create: units.relatedUnitIds.map((unitId) => ({ unitId })) } }
            : {}),
        },
      });
    }

    return created;
  });

  // یادآور پیامکی خودکار پیش از رویداد (در صورت فعال‌بودن تنظیم دفتر) —
  // خارج از تراکنش اصلی؛ خطای آن هرگز ثبت رویداد را شکست نمی‌دهد.
  void maybeAutoScheduleReminder(created.id);
  for (const k of instanceKeys) {
    const inst = await prisma.meeting.findFirst({
      where: { recurrenceOfId: created.id, date: keyToDateUTC(k) },
      select: { id: true },
    });
    if (inst) void maybeAutoScheduleReminder(inst.id);
  }

  return created;
}

/** ویرایش رویداد — مجموعه‌های وابسته در صورت ارسال جایگزین می‌شوند */
export async function updateMeeting(
  id: string,
  patch: Partial<CreateMeetingInput>,
  actor?: { id: string; userRole: string },
) {
  const existing = await getMeeting(id);
  const {
    date,
    owners,
    participants,
    required,
    recurrence,
    missionId,
    guests,
    relatedUnitIds,
    ...rest
  } = patch;
  // مدیرکل نمی‌تواند با ویرایش، گرداننده/سازنده را به دیگری تغییر دهد (دور زدن قاعدهٔ ایجاد)
  if (actor && !canManage(actor.userRole) && owners) {
    const others = owners.filter((uid) => uid !== actor.id);
    if (others.length) {
      throw ApiError.forbidden("تغییر گردانندهٔ رویداد فقط توسط معاون یا مسئول دفتر مجاز است");
    }
  }
  // همان محدودیت دعوت و جعل پاسخِ ایجاد، در ویرایش هم اعمال می‌شود (بستن مسیر دورزدن)
  let safeParticipants = participants;
  let safeRequired = required;
  if (actor && !canManage(actor.userRole)) {
    if (participants || required) {
      await assertInviteTargetsAllowed(
        [
          ...(participants?.map((p) => p.userId) ?? []),
          ...(required ?? []),
        ],
        actor.id,
      );
    }
    if (participants) {
      safeParticipants = participants.map((p) =>
        p.userId === actor.id ? p : { ...p, status: "pending" as const },
      );
    }
  }
  // اگر نام مکان تغییر کرد، پیوند مرجع هم بازمحاسبه می‌شود
  const locationId = rest.location !== undefined ? await resolveLocationId(rest.location) : undefined;
  // حضور معاون پژوهش همیشه خودکار تأیید است — در ویرایش هم (حتی با جایگزینی فهرست)
  const bosses = await bossUserIds();
  // واحدهای سازمانی — فقط در صورت ارسال فیلد اعتبارسنجی/جایگزین می‌شوند
  let unitPatch: {
    organizerUnitId?: string | null;
    hostUnitId?: string | null;
    relatedUnitIds?: string[];
  } = {};
  if (rest.organizerUnitId !== undefined || rest.hostUnitId !== undefined || relatedUnitIds !== undefined) {
    unitPatch = await validUnitIds(
      rest.organizerUnitId,
      rest.hostUnitId,
      relatedUnitIds,
    );
  }
  const safeGuests = guests !== undefined ? dedupeGuests(guests) : undefined;

  // تنظیمات نهایی تکرار پس از اعمال پچ (پچ یا مقدار موجود)
  const nextRecurrence =
    recurrence !== undefined
      ? recurrence
      : existing.recurrence
        ? {
            pattern: existing.recurrence.pattern,
            daysOfWeek: (existing.recurrence.daysOfWeek as number[]) ?? [],
            dayOfMonth: existing.recurrence.dayOfMonth,
            endDate: existing.recurrence.endDate ? dateUTCToKey(existing.recurrence.endDate) : null,
            occurrences: existing.recurrence.occurrences,
          }
        : null;
  const hadSeries = !!existing.recurrence || !!nextRecurrence;
  // بازتولید نمونه‌ها فقط وقتی ساختار سری عوض شده (تاریخ/الگو/حضور/مهمان/واحدها) —
  // ویرایش‌های متنی (عنوان/مکان/…) فقط به نمونه‌های آیندهٔ تنظیم‌شده «منتشر» می‌شوند
  const structuralChange =
    recurrence !== undefined ||
    date !== undefined ||
    owners !== undefined ||
    safeParticipants !== undefined ||
    safeRequired !== undefined ||
    safeGuests !== undefined ||
    relatedUnitIds !== undefined ||
    rest.organizerUnitId !== undefined ||
    rest.hostUnitId !== undefined;
  const rootDateKey = date ?? dateUTCToKey(existing.date) ?? "";
  const finalOwners = owners ?? existing.owners.map((o) => o.userId);
  const finalParticipants =
    safeParticipants ?? existing.participants.map((p) => ({ userId: p.userId, status: p.status, role: p.role ?? undefined }));
  const finalRequired = safeRequired ?? existing.required.map((r) => r.userId);
  const finalGuests = safeGuests ?? existing.guests.map((g) => ({
    name: g.name,
    position: g.position,
    org: g.org,
    mobile: g.mobile,
    role: g.role,
    contactId: g.contactId,
  }));
  const finalRelatedUnitIds = relatedUnitIds ?? existing.relatedUnits.map((r) => r.unitId);

  return prisma.$transaction(async (tx) => {
    const updated = await tx.meeting.update({
      where: { id },
      data: {
        ...rest,
        ...(unitPatch.organizerUnitId !== undefined ? { organizerUnitId: unitPatch.organizerUnitId ?? null } : {}),
        ...(unitPatch.hostUnitId !== undefined ? { hostUnitId: unitPatch.hostUnitId ?? null } : {}),
        ...(locationId !== undefined ? { locationId } : {}),
        ...(date ? { date: keyToDateUTC(date) } : {}),
        ...(missionId !== undefined ? { missionId: missionId ?? null } : {}),
        ...(owners ? { owners: { deleteMany: {}, create: owners.map((userId) => ({ userId })) } } : {}),
        ...(safeParticipants
          ? {
              participants: {
                deleteMany: {},
                create: safeParticipants.map((p) => participantData(p, bosses)),
              },
            }
          : {}),
        ...(safeRequired ? { required: { deleteMany: {}, create: safeRequired.map((userId: string) => ({ userId: userId })) } } : {}),
        ...(safeGuests !== undefined
          ? { guests: { deleteMany: {}, create: guestCreate(safeGuests) } }
          : {}),
        ...(unitPatch.relatedUnitIds !== undefined
          ? { relatedUnits: { deleteMany: {}, create: unitPatch.relatedUnitIds.map((unitId) => ({ unitId })) } }
          : {}),
        ...(recurrence !== undefined
          ? recurrence
            ? {
                recurrence: {
                  upsert: {
                    create: {
                      pattern: recurrence.pattern,
                      daysOfWeek: recurrence.daysOfWeek ?? [],
                      dayOfMonth: recurrence.dayOfMonth ?? null,
                      endDate: recurrence.endDate ? keyToDateUTC(recurrence.endDate) : null,
                      occurrences: recurrence.occurrences ?? null,
                    },
                    update: {
                      pattern: recurrence.pattern,
                      daysOfWeek: recurrence.daysOfWeek ?? [],
                      dayOfMonth: recurrence.dayOfMonth ?? null,
                      endDate: recurrence.endDate ? keyToDateUTC(recurrence.endDate) : null,
                      occurrences: recurrence.occurrences ?? null,
                    },
                  },
                },
              }
            : existing.recurrence
              ? { recurrence: { delete: true } }
              : {}
          : {}),
      },
      include: meetingInclude,
    });

    if (hadSeries) {
      // ۱) انتشار تغییرات متنی روی نمونه‌های آیندهٔ تنظیم‌شده
      const instanceScalar = {
        ...rest,
        ...(unitPatch.organizerUnitId !== undefined ? { organizerUnitId: unitPatch.organizerUnitId ?? null } : {}),
        ...(unitPatch.hostUnitId !== undefined ? { hostUnitId: unitPatch.hostUnitId ?? null } : {}),
        ...(locationId !== undefined ? { locationId } : {}),
        ...(missionId !== undefined ? { missionId: missionId ?? null } : {}),
      };
      if (Object.keys(instanceScalar).length > 0) {
        await tx.meeting.updateMany({
          where: { recurrenceOfId: id, status: "scheduled" },
          data: instanceScalar,
        });
      }

      // ۲) ساختار سری عوض شده؟ نمونه‌های آیندهٔ تنظیم‌شده حذف و بازتولید می‌شوند
      //    (نمونه‌های «انجام شد»/«انجام نشد» به‌عنوان تاریخچه حفظ می‌مانند)
      if (structuralChange && rootDateKey) {
        await tx.meeting.deleteMany({ where: { recurrenceOfId: id, status: "scheduled" } });
        if (nextRecurrence) {
          for (const k of recurrenceInstanceDateKeys(rootDateKey, nextRecurrence)) {
            await tx.meeting.create({
              data: {
                title: updated.title,
                start: updated.start,
                end: updated.end,
                type: updated.type,
                location: updated.location,
                locationAddress: updated.locationAddress,
                locationNotes: updated.locationNotes,
                agenda: updated.agenda,
                note: updated.note,
                mealEnabled: updated.mealEnabled,
                mealType: updated.mealType,
                mealNotes: updated.mealNotes,
                term: updated.term,
                courseName: updated.courseName,
                className: updated.className,
                sessionNumber: updated.sessionNumber,
                organizerUnitId: updated.organizerUnitId,
                hostUnitId: updated.hostUnitId,
                date: keyToDateUTC(k),
                locationId: updated.locationId,
                missionId: updated.missionId,
                status: "scheduled",
                createdById: updated.createdById,
                recurrenceOfId: id,
                owners: { create: finalOwners.map((userId) => ({ userId })) },
                participants: { create: finalParticipants.map((p) => participantData(p, bosses)) },
                required: { create: finalRequired.map((userId) => ({ userId })) },
                guests: { create: guestCreate(finalGuests) },
                ...(finalRelatedUnitIds.length
                  ? { relatedUnits: { create: finalRelatedUnitIds.map((unitId) => ({ unitId })) } }
                  : {}),
              },
            });
          }
        }
      }
    }

    // تغییر زمان جلسه → یادآوری‌های پیامکی در صف باید با تنظیمات فعلی بازمحاسبه شوند
    if (date !== undefined || rest.start !== undefined) {
      const dateKey2 = date ?? dateUTCToKey(existing.date) ?? "";
      const startMin = rest.start ?? existing.start;
      await reschedulePendingReminders(tx, id, dateKey2, startMin);
    }

    return updated;
  });
}

// ---------------------------------------------------------------------------
// یادآوری پیامکی زمان‌بندی‌شده
// ---------------------------------------------------------------------------

export type ReminderSpec = {
  kind: "hours_24" | "night_before" | "custom_minutes";
  nightHour?: number | null;
  leadMinutes?: number | null;
};

/** زمان دقیق ارسال یادآوری (UTC) بر اساس تنظیم و زمان جلسه */
export function computeReminderSendAt(
  spec: ReminderSpec,
  dateKey: string,
  startMin: number,
): Date {
  const startUtc = meetingStartUTC(dateKey, startMin);
  if (spec.kind === "hours_24") {
    return new Date(startUtc.getTime() - 24 * 60 * 60000);
  }
  if (spec.kind === "night_before") {
    // «شب قبل در ساعت مشخص» — ساعت مشخص به وقت تهران، در ۲۴ ساعت منتهی به جلسه
    const hourMin = spec.nightHour ?? 18 * 60;
    // نیمه‌شب تهرانِ روز جلسه به UTC = startUtc − startMin دقیقه
    const midnightUtcMs = startUtc.getTime() - startMin * 60000;
    const sendUtc = midnightUtcMs - 24 * 60 * 60000 + hourMin * 60000;
    // هرگز بعد از شروع جلسه ارسال نشود
    return new Date(Math.min(sendUtc, startUtc.getTime() - 60 * 60000));
  }
  const lead = Math.max(0, spec.leadMinutes ?? 60);
  return new Date(startUtc.getTime() - lead * 60000);
}

/** بازمحاسبهٔ sendAt یادآوری‌های در صف پس از تغییر زمان جلسه */
async function reschedulePendingReminders(
  tx: Prisma.TransactionClient,
  meetingId: string,
  dateKey: string,
  startMin: number,
): Promise<void> {
  const pending = await tx.smsReminder.findMany({
    where: { meetingId, status: "pending" },
    select: { id: true, kind: true, nightHour: true, leadMinutes: true },
  });
  for (const r of pending) {
    await tx.smsReminder.update({
      where: { id: r.id },
      data: { sendAt: computeReminderSendAt(r, dateKey, startMin) },
    });
  }
}

// ---------------------------------------------------------------------------
// لغو و حذف فیزیکی
// ---------------------------------------------------------------------------

/** لغو رویداد — حفظ رکورد با وضعیت «لغوشده»؛ صف پیامک/یادآوری متوقف می‌شود */
export async function cancelMeeting(id: string, reason?: string) {
  const current = await getMeeting(id);
  if (current.status === "cancelled") throw ApiError.conflict("این رویداد قبلاً لغو شده است");

  const cancelled = await prisma.$transaction(async (tx) => {
    const updated = await tx.meeting.update({
      where: { id },
      data: {
        status: "cancelled",
        cancelledAt: new Date(),
        cancelReason: reason?.trim() ? reason.trim() : null,
      },
      include: meetingInclude,
    });

    // توقف یادآوری‌های در صف و پیامک‌های زمان‌بندی‌شدهٔ ارسال‌نشده
    await tx.smsReminder.updateMany({
      where: { meetingId: id, status: "pending" },
      data: { status: "cancelled" },
    });
    await tx.smsMessage.updateMany({
      where: { meetingId: id, status: "queued" },
      data: { status: "cancelled" },
    });

    return updated;
  });

  // لغو ریشهٔ یک سری تکراری → همهٔ نمونه‌های آیندهٔ تنظیم‌شده هم لغو می‌شوند
  // (نمونه‌های «انجام شد»/«انجام نشد» به‌عنوان تاریخچه دست‌نخورده می‌مانند)
  if (current.recurrence) {
    await prisma.meeting.updateMany({
      where: { recurrenceOfId: id, status: "scheduled" },
      data: {
        status: "cancelled",
        cancelledAt: new Date(),
        cancelReason: reason?.trim() ? `لغو سری: ${reason.trim()}` : "لغو رویداد ریشهٔ سری تکراری",
      },
    });
    // صف یادآوری نمونه‌های لغوشده هم متوقف می‌شود
    await prisma.smsReminder.updateMany({
      where: { meeting: { recurrenceOfId: id }, status: "pending" },
      data: { status: "cancelled" },
    });
  }

  return cancelled;
}

/**
 * حذف فیزیکی و دائمی رویداد از پایگاه داده — فقط معاون/مسئول دفتر.
 *
 * تصمیم شفاف نگهداشت داده:
 *  • رکوردهای پیامک ارسال‌شده به‌عنوان سابقهٔ مالی/حسابرسی سازمانی «حفظ» می‌شوند
 *    (پیوندشان با SetNull باز می‌شود و عنوان رویداد در خود رکورد snapshot شده است).
 *  • یادآوری‌های در صف و پیامک‌های ارسال‌نشده «لغو» می‌شوند.
 *  • مهمانان، شرکت‌کنندگان و واحدهای مرتبط همراه جلسه حذف می‌شوند.
 *  • برای سری تکراری، نمونه‌های آیندهٔ تنظیم‌شده هم حذف می‌شوند (تاریخچه می‌ماند).
 */
export async function purgeMeeting(id: string, confirmTitle: string): Promise<{ deleted: true; title: string }> {
  const current = await getMeeting(id);
  if (current.title.trim() !== confirmTitle.trim()) {
    throw ApiError.badRequest("عنوان واردشده با عنوان رویداد یکسان نیست");
  }

  await prisma.$transaction(async (tx) => {
    // توقف صف‌ها قبل از حذف
    await tx.smsReminder.updateMany({
      where: { meetingId: id, status: "pending" },
      data: { status: "cancelled" },
    });
    await tx.smsMessage.updateMany({
      where: { meetingId: id, status: "queued" },
      data: { status: "cancelled" },
    });
    await tx.meeting.delete({ where: { id } });
  });

  return { deleted: true, title: current.title };
}

/** ثبت «انجام شد» — جلسه برگزار و تمام شده است (تاریخچه حفظ می‌شود) */
export async function markMeetingDone(id: string) {
  const current = await getMeeting(id);
  if (current.status === "done") throw ApiError.conflict("این رویداد قبلاً «انجام شد» ثبت شده است");

  return prisma.meeting.update({
    where: { id },
    data: { status: "done", cancelledAt: null, cancelReason: null },
    include: meetingInclude,
  });
}

/** احیای رویداد — بازگردانی رویدادٔ لغوشده یا انجام‌شده به حالت تنظیم‌شده */
export async function restoreMeeting(id: string) {
  const current = await getMeeting(id);
  if (current.status === "scheduled") throw ApiError.badRequest("این رویداد از قبل فعال است");

  return prisma.meeting.update({
    where: { id },
    data: { status: "scheduled", cancelledAt: null, cancelReason: null },
    include: meetingInclude,
  });
}

/** پاسخ شرکت‌کننده به دعوت (حاضر / عذرخواهی) */
export async function respondToInvite(
  meetingId: string,
  userId: string,
  status: ParticipantStatus,
) {
  const participant = await prisma.participant.findUnique({
    where: { meetingId_userId: { meetingId, userId } },
  });
  if (!participant) throw ApiError.notFound("شما در فهرست شرکت‌کنندگان این رویداد نیستید");

  // معاون پژوهش (boss) نیازی به پاسخ ندارد — هر پاسخی برایش «تأیید» ثبت می‌شود
  const actor = await prisma.user.findUnique({
    where: { id: userId },
    select: { userRole: true },
  });
  const effective: ParticipantStatus =
    actor?.userRole === "boss" ? "accepted" : status;

  await prisma.participant.update({
    where: { meetingId_userId: { meetingId, userId } },
    data: { status: effective, respondedAt: new Date() },
  });

  return getMeeting(meetingId);
}

/** ثبت یادآوری ارسال‌شده — هر روز برای هر نوع یادآوری یک‌بار */
export async function markReminderDispatched(
  meetingId: string,
  kind: "pre_15_minutes" | "start",
  dateKey = todayKey(),
) {
  await prisma.reminderDispatch.upsert({
    where: { meetingId_kind_date: { meetingId, kind, date: keyToDateUTC(dateKey) } },
    create: { meetingId, kind, date: keyToDateUTC(dateKey) },
    update: {},
  });
}
