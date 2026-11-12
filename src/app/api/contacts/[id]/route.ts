// PATCH  /api/contacts/:id — ویرایش مخاطب
// DELETE /api/contacts/:id — حذف مخاطب از دفترچه (سابقهٔ جلسات حفظ می‌شود)
//
// مجوز ویرایش/حذف: معاون/مسئول دفتر یا ثبت‌کنندهٔ همان مخاطب

import { handler, ok, parseBody } from "@/server/http";
import { contactUpdateSchema } from "@/server/validators";
import { requireUser } from "@/server/auth";
import { assertPermission } from "@/server/access";
import { deleteContact, updateContact } from "@/server/services/contacts";
import { isOffice } from "@/server/scope";
import { prisma } from "@/lib/db";
import { serializeContact } from "@/server/serializers";
import { ApiError } from "@/server/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }> };

async function assertCanModify(id: string, userId: string, userRole: string) {
  if (isOffice(userRole)) return;
  const contact = await prisma.contact.findUnique({ where: { id }, select: { createdById: true } });
  if (!contact) throw ApiError.notFound("مخاطب یافت نشد");
  if (contact.createdById !== userId) {
    throw ApiError.forbidden("ویرایش/حذف مخاطب فقط توسط ثبت‌کننده یا دفتر مجاز است");
  }
}

export const PATCH = handler(async (req: Request, { params }: Params) => {
  const user = await requireUser();
  await assertPermission(user, "contacts.write");
  const { id } = await params;
  await assertCanModify(id, user.id, user.userRole);
  const patch = await parseBody(req, contactUpdateSchema);
  const contact = await updateContact(id, patch);
  return ok({ contact: serializeContact(contact) });
});

export const DELETE = handler(async (_req: Request, { params }: Params) => {
  const user = await requireUser();
  await assertPermission(user, "contacts.write");
  const { id } = await params;
  await assertCanModify(id, user.id, user.userRole);
  return ok(await deleteContact(id));
});
