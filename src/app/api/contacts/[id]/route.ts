// PATCH  /api/contacts/:id — ویرایش مخاطب
// DELETE /api/contacts/:id — حذف مخاطب از دفترچه (سابقهٔ جلسات حفظ می‌شود)
//
// مجوز ویرایش/حذف: معاون/مسئول دفتر یا ثبت‌کنندهٔ همان مخاطب

import { handler, ok, parseBody, ApiError } from "@/server/http";
import { contactUpdateSchema } from "@/server/validators";
import { requireUser } from "@/server/auth";
import { assertPermission, hasFullDomain } from "@/server/access";
import { deleteContact, updateContact } from "@/server/services/contacts";
import { prisma } from "@/lib/db";
import { serializeContact } from "@/server/serializers";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }> };

async function assertCanModify(id: string, user: { id: string; userRole: string }) {
  // دارندهٔ contacts.write با دامنهٔ کامل (دفتر، یا نقش/کاربری که کاتالوگ برایش
  // دامنه‌ای تعریف نکرده و مجوز با قاعدهٔ fallback کامل شده) همهٔ مخاطبین را
  // می‌تواند ویرایش کند؛ بقیه فقط مخاطبِ ثبت‌شدهٔ خودشان را.
  if (await hasFullDomain(user, "contacts.write")) return;
  const contact = await prisma.contact.findUnique({ where: { id }, select: { createdById: true } });
  if (!contact) throw ApiError.notFound("مخاطب یافت نشد");
  if (contact.createdById !== user.id) {
    throw ApiError.forbidden("ویرایش/حذف مخاطب فقط توسط ثبت‌کننده یا دفتر مجاز است");
  }
}

export const PATCH = handler(async (req: Request, { params }: Params) => {
  const user = await requireUser();
  await assertPermission(user, "contacts.write");
  const { id } = await params;
  await assertCanModify(id, user);
  const patch = await parseBody(req, contactUpdateSchema);
  const contact = await updateContact(id, patch);
  return ok({ contact: serializeContact(contact) });
});

export const DELETE = handler(async (_req: Request, { params }: Params) => {
  const user = await requireUser();
  await assertPermission(user, "contacts.write");
  const { id } = await params;
  await assertCanModify(id, user);
  return ok(await deleteContact(id));
});
