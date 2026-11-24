// POST /api/assignments/council-session — ثبت دسته‌ای مصوبات یک جلسهٔ شورا
//
// فرم جدید «ثبت مصوبات جلسه» (وب و موبایل): عنوان جلسه و تاریخ برگزاری یک‌بار
// انتخاب می‌شود و تک‌تک مصوبات در همان فرم وارد و در انتها با یک دکمه ثبت می‌شوند.
// هر مصوبه با همان مسیر createAssignment (اعتبارسنجی تکی، ابلاغ به کارتابل، رویداد
// created، پیگیری) ثبت می‌شود؛ اما همهٔ مصوبات داخل یک تراکنش اتمیک — یا همه
// ثبت می‌شوند یا هیچ‌کدام. ساعت مهلت و درجه اهمیت در این فرم حذف شده‌اند:
// deadlineMin پیش‌فرض ۱۲:۰۰ (مثل ورود اکسل) و importance «عادی» ثبت می‌شود.
// شمارهٔ مصوبه به‌ترتیب ورود به‌صورت ارقام فارسی (۱، ۲، …) ثبت می‌شود.

import { z } from "zod";
import { ApiError, handler, ok, parseBody } from "@/server/http";
import { dateKey, id, ids } from "@/server/validators/common";
import { createAssignmentSchema } from "@/server/validators";
import type { CreateAssignmentInput } from "@/server/validators";
import { createAssignment } from "@/server/services/assignments";
import { requireUser } from "@/server/auth";
import { assertPermission } from "@/server/access";
import { prisma } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const toFaDigits = (v: string | number) =>
  String(v).replace(/\d/g, (d) => "۰۱۲۳۴۵۶۷۸۹"[Number(d)]);

const councilSessionSchema = z.object({
  /** عنوان جلسه — همان council.authority/context برای همهٔ مصوبات جلسه */
  sessionTitle: z.string().trim().min(2, "عنوان جلسه را وارد کنید").max(200),
  /** تاریخ برگزاری جلسه — هم‌زمان تاریخ سند و adoptedDateKey همهٔ مصوبات */
  sessionDateKey: dateKey,
  resolutions: z
    .array(
      z.object({
        /** موضوع مصوبه — عنوان تکلیف در کارتابل و فهرست‌ها */
        subject: z.string().trim().min(2, "موضوع مصوبه را وارد کنید").max(400),
        /** متن مصوبه = شرح اقدام مورد انتظار — یک فیلد، هر دوجا ثبت می‌شود */
        text: z.string().trim().min(2, "متن مصوبه را وارد کنید").max(4000),
        mainDgIds: z.array(id).max(20, "حداکثر ۲۰ مجری قابل انتخاب است"),
        cc: ids.default([]),
        /** مهلت اقدام — فقط تاریخ؛ ساعت مهلت حذف شده است */
        deadlineDateKey: dateKey,
      }),
    )
    .min(1, "حداقل یک مصوبه وارد کنید")
    .max(50, "حداکثر ۵۰ مصوبه در هر جلسه قابل ثبت است"),
});

export const POST = handler(async (req: Request) => {
  // ثبت جلسه = ایجاد تکلیف — همان مجوز فرم دستی
  const user = await requireUser();
  await assertPermission(user, "assignments.create");
  const body = await parseBody(req, councilSessionSchema);

  // هر مصوبه از همان اعتبارسنجی ثبت تکی می‌گذرد — خطاها پیش از هر نوشتن، ردیف‌به‌ردیف
  const prepared = body.resolutions.map((r, i): { index: number; input: CreateAssignmentInput | null; errors: string[] } => {
    const built = {
      docType: "council" as const,
      letterNo: toFaDigits(i + 1),
      regDate: body.sessionDateKey,
      title: r.subject,
      mainDgIds: r.mainDgIds,
      cc: r.cc,
      importance: "normal" as const,
      deadlineDate: r.deadlineDateKey,
      deadlineMin: 12 * 60,
      expectedAction: r.text,
      docContext: body.sessionTitle,
      council: {
        subject: r.subject,
        text: r.text,
        adoptedDateKey: body.sessionDateKey,
        authority: body.sessionTitle,
        steps: [],
      },
    };
    const parsed = createAssignmentSchema.safeParse(built);
    if (!parsed.success) {
      return { index: i, input: null, errors: [...new Set(parsed.error.issues.map((iss) => iss.message))] };
    }
    return { index: i, input: parsed.data, errors: [] };
  });

  const failed = prepared.filter((p) => p.input === null);
  if (failed.length > 0) {
    return ok(
      {
        ok: false,
        errors: failed.map((f) => ({ index: f.index, errors: f.errors })),
        message: "برخی مصوبات کامل نیست — موارد مشخص‌شده را اصلاح کنید.",
      },
      200,
    );
  }

  try {
    const created = await prisma.$transaction(async (tx) => {
      const out: string[] = [];
      for (const p of prepared) {
        const a = await createAssignment(p.input!, user.id, tx);
        out.push(a.id);
      }
      return out;
    });
    return ok({ ok: true, created: created.length, ids: created }, 201);
  } catch (e) {
    // خطای میانهٔ تراکنش (مثل مجریِ نامعتبر) — کل جلسه برنمی‌گردد و پیام روشن می‌دهیم
    throw ApiError.badRequest(
      e instanceof Error && e.message ? `ثبت جلسه انجام نشد: ${e.message}` : "ثبت جلسه انجام نشد",
    );
  }
});
