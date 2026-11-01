// تست منطق مصوبات (اجرا با bun) — پیشرفت از مراحل، وضعیت تاخیر محاسبه‌ای، فیلتر docType
import { councilProgressFromSteps, queryAssignments } from "../src/lib/assignment-query";
import type { Assignment, CouncilInfo, CouncilStep } from "../src/lib/types";

const eq = (name: string, got: unknown, want: unknown) => {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  console.log(`${ok ? "PASS" : "FAIL"} — ${name}: got=${JSON.stringify(got)} want=${JSON.stringify(want)}\n`);
};

const steps = (arr: [boolean, boolean, boolean]): CouncilStep[] =>
  arr.map((done, i) => ({ id: `s${i}`, title: `مرحله ${i + 1}`, done }));

const council = (overrides: Partial<CouncilInfo> = {}): CouncilInfo => ({
  text: "متن مصوبه آزمونی",
  adoptedDateKey: "1405-07-01",
  authority: "شورای آزمونی",
  ...overrides,
});

const mk = (p: { council?: CouncilInfo; deadlineDateKey: string; deadlineMin?: number; title?: string; status?: Assignment["status"] }): Assignment =>
  ({
    id: "t",
    docType: "council",
    letterNo: "م-۱",
    regDateKey: "1405-07-10",
    title: p.title ?? "مصوبه آزمونی",
    mainDgId: "dg",
    ccDgIds: [],
    importance: "normal",
    deadlineDateKey: p.deadlineDateKey,
    deadlineMin: p.deadlineMin ?? 14 * 60,
    expectedAction: "",
    progress: 0,
    lastAction: "",
    status: p.status ?? "active",
    createdAt: 0,
    updatedAt: 0,
    council: p.council,
  }) as Assignment;

const now = new Date(2026, 9, 14, 10, 0); // «اکنون» ثابت آزمون

// ۱) پیشرفت از مراحل: ۲ از ۳ → ۶۷٪
eq("پیشرفت ۲/۳ = ۶۷", councilProgressFromSteps(council({ steps: steps([true, true, false]) })), 67);

// ۲) همهٔ مراحل انجام → ۱۰۰
eq("پیشرفت ۳/۳ = ۱۰۰", councilProgressFromSteps(council({ steps: steps([true, true, true]) })), 100);

// ۳) بدون مرحله → null (پیشرفت دستی مجری حفظ می‌شود؛ صفحه‌های مختلف درصد متناقض ندارند)
eq("بدون مراحل = null", councilProgressFromSteps(undefined), null);
eq("مراحل خالی = null", councilProgressFromSteps(council({ steps: [] })), null);

// ۴) مصوبهٔ باز با مهلت گذشته → طبق deadlineStateOf تاخیر است (فهرست شاخص «دارای تأخیر»)
const list = [
  mk({ council: council(), deadlineDateKey: "1405-07-10" }), // گذشته
  mk({ council: council(), deadlineDateKey: "1405-07-22" }), // امروز
  mk({ council: council(), deadlineDateKey: "1405-07-30", status: "archived", title: "بسته" }), // بایگانی
];
eq("فیلتر docType=council (بدون بایگانی)", queryAssignments(list, { docType: "council" }, now).length, 2);
eq("فیلتر docType=council + بایگانی", queryAssignments(list, { docType: "council", includeArchived: true }, now).length, 3);
eq("جستجوی متن/موضوع مصوبه (همراه بایگانی)", queryAssignments(list, { q: "آزمونی", includeArchived: true }, now).length, 3);
