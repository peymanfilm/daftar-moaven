// GET  /api/contacts — فهرست/جست‌وجوی دفترچهٔ مخاطبین
// POST /api/contacts — افزودن مخاطب

import { handler, ok, parseBody, parseQuery } from "@/server/http";
import { contactCreateSchema, contactListQuerySchema } from "@/server/validators";
import { requireUser } from "@/server/auth";
import { assertPermission } from "@/server/access";
import { createContact, listContacts } from "@/server/services/contacts";
import { serializeContact } from "@/server/serializers";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const GET = handler(async (req: Request) => {
  const user = await requireUser();
  await assertPermission(user, "contacts.read");
  const { q } = parseQuery(req, contactListQuerySchema);
  const contacts = await listContacts(q);
  return ok({ contacts: contacts.map(serializeContact) });
});

export const POST = handler(async (req: Request) => {
  const user = await requireUser();
  await assertPermission(user, "contacts.write");
  const input = await parseBody(req, contactCreateSchema);
  const contact = await createContact(input, user.id);
  return ok({ contact: serializeContact(contact) }, 201);
});
