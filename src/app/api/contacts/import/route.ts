// POST /api/contacts/import — ورود گروهی مخاطبین (CSV/vCard/گوگل)
//
// حالت preview: فقط تحلیل و شناسایی تکراری‌ها (بدون تغییر داده)
// حالت commit: ثبت نهایی فقط اقلام انتخاب‌شده؛ رفتار تکراری شفاف (رد یا جایگزینی)

import { handler, ok, parseBody } from "@/server/http";
import { contactCreateSchema, contactImportSchema } from "@/server/validators";
import { requireUser } from "@/server/auth";
import { commitImport, previewImport } from "@/server/services/contacts";
import { z } from "zod";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const importBodySchema = z.discriminatedUnion("mode", [
  z.object({
    mode: z.literal("preview"),
    items: contactImportSchema.shape.items,
  }),
  z.object({
    mode: z.literal("commit"),
    items: z
      .array(contactCreateSchema.extend({ selected: z.boolean().optional() }))
      .min(1)
      .max(500),
    skipDuplicates: z.boolean().optional(),
  }),
]);

export const POST = handler(async (req: Request) => {
  const user = await requireUser();
  const body = await parseBody(req, importBodySchema);

  if (body.mode === "preview") {
    return ok(await previewImport(body.items));
  }

  const result = await commitImport(body.items, user.id, { skipDuplicates: body.skipDuplicates });
  return ok(result);
});
