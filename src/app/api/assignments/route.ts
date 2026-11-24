// GET  /api/assignments — فهرست تکالیف با فیلتر
// POST /api/assignments — ثبت و ابلاغ دستور جدید

import { handler, ok, parseBody, parseQuery } from "@/server/http";
import { assignmentListQuerySchema, createAssignmentSchema } from "@/server/validators";
import { assignmentFacets, createAssignment, listAssignments } from "@/server/services/assignments";
import { requireUser } from "@/server/auth";
import { assertPermission, assignmentActionsResolver } from "@/server/access";
import { maskResponseForViewer } from "@/server/scope";
import { serializeAssignment } from "@/server/serializers";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// GET — فهرست تکالیف با دو حالت:
//
// ۱) حالت صفحه‌بندی‌شده (کلاینت‌های فعلی مخزن — وب و APK جدید): وقتی پارامتر
//    page یا pageSize در درخواست هست. فیلتر/جست‌وجو/مرتب‌سازی روی «کل مجموعهٔ
//    مجاز» اجرا می‌شود، شمارش total در همان تراکنش واکشی انجام می‌شود و ترتیب
//    با کلید یکتای id قطعی است. متن‌های سنگین سند (زمینهٔ نامه/دستور/ابلاغیه،
//    متن مصوبه، شرح ابلاغیه، ساعت دستور) از فهرست حذف و فقط از مسیر جزئیات
//    می‌آیند. پیش‌فرض: صفحهٔ ۱ با ۵۰ رکورد (سقف ۲۰۰).
//
// ۲) حالت سازگاری عقب‌رو (legacy): درخواست بدون page/pageSize — باندل‌های وبِ
//    جاسازی‌شده در APKهای نصب‌شدهٔ قدیمی (webDir=out، بدون server.url) دقیقاً
//    همین شکل را می‌خوانند و انتظار «کل مجموعه با فیلدهای کامل» دارند؛ بدون این
//    حالت فهرست اپ‌های قدیمی بی‌صدا به ۵۰ ردیف محدود می‌شد و بخش‌های جزئیات
//    کارتابلشان خالی می‌ماند. رفتار و شکل پاسخ دقیقاً مانند نسخهٔ قبل از
//    صفحه‌بندی است؛ تا انتشار APK جدید این پل حفظ می‌شود.
//
// پاسخ مجری اصلی برای غیر-دفتری‌های غیرمجری ماسک می‌شود (پاسخ دیگران محرمانه است)
// allowed_actions فقط برای UI — سرور هنگام اجرای عمل مجدداً بررسی می‌کند.
// مجوزهای نقش یک بار برای کل فهرست ارزیابی می‌شود (بدون await به‌ازای هر ردیف).
export const GET = handler(async (req: Request) => {
  const user = await requireUser();
  await assertPermission(user, "assignments.read");
  const rawParams = new URL(req.url).searchParams;
  // تشخیص legacy فقط با نبودِ هر دو پارامتر صفحه‌بندی — پارامترهای فیلتر ملاک نیستند
  const legacy = !rawParams.has("page") && !rawParams.has("pageSize");
  const q = parseQuery(req, assignmentListQuerySchema);
  const { rows, total } = await listAssignments({
    status: q.status,
    mainDgId: q.mainDgId,
    missionId: q.missionId,
    includeArchived: q.includeArchived,
    docType: q.docType,
    importance: q.importance,
    q: q.q,
    fromKey: q.from,
    toKey: q.to,
    unit: q.unit,
    overdue: q.overdue,
    dueSoon: q.dueSoon,
    sort: q.sort,
    sortDir: q.sortDir,
  }, user, legacy ? undefined : { page: q.page, pageSize: q.pageSize });
  const resolveActions = await assignmentActionsResolver(user);
  if (legacy) {
    const items = rows.map((a) => ({
      ...maskResponseForViewer(serializeAssignment(a), user),
      actions: resolveActions(a),
    }));
    return ok({ assignments: items });
  }
  const items = rows.map((a) => ({
    ...maskResponseForViewer(serializeAssignment(a, { list: true }), user),
    actions: resolveActions(a),
  }));
  const hasMore = (q.page - 1) * q.pageSize + items.length < total;
  // شمارنده‌های کلی (کاشی‌های کارتابل) — فقط وقتی صفحهٔ اول درخواستشان می‌کند
  const facets = q.includeFacets ? await assignmentFacets(user) : undefined;
  return ok({
    assignments: items,
    page: q.page,
    pageSize: q.pageSize,
    total,
    hasMore,
    ...(facets ? { facets } : {}),
  });
});

export const POST = handler(async (req: Request) => {
  // ایجاد/ابلاغ تکلیف فقط برای معاون و مسئول دفتر است
  const user = await requireUser();
  await assertPermission(user, "assignments.create");
  const input = await parseBody(req, createAssignmentSchema);
  const assignment = await createAssignment(input, user.id);
  return ok({ assignment: serializeAssignment(assignment) }, 201);
});
