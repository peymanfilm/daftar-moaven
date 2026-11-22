// ارسال پیامک دعوت و ابطال رویداد — از meeting-sms.ts جدا شده (طرح تقسیم، ردیف ۲۳)
import { prisma } from "@/lib/db";
import { ApiError } from "../../http";
import { getSmsMode, isValidMobile, normalizeMobile, sendSms } from "../../sms";
import { buildCancelMessage, buildInviteMessage } from "@/lib/sms-templates";
import { dateUTCToKey } from "../../date";

const DUPLICATE_WINDOW_MIN = 30;

interface Recipient {
  key: string;
  name: string;
  phone: string;
}

/** گیرندگان پیامک یک جلسه از بین شرکت‌کنندگان داخلی و مهمانان — با شمارهٔ معتبر */
export async function resolveRecipients(
  meetingId: string,
  selection: { userIds?: string[]; guestIds?: string[] },
): Promise<{ withPhone: Recipient[]; noPhone: { name: string }[]; invalid: { name: string; phone: string }[] }> {
  const withPhone: Recipient[] = [];
  const noPhone: { name: string }[] = [];
  const invalid: { name: string; phone: string }[] = [];
  const seen = new Set<string>();

  // هر دو فیلد غایب باشند یعنی «همهٔ دعوت‌شدگان» (لغو/یادآوری)؛
  // اگر حداقل یکی ارسال شده باشد، فقط انتخاب‌شده‌ها گیرنده‌اند.
  const explicit = selection.userIds !== undefined || selection.guestIds !== undefined;

  const pushUser = (u: { id: string; name: string; phone: string }) => {
    const phone = normalizeMobile(u.phone);
    if (!phone) noPhone.push({ name: u.name });
    else if (!isValidMobile(phone)) invalid.push({ name: u.name, phone: u.phone });
    else if (!seen.has(phone)) {
      seen.add(phone);
      withPhone.push({ key: `u:${u.id}`, name: u.name, phone });
    }
  };
  const pushGuest = (g: { id: string; name: string; mobile: string | null }) => {
    const phone = normalizeMobile(g.mobile);
    if (!phone) noPhone.push({ name: g.name });
    else if (!isValidMobile(phone)) invalid.push({ name: g.name, phone: g.mobile ?? "" });
    else if (!seen.has(phone)) {
      seen.add(phone);
      withPhone.push({ key: `g:${g.id}`, name: g.name, phone });
    }
  };

  if (selection.userIds?.length) {
    const users = await prisma.user.findMany({
      where: {
        id: { in: selection.userIds },
        // فقط دعوت‌شدگان همین جلسه — سامانه ابزار ارسال پیامک آزاد نیست
        participations: { some: { meetingId } },
      },
      select: { id: true, name: true, phone: true },
    });
    users.forEach(pushUser);
  } else if (!explicit) {
    const users = await prisma.user.findMany({
      where: { participations: { some: { meetingId } } },
      select: { id: true, name: true, phone: true },
    });
    users.forEach(pushUser);
  }

  if (selection.guestIds?.length) {
    const guests = await prisma.eventGuest.findMany({
      where: { id: { in: selection.guestIds }, meetingId },
      select: { id: true, name: true, mobile: true },
    });
    guests.forEach(pushGuest);
  } else if (!explicit) {
    const guests = await prisma.eventGuest.findMany({
      where: { meetingId },
      select: { id: true, name: true, mobile: true },
    });
    guests.forEach(pushGuest);
  }

  return { withPhone, noPhone, invalid };
}

export function meetingInfo(m: {
  title: string;
  date: Date;
  start: number;
  location: string;
  locationAddress: string | null;
}) {
  return {
    title: m.title,
    // کلید شمسی استاندارد پروژه — همان قرارداد نمایش همهٔ صفحات
    dateKey: dateUTCToKey(m.date) ?? "",
    start: m.start,
    location: m.location,
    locationAddress: m.locationAddress,
  };
}

