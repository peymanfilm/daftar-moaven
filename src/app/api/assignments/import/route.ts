// POST /api/assignments/import — ورود انبوه تکالیف از ردیف‌های قالب اکسل (هر ۴ نوع سند)
//
// ورودی: ردیف‌هایی با کلیدهای استاندارد قالب (src/lib/assignment-import → IMPORT_COLS)
// هر ردیف با همان منطق پیش‌نمایش کلاینت (buildRowPayload) اعتبارسنجی و با همان مسیر
// createAssignment فرم «تکلیف جدید» ثبت می‌شود — ابلاغ به مجریان، رویداد created و
// پیگیری، همه مثل ثبت دستی. ستون «نوع تکلیف» نوع سند را تعیین می‌کند (خالی = مصوبه،
// سازگاری با قالب قدیمی). پاسخ: نتیجهٔ ردیف‌به‌ردیف تا کاربر ببیند کدام‌ها ثبت شدند.

import { z } from "zod";
import { ApiError, handler, ok, parseBody } from "@/server/http";
import { requireUser } from "@/server/auth";
import { assertPermission } from "@/server/access";
import { listUsers } from "@/server/services/users";
import { createAssignment } from "@/server/services/assignments";
import { IMPORT_COLS, buildRowPayload } from "@/lib/assignment-import";
import type { ImportRow, ImportRowKey } from "@/lib/assignment-import";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const IMPORT_ROW_KEYS = Object.keys(IMPORT_COLS) as ImportRowKey[];

const importSchema = z.object({
  rows: z
    .array(z.record(z.string(), z.string().max(6000).nullish()))
    .min(1, "ردیفی برای ثبت ارسال نشده است")
    .max(200, "هر بار حداکثر ۲۰۰ مصوبه قابل ورود است"),
});

export const POST = handler(async (req: Request) => {
  // ورود انبوه = ایجاد تکلیف — همان مجوز فرم دستی
  const user = await requireUser();
  await assertPermission(user, "assignments.create");
  const body = await parseBody(req, importSchema);

  // فقط ستون‌های قالب پذیرفته می‌شوند — کلیدهای ناشناخته حذف
  const rows: ImportRow[] = body.rows.map((raw) => {
    const row: ImportRow = {};
    for (const k of IMPORT_ROW_KEYS) {
      const v = raw[k];
      if (typeof v === "string") row[k] = v;
    }
    return row;
  });

  // فقط کاربران فعال — مبنای تطبیق نام مجریان/رونوشت (سرور منبع حقیقت است)
  const users = await listUsers();

  const results: { index: number; ok: boolean; title?: string; errors?: string[] }[] = [];
  let created = 0;
  for (let i = 0; i < rows.length; i++) {
    const built = buildRowPayload(rows[i], users);
    if (!built.ok || !built.payload) {
      results.push({ index: i, ok: false, errors: built.errors });
      continue;
    }
    try {
      const a = await createAssignment(built.payload, user.id);
      created++;
      results.push({ index: i, ok: true, title: a.title });
    } catch (e) {
      const msg =
        e instanceof ApiError ? e.message : e instanceof Error ? e.message : "ثبت ناموفق بود";
      results.push({ index: i, ok: false, errors: [msg] });
    }
  }

  const failed = results.length - created;
  return ok({ results, created, failed }, created > 0 ? 201 : 200);
});
