import { createHash, randomUUID } from "node:crypto";
import { z } from "zod";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { buildDirectiveGroups, buildRowPayload, type ImportRow } from "@/lib/assignment-import";
import {
  ASSIGNMENT_IMPORT_DIRECTIVE_COLUMNS,
  ASSIGNMENT_IMPORT_TEMPLATES,
  assignmentDirectiveTemplateMarker,
  validateAssignmentImportTemplate,
  validateDirectiveTemplate,
} from "@/lib/assignment-import-templates";
import { fmtJDate } from "@/lib/jalali";
import { requireUser } from "@/server/auth";
import { assertPermission } from "@/server/access";
import { ApiError, handler, ok } from "@/server/http";
import { createAssignment } from "@/server/services/assignments";
import { listUsers } from "@/server/services/users";
import { createAssignmentSchema, type CreateAssignmentInput } from "@/server/validators";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const toFaDigits = (v: string | number) =>
  String(v).replace(/\d/g, (d) => "۰۱۲۳۴۵۶۷۸۹"[Number(d)]);

const schema = z.object({
  requestKey: z.string().uuid(),
  type: z.enum(["council", "note", "memo", "verbal"]),
  marker: z.string().max(100),
  columns: z.array(z.string().max(100)).max(30),
  rows: z.array(z.record(z.string().max(100), z.string().max(6000))).min(1).max(200),
}).strict();

