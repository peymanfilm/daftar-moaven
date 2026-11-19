/**
 * آزمون زنده: ثبت ریز داده با تجمیع خودکار روی سرور و بانک واقعی.
 *
 * اجرا: node scripts/test-statistics-aggregate-live.mjs
 * پیش‌نیاز: سرور روی BASE و PostgreSQL در حال اجرا باشد.
 *
 * سناریو: همان مثال مالک — ۳۰ انجمن با وضعیت فعالیت، محل استقرار و کشور.
 * هدف: اثبات اینکه سامانه خودش کل، تفکیک‌ها و زیرگروه‌ها را می‌سازد و
 * تفکیک ترکیبی («فعال در افغانستان») دقیق است.
 */

import { PrismaClient } from "@prisma/client";
import {
  check, login, api, results,
  UNIT2_NAME,
} from "./lib/statistics-live-helpers.mjs";

const prisma = new PrismaClient();

/** نگاشت نام ویژگی → { attributeId, byLabel } */
function valueIndex(attributes) {
  const index = new Map();
  for (const attribute of attributes) {
    const byLabel = new Map();
    for (const value of attribute.values) byLabel.set(value.label, value.id);
    index.set(attribute.name, { attributeId: attribute.id, byLabel });
  }
  return index;
}

function buildRecords(index, spec) {
  const status = index.get("وضعیت فعالیت");
  const place = index.get("محل استقرار");
  return spec.map((item, position) => ({
    label: `انجمن ${position + 1}`,
    values: {
      [status.attributeId]: status.byLabel.get(item.status),
      [place.attributeId]: place.byLabel.get(item.place),
    },
  }));
}

/**
 * ۳۰ رکورد مطابق مثال مالک:
 * فعال ۲۵ / غیرفعال ۵ · داخل ایران ۱۷ / خارج ۱۳
 * خارج = افغانستان ۱۰ (فعال ۶ + غیرفعال ۴) + عراق ۲ (فعال) + پاکستان ۱ (غیرفعال)
 *
 * بررسی حساب:
 *   کل = ۱۷ + ۶ + ۴ + ۲ + ۱ = ۳۰
 *   فعال = ۱۷ + ۶ + ۲ = ۲۵   ·   غیرفعال = ۴ + ۱ = ۵
 *   داخل = ۱۷   ·   خارج = ۶ + ۴ + ۲ + ۱ = ۱۳
 *   افغانستان = ۶ + ۴ = ۱۰   ·   عراق = ۲   ·   پاکستان = ۱
 */
function buildThirty() {
  const spec = [];
  const push = (status, place, count) => {
    for (let i = 0; i < count; i += 1) spec.push({ status, place });
  };
  push("فعال", "داخل ایران", 17);
  push("فعال", "افغانستان", 6);
  push("غیرفعال", "افغانستان", 4);
  push("فعال", "عراق", 2);
  push("غیرفعال", "پاکستان", 1);
  return spec;
}

/** یافتن دسته در بُعد با پیمایش درخت */
function findNode(dimension, name) {
  const walk = (nodes) => {
    for (const node of nodes) {
      if (node.name === name) return node;
      const nested = walk(node.children ?? []);
      if (nested) return nested;
    }
    return null;
  };
  return walk(dimension?.categories ?? []);
}

/**
 * پاک‌سازی مستقیم داده‌های آزمون از بانک.
 *
 * چرا با Prisma و نه API: هیچ مسیر HTTP برای حذف اداره یا موضوع وجود ندارد
 * (حذف دادهٔ سازمانی عمداً مسدود است). آزمون باید بانک را دست‌نخورده
 * برگرداند، پس فقط رکوردهایی را می‌زند که خودش با پیشوند UNIT2_NAME ساخته
 * است. دادهٔ واقعی کاربر هرگز لمس نمی‌شود.
 */
