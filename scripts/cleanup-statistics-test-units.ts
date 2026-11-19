// پاک‌سازی اداره‌های آزمون آماری
//
// اجرا: npx tsx scripts/cleanup-statistics-test-units.ts
//
// چرا لازم است: آزمون‌های زنده هر بار یک ادارهٔ کل با نام «اداره کل آزمون …»
// می‌سازند. اگر پاک نشوند، فهرست اداره‌ها در رابط کاربری شلوغ می‌شود و
// کاربر نمی‌داند کدام واقعی است. این اسکریپت فقط اداره‌هایی را پاک می‌کند
// که نامشان با پیشوند آزمون شروع شود — دادهٔ واقعی هرگز لمس نمی‌شود.

import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();
const PREFIXES = ["اداره کل آزمون سبک جدید", "اداره کل آزمون ویزارد"];

async function main() {
  const units = await prisma.orgUnit.findMany({
    where: { OR: PREFIXES.map((prefix) => ({ name: { startsWith: prefix } })) },
    select: { id: true, name: true },
  });

  for (const unit of units) {
    const topics = await prisma.statisticsTopic.findMany({ where: { unitId: unit.id }, select: { id: true } });
    const topicIds = topics.map((topic) => topic.id);
    if (topicIds.length) {
      await prisma.statisticsRecord.deleteMany({ where: { report: { topicId: { in: topicIds } } } });
      await prisma.statisticsReportInvalidation.deleteMany({ where: { report: { topicId: { in: topicIds } } } });
      await prisma.statisticsReport.deleteMany({ where: { topicId: { in: topicIds } } });
      const attributes = await prisma.statisticsAttribute.findMany({
        where: { topicId: { in: topicIds } },
        select: { id: true },
      });
      const attributeIds = attributes.map((attribute) => attribute.id);
      if (attributeIds.length) {
        await prisma.statisticsAttributeValue.deleteMany({ where: { attributeId: { in: attributeIds } } });
        await prisma.statisticsAttribute.deleteMany({ where: { id: { in: attributeIds } } });
      }
      await prisma.statisticsTopic.deleteMany({ where: { id: { in: topicIds } } });
    }
    await prisma.statisticsGrantAudit.deleteMany({ where: { unitId: unit.id } });
    await prisma.statisticsGrant.deleteMany({ where: { unitId: unit.id } });
    await prisma.orgUnit.delete({ where: { id: unit.id } }).catch(() => null);
    console.log(`پاک شد: ${unit.name}`);
  }

  console.log(`\n${units.length} ادارهٔ آزمون پاک شد.`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());

