/**
 * آزمون تجمیع خودکار آمار از ریز داده‌ها (پایین به بالا).
 *
 * اجرا: npx tsx scripts/test-statistics-aggregation.ts
 *
 * پوشش: مثال دقیق مالک (۳۰ انجمن با وضعیت/محل/کشور)، تجمیع خودکار والد،
 * تفکیک ترکیبی، تمایز صفر از ثبت‌نشده، ابعاد مستقل، و اعتبارسنجی رکورد.
 */

import assert from "node:assert/strict";
import {
  aggregateReport,
  countByCombination,
  formatIndentedValues,
  parseIndentedValues,
  validateRecords,
  type AggregationAttribute,
  type AggregationRecord,
} from "../src/lib/statistics-aggregation";

let passed = 0;
const test = (name: string, run: () => void) => {
  try {
    run();
    passed += 1;
    console.log(`  ✓ ${name}`);
  } catch (error) {
    console.error(`  ✗ ${name}`);
    throw error;
  }
};

/** تعریف ویژگی‌ها مثل کاری که مدیرکل در فرم انجام می‌دهد */
const statusAttribute: AggregationAttribute = {
  id: "attr-status",
  name: "وضعیت فعالیت",
  position: 0,
  values: [
    { id: "active", label: "فعال", parentId: null, position: 0 },
    { id: "inactive", label: "غیرفعال", parentId: null, position: 1 },
  ],
};

const locationAttribute: AggregationAttribute = {
  id: "attr-location",
  name: "محل استقرار",
  position: 1,
  values: [
    { id: "inside", label: "داخل ایران", parentId: null, position: 0 },
    { id: "outside", label: "خارج از ایران", parentId: null, position: 1 },
    { id: "af", label: "افغانستان", parentId: "outside", position: 0 },
    { id: "iq", label: "عراق", parentId: "outside", position: 1 },
    { id: "pk", label: "پاکستان", parentId: "outside", position: 2 },
  ],
};

const attributes = [statusAttribute, locationAttribute];

/**
 * ساخت ۳۰ رکورد مطابق مثال مالک:
 *   کل ۳۰ = فعال ۲۵ + غیرفعال ۵
 *   داخل ایران ۱۷، خارج ۱۳ = افغانستان ۱۰ + عراق ۲ + پاکستان ۱
 *
 * توزیع وضعیت در کشورها آگاهانه نامتوازن است تا ثابت شود تفکیک ترکیبی
 * واقعاً از رکوردها محاسبه می‌شود و از ابعاد جدا حدس زده نمی‌شود.
 */
function buildRecords(): AggregationRecord[] {
  const rows: { label: string; status: string; location: string }[] = [];
  const add = (count: number, status: string, location: string) => {
    for (let index = 0; index < count; index += 1) {
      rows.push({ label: `${location}-${status}-${index + 1}`, status, location });
    }
  };
  // داخل ایران: ۱۵ فعال + ۲ غیرفعال = ۱۷
  add(15, "active", "inside");
  add(2, "inactive", "inside");
  // افغانستان: ۸ فعال + ۲ غیرفعال = ۱۰
  add(8, "active", "af");
  add(2, "inactive", "af");
  // عراق: ۲ فعال
  add(2, "active", "iq");
  // پاکستان: ۰ فعال + ۱ غیرفعال = ۱
  add(1, "inactive", "pk");
  return rows.map((row, index) => ({
    id: `rec-${index + 1}`,
    label: row.label,
    position: index,
    values: { "attr-status": row.status, "attr-location": row.location },
  }));
}

const records = buildRecords();
const result = aggregateReport(attributes, records);

const findDimension = (id: string) => {
  const found = result.dimensions.find((dimension) => dimension.id === id);
  assert.ok(found, `بُعد ${id} باید وجود داشته باشد`);
  return found;
};

type FlatNode = { id: string; name: string; value: number | null; children: unknown[] };

const flatten = (nodes: FlatNode[]): Map<string, number> => {
  const map = new Map<string, number>();
  const walk = (items: FlatNode[]) => {
    for (const item of items) {
      map.set(item.id, item.value ?? -1);
      walk(item.children as FlatNode[]);
    }
  };
  walk(nodes);
  return map;
};

console.log("\nآزمون تجمیع خودکار آمار\n");

test("کل = تعداد رکوردها (۳۰) و بدون ورود دستی", () => {
  assert.equal(result.total, 30);
});

test("وضعیت فعالیت خودکار: فعال ۲۵، غیرفعال ۵", () => {
  const counts = flatten(findDimension("attr-status").categories as FlatNode[]);
  assert.equal(counts.get("active"), 25);
  assert.equal(counts.get("inactive"), 5);
});