export const POST = handler(async (req: Request) => {
  const user = await requireUser();
  await assertPermission(user, "assignments.create");
  const maxBytes = 2 * 1024 * 1024;
  const reader = req.body?.getReader();
  if (!reader) throw ApiError.badRequest("بدنه درخواست خالی است");
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > maxBytes) { await reader.cancel(); throw new ApiError(413, "حجم درخواست بیش از دو مگابایت است"); }
    chunks.push(value);
  }
  const raw = Buffer.concat(chunks).toString("utf8");
  let parsed: unknown;
  try { parsed = JSON.parse(raw); } catch { throw ApiError.badRequest("بدنه درخواست معتبر نیست"); }
  const input = schema.parse(parsed);
  // حالت ابلاغیهٔ اداره‌کل‌محور — marker قالب ابلاغیه، گروه‌بندی مبنای ثبت است
  const isDirective = input.type === "memo" && input.marker === assignmentDirectiveTemplateMarker();
  const templateErrors = isDirective
    ? validateDirectiveTemplate(input.marker, input.columns)
    : validateAssignmentImportTemplate(input.type, input.marker, input.columns);
  if (templateErrors.length) throw ApiError.badRequest("قالب انتخاب‌شده معتبر نیست", templateErrors);
  const allowed: readonly string[] = isDirective
    ? ASSIGNMENT_IMPORT_DIRECTIVE_COLUMNS
    : ASSIGNMENT_IMPORT_TEMPLATES[input.type];
  const rows = input.rows.map((row) => {
    if (Object.keys(row).some((key) => !allowed.includes(key) || !input.columns.includes(key))) throw ApiError.badRequest("ردیف دارای ستون نامرتبط یا خارج از قالب است");
    return Object.fromEntries(allowed.filter((key) => row[key] !== undefined).map((key) => [key, row[key]])) as ImportRow;
  });
  // در قالب ابلاغیه، ردیف‌های بندهای یک ابلاغیه ممکن است متن مشابه داشته باشند — کنترل ردیف تکراری فقط برای قالب عمومی
  if (!isDirective && new Set(rows.map((row) => JSON.stringify(row))).size !== rows.length) throw ApiError.badRequest("ردیف تکراری در فایل وجود دارد؛ ابتدا آن را اصلاح کنید");
  const hash = createHash("sha256").update(JSON.stringify({ type: input.type, marker: input.marker, columns: input.columns, rows })).digest("hex");
  const users = await listUsers();
  const outcome = await prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`${user.id}:${input.requestKey}`}, 0))::text`;
    const previous = await tx.$queryRaw<{ requestHash: string; result: { created: number; ids: string[] } }[]>`SELECT "requestHash", "result" FROM "assignment_import_batches" WHERE "actorId" = ${user.id} AND "requestKey" = ${input.requestKey}`;
    if (previous[0]) {
      if (previous[0].requestHash !== hash) throw ApiError.conflict("کلید درخواست قبلاً برای محتوای متفاوت استفاده شده است");
      return { ...previous[0].result, replayed: true };
    }
    const errors: { row: number; errors: string[] }[] = [];
    let payloads: (CreateAssignmentInput | null)[];
    if (isDirective) {
      // ابلاغیهٔ اداره‌کل‌محور — گروه‌بندی به ابلاغیه (کلید: اداره کل + تاریخ ابلاغ)؛
      // هر ردیف یک بند کامل است و به‌صورت تکلیف مستقل با شمارهٔ بند (۱، ۲، …) ثبت می‌شود
      const groups = buildDirectiveGroups(rows, users);
      if (groups.length > 50) throw ApiError.badRequest("حداکثر ۵۰ ابلاغیه در هر فایل قابل ثبت است");
      const totalClauses = groups.reduce((sum, group) => sum + group.clauses.length, 0);
      if (totalClauses > 100) throw ApiError.badRequest("حداکثر ۱۰۰ بند در هر بار ثبت مجاز است");
      payloads = groups.flatMap((group) => {
        if (group.errors.length > 0) {
          errors.push({ row: group.rowIndexes[0] + 2, errors: [...new Set(group.errors)] });
          return [];
        }
        return group.clauses.map((clause, j) => {
          const built = {
            docType: "memo" as const,
            letterNo: toFaDigits(j + 1),
            regDate: group.publishDateKey,
            title: clause.subject,
            mainDgIds: [group.ownerId!],
            cc: [] as string[],
            importance: "normal" as const,
            deadlineDate: clause.deadlineDateKey,
            deadlineMin: 12 * 60,
            expectedAction: clause.expectedAction,
            circular: {
              description: clause.expectedAction,
              publishDateKey: group.publishDateKey,
              source: "دبیرخانه معاونت",
              needsAction: true,
            },
            followUpDate: clause.deadlineDateKey,
            followUpLabel: `پاسخ تا ${fmtJDate(clause.deadlineDateKey)}`,
          };
          const validated = createAssignmentSchema.safeParse(built);
          if (!validated.success) {
            errors.push({ row: clause.rowIndex + 2, errors: validated.error.issues.map((issue) => `${issue.path.join(".")}: ${issue.message}`) });
            return null;
          }
          return validated.data;
        });
      });
    } else {
      payloads = rows.map((row, index) => {
        const built = buildRowPayload({ ...row, type: input.type }, users);
        if (!built.ok || !built.payload) { errors.push({ row: index + 2, errors: built.errors }); return null; }
        const validated = createAssignmentSchema.safeParse(built.payload);
        if (!validated.success) { errors.push({ row: index + 2, errors: validated.error.issues.map((issue) => `${issue.path.join(".")}: ${issue.message}`) }); return null; }
        return validated.data;
      });
    }
    if (errors.length) throw ApiError.badRequest(isDirective ? "هیچ ابلاغیه‌ای ثبت نشد؛ خطاهای فایل را اصلاح کنید" : "هیچ ردیفی ثبت نشد؛ خطاهای فایل را اصلاح کنید", errors);
    const ids: string[] = [];
    for (const payload of payloads) if (payload) ids.push((await createAssignment(payload, user.id, tx)).id);
    const result = { created: ids.length, ids };
    await tx.$executeRaw`INSERT INTO "assignment_import_batches" ("id", "actorId", "requestKey", "requestHash", "result") VALUES (${randomUUID()}, ${user.id}, ${input.requestKey}, ${hash}, ${JSON.stringify(result)}::jsonb)`;
    return { ...result, replayed: false };
  }, { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted, timeout: 60000 });
  return ok(outcome, outcome.replayed ? 200 : 201);
});
