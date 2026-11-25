// POST /api/assignments/memo-directive — ثبت ابلاغیه اداره‌کل‌محور (تک یا گروهی)
//
// فرم «ثبت ابلاغیه» و ورود گروهی اکسل: هر ابلاغیه متعلق به یک مالک (اداره کل یا
// دفتر) است و بندهای پویا دارد — هر بند فقط سه فیلد (موضوع ابلاغیه، شرح اقدام
// مورد انتظار، مهلت اقدام) و به‌صورت یک تکلیف مستقل docType=memo با شناسهٔ جدا
// ثبت می‌شود؛ هم‌تراز با الگوی مصوبات جلسه (/api/assignments/council-session):
// شمارهٔ بند به‌ترتیب ورود (۱، ۲، …)، مهلت ۱۲:۰۰، اهمیت عادی، موعد پیگیری همان
// مهلت، اعتبارسنجی همه پیش از نوشتن و ایجاد اتمیک در یک تراکنش.

import { z } from "zod";
import { ApiError, handler, ok, parseBody } from "@/server/http";
import { createAssignmentSchema, memoDirectiveBatchSchema } from "@/server/validators";
import type { CreateAssignmentInput } from "@/server/validators";
import { createAssignment } from "@/server/services/assignments";
import { requireUser } from "@/server/auth";
import { assertPermission } from "@/server/access";
import { prisma } from "@/lib/db";
import { fmtJDate } from "@/lib/jalali";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const toFaDigits = (v: string | number) =>
  String(v).replace(/\d/g, (d) => "۰۱۲۳۴۵۶۷۸۹"[Number(d)]);

const batchSchema = z.object({ directives: memoDirectiveBatchSchema.shape.directives });

export const POST = handler(async (req: Request) => {
  // ثبت ابلاغیه = ایجاد تکلیف — همان مجوز فرم دستی
  const user = await requireUser();
  await assertPermission(user, "assignments.create");
  const body = await parseBody(req, batchSchema);

  // اعتبارسنجی مالک ابلاغیه — فقط مدیرکل فعال یا دفتر (مسئول دفتر معاونت)
  const ownerIds = [...new Set(body.directives.map((d) => d.ownerId))];
  const owners = await prisma.user.findMany({
    where: { id: { in: ownerIds }, userRole: { in: ["director", "secretary"] }, deletedAt: null },
    select: { id: true },
  });
  const validOwners = new Set(owners.map((o) => o.id));

  // هر بند از همان اعتبارسنجی ثبت تکی می‌گذرد — خطاها پیش از هر نوشتن، بندبه‌بند
  const prepared = body.directives.map(
    (d, i): { index: number; inputs: CreateAssignmentInput[]; errors: string[] } => {
      const errors: string[] = [];
      if (!validOwners.has(d.ownerId)) {
        errors.push("اداره کل انتخاب‌شده معتبر نیست — مدیرکل فعال یا دفتر را انتخاب کنید");
      }
      const inputs: CreateAssignmentInput[] = [];
      d.clauses.forEach((c, j) => {
        const built = {
          docType: "memo" as const,
          // شمارهٔ بند به‌ترتیب ورود — ارقام فارسی (هم‌الگو با مصوبات جلسه)
          letterNo: toFaDigits(j + 1),
          regDate: d.publishDateKey,
          title: c.subject,
          mainDgIds: [d.ownerId],
          cc: [] as string[],
          importance: "normal" as const,
          deadlineDate: c.deadlineDateKey,
          deadlineMin: 12 * 60,
          expectedAction: c.expectedAction,
          circular: {
            description: c.expectedAction,
            publishDateKey: d.publishDateKey,
            source: "دبیرخانه معاونت",
            needsAction: true,
          },
          followUpDate: c.deadlineDateKey,
          followUpLabel: `پاسخ تا ${fmtJDate(c.deadlineDateKey)}`,
        };
        const parsed = createAssignmentSchema.safeParse(built);
        if (!parsed.success) {
          const messages = [...new Set(parsed.error.issues.map((iss) => iss.message))];
          errors.push(...messages.map((m) => `بند ${toFaDigits(j + 1)}: ${m}`));
          return;
        }
        inputs.push(parsed.data);
      });
      if (errors.length > 0) return { index: i, inputs: [], errors };
      return { index: i, inputs, errors: [] };
    },
  );

  const failed = prepared.filter((p) => p.errors.length > 0);
  if (failed.length > 0) {
    return ok(
      {
        ok: false,
        errors: failed.map((f) => ({ index: f.index, errors: f.errors })),
        message: "برخی ابلاغیه‌ها کامل نیست — موارد مشخص‌شده را اصلاح کنید.",
      },
      200,
    );
  }

  try {
    const created = await prisma.$transaction(async (tx) => {
      const ids: string[] = [];
      for (const p of prepared) {
        for (const input of p.inputs) {
          const a = await createAssignment(input, user.id, tx);
          ids.push(a.id);
        }
      }
      return ids;
    });
    return ok({ ok: true, created: created.length, ids: created }, 201);
  } catch (e) {
    // خطای میانهٔ تراکنش (مثل مالکِ نامعتبر) — هیچ ابلاغیه‌ای ثبت نمی‌شود
    throw ApiError.badRequest(
      e instanceof Error && e.message ? `ثبت ابلاغیه انجام نشد: ${e.message}` : "ثبت ابلاغیه انجام نشد",
    );
  }
});