test("محل استقرار خودکار: داخل ۱۷، خارج ۱۳", () => {
  const counts = flatten(findDimension("attr-location").categories as FlatNode[]);
  assert.equal(counts.get("inside"), 17);
  assert.equal(counts.get("outside"), 13);
});

test("کشورها خودکار: افغانستان ۱۰، عراق ۲، پاکستان ۱", () => {
  const counts = flatten(findDimension("attr-location").categories as FlatNode[]);
  assert.equal(counts.get("af"), 10);
  assert.equal(counts.get("iq"), 2);
  assert.equal(counts.get("pk"), 1);
});

test("مقدار والد از جمع فرزندان ساخته می‌شود (۱۰+۲+۱=۱۳)", () => {
  const counts = flatten(findDimension("attr-location").categories as FlatNode[]);
  const sum = (counts.get("af") ?? 0) + (counts.get("iq") ?? 0) + (counts.get("pk") ?? 0);
  assert.equal(sum, counts.get("outside"));
});

test("جمع زیرگروه‌ها با والد برابر است — مغایرت ساختاراً ناممکن", () => {
  const counts = flatten(findDimension("attr-status").categories as FlatNode[]);
  assert.equal((counts.get("active") ?? 0) + (counts.get("inactive") ?? 0), result.total);
  const locations = flatten(findDimension("attr-location").categories as FlatNode[]);
  assert.equal((locations.get("inside") ?? 0) + (locations.get("outside") ?? 0), result.total);
});

test("تفکیک ترکیبی دقیق: فعال در افغانستان = ۸", () => {
  assert.equal(countByCombination(records, { "attr-status": "active", "attr-location": "af" }), 8);
});

test("تفکیک ترکیبی دقیق: غیرفعال در افغانستان = ۲", () => {
  assert.equal(countByCombination(records, { "attr-status": "inactive", "attr-location": "af" }), 2);
});

test("تفکیک ترکیبی دقیق: فعال در عراق = ۲ (پاسخ ممکن‌نبودِ مدل قبلی)", () => {
  assert.equal(countByCombination(records, { "attr-status": "active", "attr-location": "iq" }), 2);
});

test("ابعاد مستقل‌اند و با هم جمع نمی‌شوند", () => {
  const status = flatten(findDimension("attr-status").categories as FlatNode[]);
  const location = flatten(findDimension("attr-location").categories as FlatNode[]);
  assert.equal(status.get("active"), 25);
  assert.equal(location.get("inside"), 17);
  assert.notEqual(status.get("active"), location.get("inside"));
});

test("صفر واقعی از ثبت‌نشده تفکیک می‌شود", () => {
  const sparse = aggregateReport(
    [locationAttribute],
    records.filter((record) => record.values["attr-location"] === "af"),
  );
  const counts = flatten(sparse.dimensions[0].categories as FlatNode[]);
  assert.equal(counts.get("iq"), 0, "کشور بدون رکورد باید صفر باشد");
  assert.notEqual(counts.get("iq"), null);
  assert.equal(counts.get("af"), 10);
});

test("رکورد بی‌مقدار در شمارش نمی‌آید ولی داده را خراب نمی‌کند", () => {
  const withEmpty = aggregateReport(attributes, [
    ...records,
    { id: "rec-empty", label: "", position: 99, values: { "attr-status": "", "attr-location": null } },
  ]);
  const counts = flatten(withEmpty.dimensions[0].categories as FlatNode[]);
  assert.equal(counts.get("active"), 25);
  assert.equal(counts.get("inactive"), 5);
});

test("اعتبارسنجی: همهٔ رکوردهای سالم پذیرفته می‌شوند", () => {
  assert.deepEqual(validateRecords(attributes, records), []);
});

test("اعتبارسنجی: ویژگی بی‌مقدار رد می‌شود", () => {
  const issues = validateRecords(attributes, [{ label: "x", values: { "attr-status": "active" } }]);
  assert.equal(issues.length, 1);
  assert.match(issues[0].message, /مقدار انتخاب شود/);
});

test("اعتبارسنجی: مقدار متعلق به ویژگی دیگر رد می‌شود", () => {
  const issues = validateRecords(attributes, [
    { label: "x", values: { "attr-status": "af", "attr-location": "inside" } },
  ]);
  assert.equal(issues.length, 1);
  assert.match(issues[0].message, /معتبر نیست/);
});

test("اعتبارسنجی: ویژگی ناشناخته رد می‌شود", () => {
  const issues = validateRecords(attributes, [
    { label: "x", values: { "attr-status": "active", "attr-location": "inside", "attr-ghost": "z" } },
  ]);
  assert.equal(issues.length, 1);
  assert.match(issues[0].message, /ناشناخته/);
});

