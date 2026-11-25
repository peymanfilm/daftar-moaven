// POST /api/assignments/memo-directive — ثبت ابلاغیه اداره‌کل‌محور (تک یا گروهی)
//
// فرم جدید «ثبت ابلاغیه» (وب و موبایل) و ورود گروهی اکسل: هر ابلاغیه منحصراً
// متعلق به یک «اداره کل» است (کاربر مدیرکل) و بندهای مجزای آن پویا ثبت می‌شوند —
// هم‌تراز با الگوی ثبت جلسه‌محور مصوبات (/api/assignments/council-session):
// اعتبارسنجی همهٔ ابلاغیه‌ها پیش از هر نوشتن، سپس ایجاد اتمیک در یک تراکنش.
// تاریخ‌ها فقط شمسی (بدون ساعت)، مهلت ۱۲:۰۰ پیش‌فرض، اهمیت عادی و
// موعد پیگیری همان مهلت اقدام ثبت می‌شود.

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

const batchSchema = z.object({ directives: memoDirectiveBatchSchema.shape.directives });

export const POST = handler(async (req: Request) => {
  // ثبت ابلاغیه = ایجاد تکلیف — همان مجوز فرم دستی
  const user = await requireUser();
  await assertPermission(user, "assignments.create");
  const body = await parseBody(req, batchSchema);

  // اعتبارسنجی «اداره کل» — باید کاربر فعال با نقش director باشد (دفتر/سایر نقش‌ها پذیرفته نیست)
  const directorIds = [...new Set(body.directives.map((d) => d.directorId))];
  const directors = await prisma.user.findMany({
    where: { id: { in: directorIds }, userRole: "director", deletedAt: null },
    select: { id: true },
  });
  const validDirectors = new Set(directors.map((d) => d.id));

  // هر ابلاغیه از همان اعتبارسنجی ثبت تکی می‌گذرد — خطاها پیش از هر نوشتن، ابلاغیه‌به‌ابلاغیه
  const prepared = body.directives.map(
    (d, i): { index: number; input: CreateAssignmentInput | null; errors: string[] } => {
      const errors: string[] = [];
      if (!validDirectors.has(d.directorId)) {
        errors.push("اداره کل انتخاب‌شده معتبر نیست — مدیرکلِ فعال را انتخاب کنید");
      }
      const built = {
        docType: "memo" as const,
        letterNo: "—",
        regDate: d.publishDateKey,
        title: d.title,
        mainDgIds: [d.directorId],
        cc: [] as string[],
        importance: "normal" as const,
        deadlineDate: d.deadlineDateKey,
        deadlineMin: 12 * 60,
        expectedAction: d.expectedAction,
        circular: {
          description: d.expectedAction,
          publishDateKey: d.publishDateKey,
          source: "دبیرخانه معاونت",
          needsAction: true,
          clauses: d.clauses.map((c, ci) => ({ id: `c${ci + 1}`, text: c.text })),
        },
        followUpDate: d.deadlineDateKey,
        followUpLabel: `پاسخ تا ${fmtJDate(d.deadlineDateKey)}`,
      };
      const parsed = createAssignmentSchema.safeParse(built);
      if (!parsed.success) {
        errors.push(...[...new Set(parsed.error.issues.map((iss) => iss.message))]);
        return { index: i, input: null, errors };
      }
      if (errors.length > 0) return { index: i, input: null, errors };
      return { index: i, input: parsed.data, errors: [] };
    },
  );

  const failed = prepared.filter((p) => p.input === null);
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
        const a = await createAssignment(p.input!, user.id, tx);
        ids.push(a.id);
      }
      return ids;
    });
    return ok({ ok: true, created: created.length, ids: created }, 201);
  } catch (e) {
    // خطای میانهٔ تراکنش (مثل مجریِ نامعتبر) — هیچ ابلاغیه‌ای ثبت نمی‌شود
    throw ApiError.badRequest(
      e instanceof Error && e.message ? `ثبت ابلاغیه انجام نشد: ${e.message}` : "ثبت ابلاغیه انجام نشد",
    );
  }
});
