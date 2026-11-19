/**
 * آزمون تبدیل «ردیف‌های گروه» به ساختار سلسله‌مراتبی.
 *
 * چرا این آزمون مهم است: کل سادگی ویرایشگر به این تبدیل وابسته است. اگر
 * یک ردیف گروه به‌درستی به «والد + فرزندان» باز نشود، کاربر فکر می‌کند
 * کشورها را ثبت کرده ولی سامانه آن‌ها را مستقل می‌شمارد و «خارج از ایران»
 * صفر می‌ماند.
 */

type DraftGroup = { id: string; name: string; members: string };

function groupsToValues(groups: DraftGroup[]): { label: string; parentLabel: string | null }[] {
  const values: { label: string; parentLabel: string | null }[] = [];
  const seen = new Set<string>();
  const push = (label: string, parentLabel: string | null) => {
    const clean = label.trim().replace(/\s+/g, " ");
    if (!clean || seen.has(clean)) return;
    seen.add(clean);
    values.push({ label: clean, parentLabel });
  };
  for (const group of groups) {
    const name = group.name.trim().replace(/\s+/g, " ");
    const members = group.members
      .split(/[،,\n]/)
      .map((member) => member.trim())
      .filter(Boolean);
    if (name) push(name, null);
    if (!name) {
      for (const member of members) push(member, null);
      continue;
    }
    for (const member of members) push(member, name);
  }
  return values;
}

let failures = 0;
const check = (id: string, title: string, condition: boolean, detail = "") => {
  console.log(`${condition ? "PASS" : "FAIL"}  ${id}  ${title}${detail ? `  [${detail}]` : ""}`);
  if (!condition) failures += 1;
};

// G1 — مثال دقیق کاربر: یک ردیف گروه، سه کشور
const location = groupsToValues([
  { id: "1", name: "داخل ایران", members: "" },
  { id: "2", name: "خارج از ایران", members: "افغانستان، عراق، پاکستان" },
]);
check("G1", "خارج از ایران یک والد + سه فرزند", location.length === 5, `count=${location.length}`);
check(
  "G2",
  "افغانستان فرزند «خارج از ایران» است",
  location.find((value) => value.label === "افغانستان")?.parentLabel === "خارج از ایران",
);
check(
  "G3",
  "«خارج از ایران» خودش والد سطح اول است",
  location.find((value) => value.label === "خارج از ایران")?.parentLabel === null,
);
check(
  "G4",
  "«داخل ایران» بدون فرزند و سطح اول",
  location.find((value) => value.label === "داخل ایران")?.parentLabel === null &&
    !location.some((value) => value.parentLabel === "داخل ایران"),
);

// G5 — جداکنندهٔ انگلیسی هم پذیرفته می‌شود
const comma = groupsToValues([{ id: "1", name: "خارج", members: "افغانستان, عراق" }]);
check("G5", "ویرگول انگلیسی هم جداکننده است", comma.length === 3, `count=${comma.length}`);

// G6 — ردیف بدون نام: هر عضو مستقل
const flat = groupsToValues([{ id: "1", name: "", members: "فعال، غیرفعال" }]);
check("G6", "ردیف بی‌نام اعضا را مستقل می‌کند", flat.length === 2 && flat.every((v) => v.parentLabel === null));

// G7 — تکرار حذف می‌شود
const dup = groupsToValues([
  { id: "1", name: "خارج", members: "افغانستان" },
  { id: "2", name: "", members: "افغانستان" },
]);
check("G7", "مقدار تکراری حذف می‌شود", dup.length === 2, `count=${dup.length}`);

// G8 — فاصله‌های اضافی و نویسهٔ نیم‌فاصله سالم می‌مانند
const spaces = groupsToValues([{ id: "1", name: "  خارج   از ایران ", members: " افغانستان " }]);
check(
  "G8",
  "فاصله‌های اضافی نرمال می‌شوند",
  spaces[0].label === "خارج از ایران" && spaces[1].label === "افغانستان",
);

// G9 — ساختار خالی
check("G9", "ورودی خالی مقدار نمی‌سازد", groupsToValues([]).length === 0);

// G10 — سه گروه، هر کدام با اعضا
const three = groupsToValues([
  { id: "1", name: "الف", members: "۱، ۲" },
  { id: "2", name: "ب", members: "۳" },
  { id: "3", name: "ج", members: "" },
]);
check("G10", "سه گروه با مجموع ۶ مقدار", three.length === 6, `count=${three.length}`);

console.log(`\n${failures === 0 ? "همه موفق" : `${failures} شکست`}`);
if (failures > 0) process.exit(1);