test("ترتیب ابعاد از position پیروی می‌کند", () => {
  assert.equal(result.dimensions[0].name, "وضعیت فعالیت");
  assert.equal(result.dimensions[1].name, "محل استقرار");
});

// ─────────────────────────────────────────────────────────────
// ورود گروهی مقادیر: کاربر یک‌جا می‌نویسد، سامانه درخت می‌سازد
// ─────────────────────────────────────────────────────────────

test("ورود گروهی: تورفتگی والد و فرزند می‌سازد (بدون تکرار نام والد)", () => {
  const parsed = parseIndentedValues(["داخل ایران", "خارج از ایران", "  افغانستان", "  عراق", "  پاکستان"].join("\n"));
  assert.deepEqual(parsed.values, [
    { label: "خارج از ایران", parentLabel: null },
    { label: "افغانستان", parentLabel: "خارج از ایران" },
    { label: "عراق", parentLabel: "خارج از ایران" },
    { label: "پاکستان", parentLabel: "خارج از ایران" },
    { label: "داخل ایران", parentLabel: null },
  ].sort((a, b) => parsed.values.findIndex((v) => v.label === a.label) - parsed.values.findIndex((v) => v.label === b.label)));
  assert.equal(parsed.values.find((v) => v.label === "افغانستان")?.parentLabel, "خارج از ایران");
});

test("ورود گروهی: فرم یک‌خطی «خارج از ایران: افغانستان، عراق» کار می‌کند", () => {
  const parsed = parseIndentedValues("داخل ایران\nخارج از ایران: افغانستان، عراق، پاکستان");
  const af = parsed.values.find((value) => value.label === "افغانستان");
  assert.equal(af?.parentLabel, "خارج از ایران");
  assert.equal(parsed.values.filter((value) => value.parentLabel === "خارج از ایران").length, 3);
});

test("ورود گروهی: والد ناموجود به سطح اول برمی‌گردد (داده گم نمی‌شود)", () => {
  const parsed = parseIndentedValues("  افغانستان");
  assert.equal(parsed.values[0].parentLabel, null);
  assert.equal(parsed.values[0].label, "افغانستان");
});

test("ورود گروهی: مقدار تکراری حذف و گزارش می‌شود", () => {
  const parsed = parseIndentedValues("فعال\nغیرفعال\nفعال");
  assert.equal(parsed.values.length, 2);
  assert.deepEqual(parsed.duplicates, ["فعال"]);
});

test("ورود گروهی: خط خالی و توضیح # نادیده گرفته می‌شوند", () => {
  const parsed = parseIndentedValues("# وضعیت فعالیت\n\nفعال\n\nغیرفعال");
  assert.deepEqual(parsed.values.map((value) => value.label), ["فعال", "غیرفعال"]);
});

test("ورود گروهی: خروجی ویرایشگر سازگار با تجمیع است", () => {
  const parsed = parseIndentedValues("فعال\nغیرفعال\nداخل ایران\nخارج از ایران: افغانستان، عراق");
  const rebuilt: AggregationAttribute = {
    id: "attr-location",
    name: "محل استقرار",
    position: 0,
    values: parsed.values.map((value, index) => ({
      id: value.label,
      label: value.label,
      parentId: value.parentLabel,
      position: index,
    })),
  };
  const sampleRecords: AggregationRecord[] = [
    { id: "r1", label: "a", position: 0, values: { "attr-location": "افغانستان" } },
    { id: "r2", label: "b", position: 1, values: { "attr-location": "افغانستان" } },
    { id: "r3", label: "c", position: 2, values: { "attr-location": "داخل ایران" } },
  ];
  const aggregated = aggregateReport([rebuilt], sampleRecords);
  const counts = flatten(aggregated.dimensions[0].categories as FlatNode[]);
  assert.equal(counts.get("خارج از ایران"), 2, "والد خودکار از فرزندان ساخته می‌شود");
  assert.equal(counts.get("افغانستان"), 2);
  assert.equal(counts.get("داخل ایران"), 1);
});

test("ورود گروهی: formatIndentedValues ساختار را برای ویرایش بازمی‌گرداند", () => {
  const source = [
    { label: "داخل ایران", parentLabel: null },
    { label: "خارج از ایران", parentLabel: null },
    { label: "افغانستان", parentLabel: "خارج از ایران" },
    { label: "عراق", parentLabel: "خارج از ایران" },
  ];
  const text = formatIndentedValues(source);
  const again = parseIndentedValues(text);
  assert.equal(again.values.length, 4);
  assert.equal(again.values.find((value) => value.label === "عراق")?.parentLabel, "خارج از ایران");
});


console.log(`\n${passed} آزمون موفق — تجمیع خودکار درست کار می‌کند.\n`);