async function purge() {
  const units = await prisma.orgUnit.findMany({
    where: { name: { startsWith: UNIT2_NAME } },
    select: { id: true },
  });
  if (units.length === 0) return 0;
  const unitIds = units.map((unit) => unit.id);

  const topics = await prisma.statisticsTopic.findMany({
    where: { unitId: { in: unitIds } },
    select: { id: true },
  });
  const topicIds = topics.map((topic) => topic.id);

  await prisma.statisticsRecord.deleteMany({ where: { report: { topicId: { in: topicIds } } } });
  await prisma.statisticsReportInvalidation.deleteMany({ where: { report: { topicId: { in: topicIds } } } });
  await prisma.statisticsReport.deleteMany({ where: { topicId: { in: topicIds } } });
  await prisma.statisticsAttributeValue.deleteMany({ where: { attribute: { topicId: { in: topicIds } } } });
  await prisma.statisticsAttribute.deleteMany({ where: { topicId: { in: topicIds } } });
  await prisma.statisticsTopicIndicator.deleteMany({ where: { topicId: { in: topicIds } } });
  await prisma.statisticsTopic.deleteMany({ where: { unitId: { in: unitIds } } });
  await prisma.statisticsGrantAudit.deleteMany({ where: { unitId: { in: unitIds } } });
  await prisma.statisticsGrant.deleteMany({ where: { unitId: { in: unitIds } } });
  await prisma.orgUnit.deleteMany({ where: { id: { in: unitIds } } });
  return unitIds.length;
}

