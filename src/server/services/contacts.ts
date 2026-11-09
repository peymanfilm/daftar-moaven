// دفترچهٔ مخاطبین سازمانی — CRUD، جست‌وجو و ورود گروهی (CSV/vCard/گوگل)
//
// مخاطبین در فضای سازمانی مشترک ذخیره می‌شوند و در وب و موبایل (دستگاه‌های
// مختلف همان کاربران مجاز) در دسترس‌اند. حذف مخاطب از دفترچه، سابقهٔ حضور
// او در جلسات قبلی را نمی‌شکند (EventGuest یک snapshot مستقل است).

import { prisma } from "@/lib/db";
import { ApiError } from "../http";
import type { ContactInput } from "../validators";
import { normalizeMobile } from "../sms";

/** نرمال‌سازی نام برای مقایسه — حذف فاصله‌های اضافی و یکسان‌سازی ی/ک عربی */
function normName(name: string): string {
  return name
    .trim()
    .replace(/\u200c/g, " ")
    .replace(/ي/g, "ی")
    .replace(/ك/g, "ک")
    .replace(/\s+/g, " ")
    .toLowerCase();
}

/** فهرست مخاطبین با جست‌وجو (نام، شماره، سمت، سازمان) */
export async function listContacts(q?: string) {
  const query = q?.trim();
  if (!query) {
    return prisma.contact.findMany({ orderBy: [{ name: "asc" }], take: 1000 });
  }
  // جست‌وجو روی شماره با شکل نرمال انجام می‌شود تا ۰۹۱۲ و ۹۱۲ یکی دیده شوند
  const digits = query.replace(/[^\d+]/g, "");
  return prisma.contact.findMany({
    where: {
      OR: [
        { name: { contains: query, mode: "insensitive" } },
        { position: { contains: query, mode: "insensitive" } },
        { org: { contains: query, mode: "insensitive" } },
        ...(digits.length >= 3 ? [{ mobile: { contains: digits } }] : []),
      ],
    },
    orderBy: [{ name: "asc" }],
    take: 1000,
  });
}

export async function createContact(input: ContactInput, actorId: string) {
  const mobile = normalizeMobile(input.mobile);
  return prisma.contact.create({
    data: {
      name: input.name.trim(),
      mobile,
      position: input.position?.trim() || null,
      org: input.org?.trim() || null,
      notes: input.notes?.trim() || null,
      createdById: actorId,
    },
  });
}

export async function updateContact(id: string, patch: Partial<ContactInput>) {
  const existing = await prisma.contact.findUnique({ where: { id } });
  if (!existing) throw ApiError.notFound("مخاطب یافت نشد");
  return prisma.contact.update({
    where: { id },
    data: {
      ...(patch.name !== undefined ? { name: patch.name.trim() } : {}),
      ...(patch.mobile !== undefined ? { mobile: normalizeMobile(patch.mobile) } : {}),
      ...(patch.position !== undefined ? { position: patch.position?.trim() || null } : {}),
      ...(patch.org !== undefined ? { org: patch.org?.trim() || null } : {}),
      ...(patch.notes !== undefined ? { notes: patch.notes?.trim() || null } : {}),
    },
  });
}

/**
 * حذف مخاطب از دفترچه — سابقهٔ جلسات قبلی او حفظ می‌شود
 * (EventGuestSnapshot‌ها مستقل‌اند و contactId آن‌ها رشتهٔ بدون FK است)
 */
export async function deleteContact(id: string) {
  const existing = await prisma.contact.findUnique({ where: { id } });
  if (!existing) throw ApiError.notFound("مخاطب یافت نشد");
  await prisma.contact.delete({ where: { id } });
  return { deleted: true };
}

export interface ImportPreviewItem {
  name: string;
  mobile: string | null;
  position: string | null;
  org: string | null;
  notes: string | null;
  /** ردیف تکراری موجود در دفترچه؟ (نام+شماره یا شمارهٔ یکسان) */
  duplicateOf?: string | null;
}

/** پیش‌نمایش ورود گروهی — شناسایی تکراری‌ها بدون تغییر داده */
export async function previewImport(items: ContactInput[]): Promise<{ items: ImportPreviewItem[] }> {
  const existing = await prisma.contact.findMany({
    select: { id: true, name: true, mobile: true },
  });
  const byPhone = new Map<string, string>();
  const byNamePhone = new Set<string>();
  for (const c of existing) {
    if (c.mobile) byPhone.set(c.mobile, c.name);
    byNamePhone.add(`${normName(c.name)}::${c.mobile ?? ""}`);
  }

  const out: ImportPreviewItem[] = [];
  for (const raw of items) {
    const name = raw.name.trim();
    if (!name) continue;
    const mobile = normalizeMobile(raw.mobile);
    let duplicateOf: string | null = null;
    if (mobile && byPhone.has(mobile)) duplicateOf = byPhone.get(mobile) ?? null;
    else if (byNamePhone.has(`${normName(name)}::${mobile ?? ""}`)) duplicateOf = name;
    out.push({
      name,
      mobile,
      position: raw.position?.trim() || null,
      org: raw.org?.trim() || null,
      notes: raw.notes?.trim() || null,
      duplicateOf,
    });
  }
  return { items: out };
}

/**
 * ثبت نهایی ورود گروهی — فقط موارد انتخاب‌شده؛ رفتار تکراری‌ها شفاف است:
 *  • skipDuplicates=true  → تکراری‌ها رد می‌شوند (پیش‌فرض)
 *  • skipDuplicates=false → اطلاعات مخاطب موجود با دادهٔ جدید جایگزین می‌شود
 * هیچ ادغام پنهانی انجام نمی‌شود.
 */
export async function commitImport(
  items: (ContactInput & { selected?: boolean })[],
  actorId: string,
  opts: { skipDuplicates?: boolean } = {},
): Promise<{ created: number; updated: number; skipped: number }> {
  const skip = opts.skipDuplicates ?? true;
  const { items: preview } = await previewImport(items);

  let created = 0;
  let updated = 0;
  let skipped = 0;

  for (const item of preview) {
    const original = items.find(
      (i) => i.name.trim() === item.name && normalizeMobile(i.mobile) === item.mobile,
    );
    if (original?.selected === false) {
      skipped += 1;
      continue;
    }
    if (item.duplicateOf) {
      if (skip) {
        skipped += 1;
        continue;
      }
      const existing = await prisma.contact.findFirst({
        where: item.mobile ? { mobile: item.mobile } : { name: item.name },
        select: { id: true },
      });
      if (existing) {
        await prisma.contact.update({
          where: { id: existing.id },
          data: {
            name: item.name,
            mobile: item.mobile,
            position: item.position,
            org: item.org,
            notes: item.notes,
          },
        });
        updated += 1;
        continue;
      }
    }
    await prisma.contact.create({
      data: {
        name: item.name,
        mobile: item.mobile,
        position: item.position,
        org: item.org,
        notes: item.notes,
        createdById: actorId,
      },
    });
    created += 1;
  }

  return { created, updated, skipped };
}
