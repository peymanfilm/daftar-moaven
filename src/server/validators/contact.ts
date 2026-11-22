// ---------------- مخاطبین (دفترچهٔ سازمانی) ----------------

import { z } from "zod";
import { mobileString } from "./common";

export const contactCreateSchema = z.object({
  name: z.string().trim().min(1, "نام مخاطب الزامی است").max(120),
  mobile: mobileString,
  position: z.string().trim().max(120).nullish(),
  org: z.string().trim().max(160).nullish(),
  notes: z.string().max(500).nullish(),
});
export type ContactInput = z.infer<typeof contactCreateSchema>;

export const contactUpdateSchema = contactCreateSchema.partial();

export const contactImportSchema = z.object({
  items: z.array(contactCreateSchema).min(1, "فهرست مخاطبین خالی است").max(500),
});

export const contactListQuerySchema = z.object({
  q: z.string().max(120).optional(),
});