async function main() {
  const boss = await login("rahimi");
  const dir = await login("karimi");
  check("G0", "ورود معاون و مدیرکل", boss.status === 200 && dir.status === 200,
    `${boss.status}/${dir.status}`);

  const meRes = await api(dir, "GET", "/api/auth/me");
  const dirPerms = meRes.body?.data?.permissions ?? [];
  check("G1", "مدیرکل مجوز آمار دارد", dirPerms.includes("statistics.read"),
    `count=${dirPerms.length}`);

  // ---------- پاک‌سازی اجرای قبلی ----------
  await purge();

  // ---------- ساخت اداره و تخصیص نوشتنی به مدیرکل ----------
  const unitName = `${UNIT2_NAME} ${Date.now().toString(36)}`;
  const created = await api(boss, "POST", "/api/org-units", { name: unitName });
  check("A1", "ساخت اداره کل", created.status === 201, `status=${created.status}`);
  const unitId = created.body?.data?.unit?.id;
  if (!unitId) throw new Error(`شناسه اداره دریافت نشد: ${JSON.stringify(created.body).slice(0, 300)}`);

  const users = await api(boss, "GET", "/api/users");
  const dirUser = (users.body?.data?.users ?? []).find((user) => user.username === "karimi");
  if (!dirUser) throw new Error("کاربر مدیرکل در فهرست پیدا نشد");

  const grant = await api(boss, "POST", "/api/statistics/grants", {
    userId: dirUser.id, unitId, kind: "membership", canWrite: true,
    reason: "تخصیص آزمون تجمیع آمار",
  });
  check("A2", "تخصیص دسترسی نوشتنی به مدیرکل", grant.status === 200 || grant.status === 201,
    `status=${grant.status}${grant.status >= 400 ? ` ${JSON.stringify(grant.body).slice(0, 200)}` : ""}`);

  // ---------- ساخت موضوع با الگوی آماده ----------
  const preset = await api(dir, "POST", "/api/statistics/aggregate", { action: "preset", unitId });
  check("B1", "ساخت موضوع «انجمن‌های علمی» با الگوی آماده", preset.status === 201,
    `status=${preset.status}`);
  const topicId = preset.body?.data?.topic?.id;
  if (!topicId) throw new Error(`شناسه موضوع دریافت نشد: ${JSON.stringify(preset.body).slice(0, 300)}`);

  // ---------- خواندن ویژگی‌ها ----------
  const detail = await api(dir, "GET", `/api/statistics/aggregate?topicId=${encodeURIComponent(topicId)}`);
  check("B2", "دریافت ویژگی‌ها و مقادیر مجاز", detail.status === 200, `status=${detail.status}`);
  const attributes = detail.body?.data?.attributes ?? [];
  const hasStatus = attributes.some((a) => a.name === "وضعیت فعالیت");
  const hasPlace = attributes.some((a) => a.name === "محل استقرار");
  check("B3", "دو بُعد مستقل تعریف شده (وضعیت فعالیت، محل استقرار)",
    attributes.length === 2 && hasStatus && hasPlace,
    `attrs=${attributes.map((a) => a.name).join("|")}`);
  check("B4", "مدیرکل دسترسی نوشتن دارد", detail.body?.data?.writable === true);

  const index = valueIndex(attributes);
  const placeAttr = attributes.find((a) => a.name === "محل استقرار");
  const outsideId = index.get("محل استقرار").byLabel.get("خارج از ایران");
  const afValue = index.get("محل استقرار").byLabel.get("افغانستان");
  const afRow = placeAttr.values.find((v) => v.id === afValue);
  check("B5", "کشورها زیر «خارج از ایران» قرار دارند (سلسله‌مراتب)",
    Boolean(outsideId) && afRow?.parentId === outsideId,
    `parent=${afRow?.parentId === outsideId ? "match" : "mismatch"}`);

  const revision = detail.body?.data?.topic?.revision ?? 0;


  // ---------- ثبت ۳۰ رکورد ریز ----------
  const spec = buildThirty();
  check("C0", "۳۰ رکورد ساخته شد", spec.length === 30, `count=${spec.length}`);

  const records = buildRecords(index, spec);
  const saved = await api(dir, "POST", "/api/statistics/aggregate", {
    action: "records",
    topicId,
    expectedRevision: revision,
    referenceDate: "2026-11-10",
    records,
    description: "فهرست ریز انجمن‌های علمی",
    source: "آزمون زنده",
  });
  check("C1", "ثبت فهرست ریز و ساخت خودکار جمع‌ها", saved.status === 201,
    `status=${saved.status}${saved.status !== 201 ? ` ${JSON.stringify(saved.body).slice(0, 300)}` : ""}`);

  const total = saved.body?.data?.total;
  check("C2", "کل خودکار = تعداد رکوردها (۳۰) و بدون ورود دستی", total === 30, `total=${total}`);

  const dims = saved.body?.data?.dimensions ?? [];
  const activity = dims.find((d) => d.name === "وضعیت فعالیت");
  const location = dims.find((d) => d.name === "محل استقرار");
  check("C3", "بُعد وضعیت فعالیت ساخته شد", Boolean(activity));
  check("C4", "بُعد محل استقرار ساخته شد", Boolean(location));

  check("D1", "فعال = ۲۵ خودکار", findNode(activity, "فعال")?.value === 25,
    `value=${findNode(activity, "فعال")?.value}`);
  check("D2", "غیرفعال = ۵ خودکار", findNode(activity, "غیرفعال")?.value === 5,
    `value=${findNode(activity, "غیرفعال")?.value}`);

  const inside = findNode(location, "داخل ایران");
  const outside = findNode(location, "خارج از ایران");
  const af = findNode(location, "افغانستان");
  const iq = findNode(location, "عراق");
  const pk = findNode(location, "پاکستان");
  check("D3", "داخل ایران = ۱۷ خودکار", inside?.value === 17, `value=${inside?.value}`);
  check("D4", "خارج از ایران = ۱۳ خودکار (جمع فرزندان)", outside?.value === 13, `value=${outside?.value}`);
  check("D5", "افغانستان = ۱۰ خودکار", af?.value === 10, `value=${af?.value}`);
  check("D6", "عراق = ۲ خودکار", iq?.value === 2, `value=${iq?.value}`);
  check("D7", "پاکستان = ۱ خودکار", pk?.value === 1, `value=${pk?.value}`);

  const childrenSum = (af?.value ?? 0) + (iq?.value ?? 0) + (pk?.value ?? 0);
  check("E1", "مجموع فرزندان = والد (۱۰+۲+۱=۱۳) — مغایرت ساختاراً ناممکن",
    childrenSum === outside?.value, `sum=${childrenSum} parent=${outside?.value}`);

  check("E2", "دو بُعد مستقل‌اند و با هم جمع نمی‌شوند (هر کدام ۳۰)",
    (findNode(activity, "فعال")?.value ?? 0) + (findNode(activity, "غیرفعال")?.value ?? 0) === 30 &&
      (inside?.value ?? 0) + (outside?.value ?? 0) === 30);

  // ---------- تفکیک ترکیبی دقیق ----------
  const afterRes = await api(dir, "GET", `/api/statistics/aggregate?topicId=${encodeURIComponent(topicId)}`);
  const recordsFromServer = afterRes.body?.data?.records ?? [];
  check("F1", "رکوردهای ریز در گزارش ذخیره شدند", recordsFromServer.length === 30,
    `count=${recordsFromServer.length}`);

  const statusAttrId = index.get("وضعیت فعالیت").attributeId;
  const placeAttrId = index.get("محل استقرار").attributeId;
  const activeId = index.get("وضعیت فعالیت").byLabel.get("فعال");
  const inactiveId = index.get("وضعیت فعالیت").byLabel.get("غیرفعال");
  const combine = (statusId, placeId) =>
    recordsFromServer.filter((record) =>
      record.values[statusAttrId] === statusId && record.values[placeAttrId] === placeId).length;

  check("F2", "تفکیک ترکیبی دقیق: فعال در افغانستان = ۶",
    combine(activeId, afValue) === 6, `count=${combine(activeId, afValue)}`);
  check("F3", "تفکیک ترکیبی دقیق: غیرفعال در افغانستان = ۴",
    combine(inactiveId, afValue) === 4, `count=${combine(inactiveId, afValue)}`);
  check("F4", "تفکیک ترکیبی دقیق: فعال در عراق = ۲",
    combine(activeId, iq?.id ?? "") === 2, `count=${combine(activeId, iq?.id ?? "")}`);
  check("F5", "تفکیک ترکیبی دقیق: غیرفعال در پاکستان = ۱",
    combine(inactiveId, pk?.id ?? "") === 1, `count=${combine(inactiveId, pk?.id ?? "")}`);


  // ---------- نسخه‌بندی و تاریخچه ----------
  const afterRevision = afterRes.body?.data?.topic?.revision ?? 0;
  check("H1", "نسخهٔ موضوع پس از ثبت افزایش یافت", afterRevision > revision,
    `before=${revision} after=${afterRevision}`);

  const stale = await api(dir, "POST", "/api/statistics/aggregate", {
    action: "records", topicId, expectedRevision: revision, referenceDate: "2026-11-10",
    records: buildRecords(index, buildThirty()), description: "ارسال با نسخهٔ کهنه",
  });
  check("H2", "ارسال با نسخهٔ کهنه رد می‌شود (۴۰۹)", stale.status === 409, `status=${stale.status}`);

  // ---------- اصلاح: نسخهٔ جدید ساخته می‌شود، قبلی حفظ ----------
  const fixed = buildThirty();
  const indexOfInactiveAf = fixed.findIndex((item) => item.status === "غیرفعال" && item.place === "افغانستان");
  if (indexOfInactiveAf >= 0) fixed[indexOfInactiveAf] = { status: "فعال", place: "افغانستان" };

  const corrected = await api(dir, "POST", "/api/statistics/aggregate", {
    action: "records", topicId, expectedRevision: afterRevision, referenceDate: "2026-11-10",
    records: buildRecords(index, fixed), description: "اصلاح وضعیت یک انجمن",
  });
  check("I1", "اصلاح فهرست، نسخهٔ جدید می‌سازد", corrected.status === 201, `status=${corrected.status}`);
  const correctedActivity = (corrected.body?.data?.dimensions ?? []).find((d) => d.name === "وضعیت فعالیت");
  check("I2", "پس از اصلاح: فعال = ۲۶", findNode(correctedActivity, "فعال")?.value === 26,
    `value=${findNode(correctedActivity, "فعال")?.value}`);

  const historyRes = await api(dir, "GET", `/api/statistics?topicId=${encodeURIComponent(topicId)}`);
  const reports = historyRes.body?.data?.topic?.reports ?? [];
  check("I3", "نسخهٔ قبلی در تاریخچه حفظ شده (۲ گزارش)", reports.length === 2, `count=${reports.length}`);

  const currentReport = historyRes.body?.data?.currentReport;
  check("I4", "گزارش جاری = آخرین نسخه", currentReport?.revision === afterRevision + 1,
    `revision=${currentReport?.revision} expected=${afterRevision + 1}`);

  // ---------- کنترل دسترسی ----------
  const outsider = await login("mehabadi");
  const outsiderRead = await api(outsider, "GET", "/api/statistics/aggregate");
  check("J1", "کاربر بدون تخصیص، اداره‌ای نمی‌بیند (deny-by-default)",
    (outsiderRead.body?.data?.units ?? []).length === 0,
    `units=${(outsiderRead.body?.data?.units ?? []).length}`);

  // ---------- پاک‌سازی ----------
  await purge();
  await prisma.$disconnect();

  const failed = results.filter((item) => !item.pass);
  console.log(`\n${results.length - failed.length} از ${results.length} موفق`);
  if (failed.length) {
    console.error("شکست‌ها: " + failed.map((item) => `${item.id} ${item.title}`).join(" | "));
    process.exit(1);
  }
}

main().catch(async (error) => {
  console.error(error);
  await prisma.$disconnect().catch(() => {});
  process.exit(1);
});