/** ارسال دعوت‌نامهٔ پیامکی — نتیجهٔ هر گیرنده ثبت می‌شود */
export async function sendMeetingInvites(
  meetingId: string,
  input: { userIds?: string[]; guestIds?: string[]; message?: string; resend?: boolean },
  actorId: string,
) {
  const meeting = await prisma.meeting.findUnique({ where: { id: meetingId } });
  if (!meeting) throw ApiError.notFound("رویداد یافت نشد");

  const { withPhone, noPhone, invalid } = await resolveRecipients(meetingId, input);
  const message = input.message?.trim() || buildInviteMessage(meetingInfo(meeting));
  const deviceMode = (await getSmsMode()) === "device";

  const results: { id: string; name: string; phone: string; status: string; error?: string }[] = [];
  let duplicates = 0;

  const windowStart = new Date(Date.now() - DUPLICATE_WINDOW_MIN * 60000);
  for (const r of withPhone) {
    if (!input.resend) {
      const recent = await prisma.smsMessage.findFirst({
        where: {
          meetingId,
          phone: r.phone,
          kind: "invite",
          status: { in: ["queued", "submitted", "sent", "delivered"] },
          createdAt: { gte: windowStart },
        },
        select: { id: true },
      });
      if (recent) {
        duplicates += 1;
        results.push({ id: recent.id, name: r.name, phone: r.phone, status: "duplicate" });
        continue;
      }
    }

    const record = await prisma.smsMessage.create({
      data: {
        meetingId,
        meetingTitle: meeting.title,
        phone: r.phone,
        message,
        kind: "invite",
        status: "queued",
        createdById: actorId,
      },
    });

    if (deviceMode) {
      // پل دستگاه: پیام در صف می‌ماند تا گوشی متصل بردارد و با سیم‌کارت شخصی بفرستد —
      // وضعیت با گزارش دستگاه به‌روز می‌شود؛ هیچ موفقیتی اینجا جعل نمی‌شود
      results.push({ id: record.id, name: r.name, phone: r.phone, status: "queued" });
      continue;
    }

    const result = await sendSms(r.phone, message);
    const updated = await prisma.smsMessage.update({
      where: { id: record.id },
      data: result.ok
        ? {
            status: result.providerMessageId ? "sent" : "submitted",
            providerMessageId: result.providerMessageId ?? null,
            sentAt: new Date(),
          }
        : { status: "failed", error: result.error ?? "خطای نامشخص" },
    });

    results.push({
      id: record.id,
      name: r.name,
      phone: r.phone,
      status: updated.status,
      error: updated.error ?? undefined,
    });
  }

  return {
    message,
    results,
    noPhone,
    invalid,
    duplicates,
    queuedCount: results.filter((r) => r.status === "queued").length,
    sentCount: results.filter((r) => r.status === "sent" || r.status === "submitted").length,
    failedCount: results.filter((r) => r.status === "failed").length,
  };
}

/** اطلاع‌رسانی پیامکی لغو جلسه — فقط پس از تأیید و پیش‌نمایش کاربر */
export async function sendCancelNotice(
  meetingId: string,
  input: { includeReason?: boolean; message?: string; resend?: boolean },
  actorId: string,
) {
  const meeting = await prisma.meeting.findUnique({ where: { id: meetingId } });
  if (!meeting) throw ApiError.notFound("رویداد یافت نشد");
  if (meeting.status !== "cancelled") {
    throw ApiError.badRequest("ابتدا رویداد را لغو کنید، سپس اطلاع‌رسانی انجام شود");
  }

  // همهٔ دعوت‌شدگان دارای شمارهٔ معتبر
  const { withPhone, noPhone, invalid } = await resolveRecipients(meetingId, {});
  const message =
    input.message?.trim() ||
    buildCancelMessage(meetingInfo(meeting), {
      reason: meeting.cancelReason,
      includeReason: input.includeReason ?? true,
    });

  const results: { id: string; name: string; phone: string; status: string; error?: string }[] = [];
  let duplicates = 0;
  const windowStart = new Date(Date.now() - DUPLICATE_WINDOW_MIN * 60000);
  const deviceMode = (await getSmsMode()) === "device";

  for (const r of withPhone) {
    if (!input.resend) {
      const recent = await prisma.smsMessage.findFirst({
        where: {
          meetingId,
          phone: r.phone,
          kind: "cancel",
          status: { in: ["queued", "submitted", "sent", "delivered"] },
          createdAt: { gte: windowStart },
        },
        select: { id: true },
      });
      if (recent) {
        duplicates += 1;
        results.push({ id: recent.id, name: r.name, phone: r.phone, status: "duplicate" });
        continue;
      }
    }

    const record = await prisma.smsMessage.create({
      data: {
        meetingId,
        meetingTitle: meeting.title,
        phone: r.phone,
        message,
        kind: "cancel",
        status: "queued",
        createdById: actorId,
      },
    });

    if (deviceMode) {
      results.push({ id: record.id, name: r.name, phone: r.phone, status: "queued" });
      continue;
    }

    const result = await sendSms(r.phone, message);
    const updated = await prisma.smsMessage.update({
      where: { id: record.id },
      data: result.ok
        ? {
            status: result.providerMessageId ? "sent" : "submitted",
            providerMessageId: result.providerMessageId ?? null,
            sentAt: new Date(),
          }
        : { status: "failed", error: result.error ?? "خطای نامشخص" },
    });

    results.push({
      id: record.id,
      name: r.name,
      phone: r.phone,
      status: updated.status,
      error: updated.error ?? undefined,
    });
  }

  return {
    message,
    results,
    noPhone,
    invalid,
    duplicates,
    queuedCount: results.filter((r) => r.status === "queued").length,
    sentCount: results.filter((r) => r.status === "sent" || r.status === "submitted").length,
    failedCount: results.filter((r) => r.status === "failed").length,
  };
}

/** فهرست گیرندگان دارای شماره برای پیش‌نمایش دعوت/لغو */
