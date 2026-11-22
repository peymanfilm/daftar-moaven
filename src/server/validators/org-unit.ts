// ---------------- واحدهای سازمانی ----------------

import { z } from "zod";

export const orgUnitCreateSchema = z.object({
  name: z.string().trim().min(2, "نام واحد را وارد کنید").max(160),
});
