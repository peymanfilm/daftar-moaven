"use client";

// ============================================================================
// ثبت آمار اداره‌ها — ویزارد گام‌به‌گام
//
// چرا بازنویسی شد: نسخهٔ قبلی همهٔ مفاهیم را روی یک صفحه ریخته بود —
// انتخاب اداره، ساخت موضوع، ویرایش ساختار، جدول رکوردها، پیش‌نمایش تجمیع،
// تاریخ مرجع، منبع و توضیحات. کاربر نمی‌دانست از کجا شروع کند و کدام دکمه
// کار بعدی است.
//
// اکنون چهار گام روشن با نوار پیشرفت و یک اقدام اصلی در هر گام:
//
//   ۱. اداره     — کدام اداره کل؟
//   ۲. موضوع     — چه چیزی را می‌شماریم؟ (موضوع موجود یا جدید)
//   ۳. دسته‌بندی — بر چه اساس تفکیک شود؟ (فقط اگر تعریف نشده باشد)
//   ۴. ثبت       — ردیف‌ها را وارد کنید؛ سامانه جمع‌ها را می‌سازد
//
// قواعد طراحی پروژه: تخت (بدون سایه/گرادیان)، RTL، توکن‌های رنگ، آیکون
// lucide-react، اعداد فارسی با .num، پوشش وب و موبایل با یک رابط.
// ============================================================================

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  Check,
  CheckCircle2,
  Layers,
  ListPlus,
  Plus,
  RefreshCw,
  Settings2,
  Trash2,
  TriangleAlert,
} from "lucide-react";
import { apiRequest, errorMessage } from "@/lib/api";
import { parseJalaliDate } from "@/lib/assignment-import";
import { toFa } from "@/lib/format";
import { dateToKey, fmtJDate, keyToDate } from "@/lib/jalali";
import { dayKeyInTz } from "@/lib/now";
import {
  formatIndentedValues,
  parseIndentedValues,
  type AggregationDimension,
} from "@/lib/statistics-aggregation";

type Value = { id: string; label: string; parentId: string | null; position: number };
type Attribute = { id: string; name: string; position: number; values: Value[] };
type Topic = {
  id: string;
  unitId: string;
  title: string;
  unitLabel: string;
  revision: number;
  attributes?: Attribute[];
};
type RecordRow = { id: string; label: string; position: number; values: Record<string, string> };
type Overview = { units: { id: string; name: string }[]; writable: string[]; topics: Topic[] };
type Detail = { topic: Topic; attributes: Attribute[]; writable: boolean; records: RecordRow[] };

/** دسته در ویرایشگر: نام یک‌بار + اعضا با ویرگول */
type DraftGroup = { id: string; name: string; members: string };
type DraftAttribute = {
  id: string;
  name: string;
  mode: "groups" | "text";
  groups: DraftGroup[];
  text: string;
};

const field =
  "min-h-12 w-full rounded-xl border border-cborder bg-ccard px-3 text-sm text-ctext placeholder:text-cmuted";
const button =
  "inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-cborder px-4 text-sm font-bold text-ctext disabled:opacity-50";
const primary =
  "inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-cprimary px-5 text-sm font-bold text-white disabled:opacity-50";
const card = "rounded-2xl border border-cborder bg-ccard p-4";

const newId = (prefix: string) => `${prefix}-${Math.random().toString(36).slice(2, 10)}`;

const referenceDateLocal = (date: string) => {
  const [year, month, day] = date.slice(0, 10).split("-").map(Number);
  return new Date(year, month - 1, day, 12);
};
const jalali = (date: string) => fmtJDate(dateToKey(referenceDateLocal(date)));

/**
 * تبدیل ردیف‌های گروه به فهرست مقادیر (برچسب + والد).
 *
 * هستهٔ سادگی: کاربر نام دسته را یک‌بار می‌نویسد و اعضا را با ویرگول
 * جدا می‌کند. این تابع همان یک ردیف را به «یک والد + n فرزند» باز می‌کند،
 * پس سرور همان ساختار سلسله‌مراتبی را می‌گیرد و منطق تجمیع و تاریخچه
 * دست‌نخورده می‌ماند.
 *
 * ردیف بدون اعضا یک مقدار مستقل می‌سازد؛ مثلاً «داخل ایران».
 */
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

/** تبدیل مقادیر موجود به ردیف‌های گروه — برای پر کردن ویرایشگر از ساختار فعلی */
function valuesToGroups(values: { label: string; parentLabel: string | null }[]): DraftGroup[] {
  const groups: DraftGroup[] = [];
  for (const value of values.filter((item) => !item.parentLabel)) {
    const children = values
      .filter((item) => item.parentLabel === value.label)
      .map((item) => item.label);
    groups.push({ id: newId("g"), name: value.label, members: children.join("، ") });
  }
  return groups;
}

/**
 * عمق درخت مقادیر — برای تصمیم «گروه‌ها» یا «متن تورفته».
 *
 * اگر ساختار موجود سه سطح یا بیشتر داشته باشد، حالت گروه‌ها آن را از دست
 * می‌دهد؛ پس ویرایشگر خودکار به حالت متنی می‌رود تا دادهٔ کاربر ناقص نشود.
 */
function valuesDepth(values: { label: string; parentLabel: string | null }[]): number {
  const parentOf = new Map<string, string | null>();
  for (const value of values) parentOf.set(value.label, value.parentLabel);
  let max = 0;
  for (const value of values) {
    let depth = 0;
    let cursor: string | null | undefined = value.parentLabel;
    const seen = new Set<string>();
    while (cursor && depth < 20 && !seen.has(cursor)) {
      seen.add(cursor);
      depth += 1;
      cursor = parentOf.get(cursor) ?? null;
    }
    max = Math.max(max, depth);
  }
  return max + 1;
}

/** گزینه‌های یک ویژگی با تودرتویی بصری برای زیرگروه‌ها */
function valueOptions(attribute: Attribute) {
  const childrenOf = new Map<string | null, Value[]>();
  for (const value of attribute.values) {
    const bucket = childrenOf.get(value.parentId) ?? [];
    bucket.push(value);
    childrenOf.set(value.parentId, bucket);
  }
  const options: { id: string; label: string; depth: number }[] = [];
  const walk = (parentId: string | null, depth: number) => {
    for (const value of (childrenOf.get(parentId) ?? []).slice().sort((a, b) => a.position - b.position)) {
      options.push({ id: value.id, label: value.label, depth });
      walk(value.id, depth + 1);
    }
  };
  walk(null, 0);
  return options;
}

/**
 * نمایش درختی یک بُعد تجمیع‌شده.
 *
 * چرا درخت: زیرگروه‌ها (کشورها زیر «خارج از ایران») باید با تودرتویی
 * بصری دیده شوند تا کاربر بفهمد «خارج از ایران ۱۳» از جمع کشورها آمده،
 * نه عددی جدا که دستی وارد شده است.
 *
 * نمودار تنها راه دسترسی به مقدار نیست: عدد دقیق و درصد متنی هم نوشته
 * می‌شود (الزام دسترس‌پذیری پروژه).
 */
function TreeNodes({
  nodes,
  unitLabel,
  total,
  depth = 0,
}: {
  nodes: AggregationDimension["categories"];
  unitLabel: string;
  total: number;
  depth?: number;
}) {
  if (nodes.length === 0) return null;
  return (
    <ul className={depth > 0 ? "mt-1.5 space-y-2 border-r border-cborder pr-3" : "mt-2 space-y-2"}>
      {nodes.map((node) => {
        const share = total > 0 && node.value !== null ? Math.round((node.value / total) * 100) : null;
        return (
          <li key={node.id}>
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <span className="text-sm leading-6 text-ctext">{node.name}</span>
              <span className="num text-sm font-bold text-ctext">
                {node.value === null ? "ثبت نشده" : `${toFa(node.value)} ${unitLabel}`}
                {share !== null && (
                  <span className="ms-2 text-xs font-normal text-cmuted">{toFa(share)}٪</span>
                )}
              </span>
            </div>
            {share !== null && (
              <div aria-hidden="true" className="my-1 h-1.5 overflow-hidden rounded-full bg-ccard2">
                <div
                  className="h-full rounded-full bg-cprimary"
                  style={{ width: `${Math.min(100, share)}%` }}
                />
              </div>
            )}
            <TreeNodes nodes={node.children} unitLabel={unitLabel} total={total} depth={depth + 1} />
          </li>
        );
      })}
    </ul>
  );
}

/** پیش‌نمایش ساختار درک‌شده — تا کاربر پیش از ذخیره مطمئن شود */
function DraftPreview({ values }: { values: { label: string; parentLabel: string | null }[] }) {
  const childrenOf = new Map<string | null, string[]>();
  for (const value of values) {
    const bucket = childrenOf.get(value.parentLabel) ?? [];
    bucket.push(value.label);
    childrenOf.set(value.parentLabel, bucket);
  }
  const render = (parent: string | null, depth: number) => {
    if (depth > 20) return null;
    const items = childrenOf.get(parent) ?? [];
    if (items.length === 0) return null;
    return (
      <ul className={depth > 0 ? "mt-1 space-y-1 border-r border-cborder pr-3" : "mt-1 space-y-1"}>
        {items.map((label) => (
          <li key={`${depth}-${label}`} className="text-sm leading-6 text-ctext">
            {label}
            {render(label, depth + 1)}
          </li>
        ))}
      </ul>
    );
  };
  return <div>{render(null, 0)}</div>;
}

/** نوار گام‌ها — کاربر همیشه می‌داند کجاست و چند گام مانده */
function StepBar({
  steps,
  current,
  onGo,
}: {
  steps: { key: string; title: string }[];
  current: number;
  onGo: (index: number) => void;
}) {
  return (
    <ol className="flex flex-wrap items-center gap-1.5" aria-label="گام‌های ثبت آمار">
      {steps.map((step, index) => {
        const done = index < current;
        const active = index === current;
        return (
          <li key={step.key} className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => onGo(index)}
              aria-current={active ? "step" : undefined}
              disabled={index > current}
              className={
                "inline-flex min-h-10 items-center gap-2 rounded-xl border px-3 text-xs font-bold transition-colors disabled:cursor-not-allowed disabled:opacity-40 " +
                (active
                  ? "border-cprimary bg-cprimary-soft text-cprimary"
                  : done
                    ? "border-cborder bg-ccard text-csoft"
                    : "border-cborder bg-ccard text-cmuted")
              }
            >
              <span
                className={
                  "num flex h-5 w-5 items-center justify-center rounded-full text-[11px] " +
                  (active ? "bg-cprimary text-white" : done ? "bg-cprimary-soft text-cprimary" : "bg-ccard2 text-cmuted")
                }
              >
                {done ? <Check size={12} aria-hidden /> : toFa(index + 1)}
              </span>
              {step.title}
            </button>
            {index < steps.length - 1 && (
              <span aria-hidden="true" className="h-px w-4 bg-cborder" />
            )}
          </li>
        );
      })}
    </ol>
  );
}

// ============================================================================
// اجزای گام‌ها
// ============================================================================

/** سرصفحهٔ گام: عنوان + توضیح یک‌خطی + اقدام اصلی سمت چپ */
function StepHeader({
  icon,
  title,
  hint,
  action,
}: {
  icon: React.ReactNode;
  title: string;
  hint: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div className="flex items-start gap-2.5">
        <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-cprimary-soft text-cprimary">
          {icon}
        </span>
        <div>
          <h3 className="text-sm font-bold text-ctext">{title}</h3>
          <p className="mt-0.5 text-xs leading-5 text-cmuted">{hint}</p>
        </div>
      </div>
      {action}
    </div>
  );
}

/** پیام‌های وضعیت با آیکون — خطا و موفقیت هرگز بی‌نشانه نیستند */
function Banner({ tone, children }: { tone: "error" | "success" | "info"; children: React.ReactNode }) {
  if (!children) return null;
  const styles =
    tone === "error"
      ? "border-cdanger/40 bg-cdanger/10 text-cdanger"
      : tone === "success"
        ? "border-cprimary/40 bg-cprimary-soft text-cprimary"
        : "border-cborder bg-ccard2 text-csoft";
  const Icon = tone === "error" ? TriangleAlert : tone === "success" ? CheckCircle2 : Layers;
  return (
    <div className={`flex items-start gap-2 rounded-xl border px-3 py-2.5 text-xs leading-6 ${styles}`} role="status">
      <Icon size={15} className="mt-0.5 shrink-0" aria-hidden />
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}



/**
 * ویرایشگر یک ویژگی.
 *
 * حالت پیش‌فرض «گروه‌ها» است: کاربر نام دسته را یک‌بار می‌نویسد و اعضا را
 * با ویرگول جدا می‌کند. این همان چیزی است که برای «خارج از ایران» +
 * «افغانستان، عراق، پاکستان» لازم است — دو ردیف، نه چهار ردیف با تکرار والد.
 *
 * حالت «متن پیشرفته» فقط برای ساختارهای سه‌سطحی یا بیشتر است و برای همین
 * پشت یک دکمه پنهان شده تا کاربر عادی با آن روبه‌رو نشود.
 */
function AttributeEditor({
  attribute,
  onChange,
  onRemove,
}: {
  attribute: DraftAttribute;
  onChange: (next: DraftAttribute) => void;
  onRemove: () => void;
}) {
  const values = attribute.mode === "groups" ? groupsToValues(attribute.groups) : parseIndentedValues(attribute.text).values;
  const duplicates = attribute.mode === "text" ? parseIndentedValues(attribute.text).duplicates : [];

  const patchGroup = (index: number, patch: Partial<DraftGroup>) =>
    onChange({
      ...attribute,
      groups: attribute.groups.map((group, position) => (position === index ? { ...group, ...patch } : group)),
    });

  return (
    <div className="rounded-xl border border-cborder bg-ccard2 p-3">
      <div className="flex flex-wrap items-center gap-2">
        <input
          className={field + " min-w-[10rem] flex-1"}
          value={attribute.name}
          onChange={(event) => onChange({ ...attribute, name: event.target.value })}
          placeholder="نام ویژگی (مثلاً محل استقرار)"
          aria-label="نام ویژگی"
        />
        <button
          type="button"
          className={button}
          onClick={() => onChange({ ...attribute, mode: attribute.mode === "groups" ? "text" : "groups" })}
        >
          {attribute.mode === "groups" ? "متن پیشرفته" : "حالت ساده"}
        </button>
        <button type="button" className={button} aria-label="حذف ویژگی" onClick={onRemove}>
          <Trash2 size={14} aria-hidden />
        </button>
      </div>

      {attribute.mode === "groups" ? (
        <div className="mt-2 space-y-2">
          <div className="hidden gap-2 text-[11px] font-bold text-cmuted sm:grid sm:grid-cols-[12rem_1fr_2.5rem]">
            <span>نام دسته</span>
            <span>اعضا (با ویرگول جدا کنید)</span>
            <span />
          </div>
          {attribute.groups.map((group, index) => (
            <div key={group.id} className="grid gap-2 sm:grid-cols-[12rem_1fr_2.5rem]">
              <input
                className={field}
                value={group.name}
                onChange={(event) => patchGroup(index, { name: event.target.value })}
                placeholder="خارج از ایران"
                aria-label="نام دسته"
              />
              <input
                className={field}
                value={group.members}
                onChange={(event) => patchGroup(index, { members: event.target.value })}
                placeholder="افغانستان، عراق، پاکستان"
                aria-label="اعضای دسته"
              />
              <button
                type="button"
                className={button}
                aria-label="حذف دسته"
                onClick={() =>
                  onChange({ ...attribute, groups: attribute.groups.filter((_, position) => position !== index) })
                }
              >
                <Trash2 size={14} aria-hidden />
              </button>
            </div>
          ))}
          <button
            type="button"
            className={button}
            onClick={() =>
              onChange({
                ...attribute,
                groups: [...attribute.groups, { id: newId("g"), name: "", members: "" }],
              })
            }
          >
            <Plus size={14} aria-hidden />
            افزودن دسته
          </button>
        </div>
      ) : (
        <div className="mt-2 space-y-2">
          <textarea
            className={field + " min-h-28 py-2 font-mono text-xs leading-6"}
            value={attribute.text}
            onChange={(event) => onChange({ ...attribute, text: event.target.value })}
            placeholder={"داخل ایران\nخارج از ایران\n  افغانستان\n  عراق"}
            aria-label="ساختار متنی"
          />
          <p className="text-[11px] leading-5 text-cmuted">
            هر خط یک مقدار؛ دو فاصله در ابتدای خط = یک سطح پایین‌تر. فرم یک‌خطی هم کار می‌کند:{" "}
            <span className="font-mono">خارج از ایران: افغانستان، عراق</span>
          </p>
        </div>
      )}

      {duplicates.length > 0 && (
        <p className="mt-2 text-[11px] text-cdanger">مقدار تکراری نادیده گرفته می‌شود: {duplicates.join("، ")}</p>
      )}

      {values.length > 0 && (
        <details className="mt-2">
          <summary className="cursor-pointer text-[11px] font-bold text-cprimary">
            پیش‌نمایش ساختار ({toFa(values.length)} مقدار)
          </summary>
          <div className="mt-1.5 rounded-lg border border-cborder bg-ccard p-2.5">
            <DraftPreview values={values} />
          </div>
        </details>
      )}
    </div>
  );
}


export function StatisticsAggregate({ onDirtyChange }: { onDirtyChange?: (dirty: boolean) => void }) {
  const [overview, setOverview] = useState<Overview | null>(null);
  const [unitId, setUnitId] = useState("");
  const [detail, setDetail] = useState<Detail | null>(null);
  const [rows, setRows] = useState<RecordRow[]>([]);
  const [dateText, setDateText] = useState(fmtJDate(dayKeyInTz()));
  const [description, setDescription] = useState("");
  const [source, setSource] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  // ساخت موضوع
  const [newTitle, setNewTitle] = useState("");
  const [newUnitLabel, setNewUnitLabel] = useState("مورد");

  // افزودن رکورد
  const [formLabel, setFormLabel] = useState("");
  const [formValues, setFormValues] = useState<Record<string, string>>({});

  // ویرایشگر دسته‌بندی
  const [structureOpen, setStructureOpen] = useState(false);
  const [draft, setDraft] = useState<DraftAttribute[]>([]);

  useEffect(() => {
    onDirtyChange?.(rows.length > 0 || structureOpen);
  }, [rows.length, structureOpen, onDirtyChange]);

  const loadOverview = useCallback(async () => {
    setBusy(true);
    try {
      setOverview(await apiRequest<Overview>("/api/statistics/aggregate", "GET"));
      setError("");
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }, []);

  const openTopic = useCallback(async (topicId: string) => {
    setBusy(true);
    try {
      const data = await apiRequest<Detail>("/api/statistics/aggregate", "GET", { query: { topicId } });
      setDetail(data);
      setRows([]);
      setFormLabel("");
      setFormValues({});
      setDescription("");
      setSource("");
      setStructureOpen(data.attributes.length === 0);
      const labelOf = new Map<string, string>();
      for (const attribute of data.attributes) {
        for (const value of attribute.values) labelOf.set(value.id, value.label);
      }
      setDraft(
        data.attributes.map((attribute) => {
          const values = attribute.values.map((value) => ({
            label: value.label,
            parentLabel: value.parentId ? labelOf.get(value.parentId) ?? null : null,
          }));
          return {
            id: newId("a"),
            name: attribute.name,
            mode: valuesDepth(values) > 2 ? "text" : "groups",
            groups: valuesToGroups(values),
            text: formatIndentedValues(values),
          };
        }),
      );
      setError("");
      setNotice("");
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }, []);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  const units = overview?.units ?? [];
  const writable = new Set(overview?.writable ?? []);
  const topics = detail ? [] : (overview?.topics ?? []).filter((topic) => topic.unitId === unitId);
  const attributes = detail?.attributes ?? [];
  const canWrite = unitId ? writable.has(unitId) : false;
  const unitLabel = detail?.topic.unitLabel ?? "";

  const step: number = !unitId ? 0 : !detail ? 1 : attributes.length === 0 ? 2 : 3;
  const steps = [
    { key: "unit", title: "اداره" },
    { key: "topic", title: "موضوع" },
    { key: "structure", title: "دسته‌بندی" },
    { key: "records", title: "ثبت" },
  ];
  const goTo = (index: number) => {
    if (index === 0) {
      setUnitId("");
      setDetail(null);
      setRows([]);
    } else if (index === 1) {
      setDetail(null);
      setRows([]);
    }
  };

  // ── پیش‌نمایش زنده: همان الگوریتم تجمیع سرور، فقط برای نمایش ──
  const preview = useMemo<AggregationDimension[]>(() => {
    if (!attributes.length || rows.length === 0) return [];
    const out: AggregationDimension[] = [];
    for (const attribute of attributes) {
      const byId = new Map(attribute.values.map((value) => [value.id, value]));
      const counts = new Map<string, number>();
      for (const row of rows) {
        const valueId = row.values[attribute.id];
        if (!valueId) continue;
        const seen = new Set<string>();
        let cursor = byId.get(valueId);
        while (cursor && !seen.has(cursor.id)) {
          seen.add(cursor.id);
          counts.set(cursor.id, (counts.get(cursor.id) ?? 0) + 1);
          cursor = cursor.parentId ? byId.get(cursor.parentId) : undefined;
        }
      }
      const build = (parentId: string | null): AggregationDimension["categories"] =>
        attribute.values
          .filter((value) => (value.parentId ?? null) === parentId)
          .sort((a, b) => a.position - b.position)
          .map((value) => ({
            id: value.id,
            name: value.label,
            value: counts.get(value.id) ?? 0,
            exhaustive: true,
            children: build(value.id),
          }));
      out.push({ id: attribute.id, name: attribute.name, exhaustive: true, categories: build(null) });
    }
    return out;
  }, [attributes, rows]);

  // ── گام ۱: انتخاب اداره ──
  const chooseUnit = (id: string) => {
    setUnitId(id);
    setDetail(null);
    setRows([]);
    setError("");
    setNotice("");
  };

  // ── گام ۲: ساخت موضوع ──
  const createTopic = async () => {
    const title = newTitle.trim();
    const label = newUnitLabel.trim();
    if (!title) {
      setError("عنوان موضوع را وارد کنید");
      return;
    }
    if (!label) {
      setError("واحد شمارش را وارد کنید (مثلاً انجمن، نفر، پرونده)");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const created = await apiRequest<{ topic: Topic }>("/api/statistics", "POST", {
        body: { action: "topic", unitId, title, unitLabel: label },
      });
      setNewTitle("");
      await loadOverview();
      await openTopic(created.topic.id);
      setNotice(`موضوع «${title}» ساخته شد. اکنون دسته‌بندی‌ها را تعریف کنید.`);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  // ── گام ۳: ذخیرهٔ ساختار دسته‌بندی ──
  const draftValues = (attribute: DraftAttribute) =>
    attribute.mode === "groups" ? groupsToValues(attribute.groups) : parseIndentedValues(attribute.text).values;

  const saveStructure = async () => {
    if (!detail) return;
    const payload: { name: string; values: { label: string; parentLabel: string | null }[] }[] = [];
    for (const attribute of draft) {
      const name = attribute.name.trim();
      if (!name) {
        setError("نام هر دسته‌بندی را وارد کنید");
        return;
      }
      const values = draftValues(attribute);
      if (values.length === 0) {
        setError(`برای «${name}» حداقل یک مقدار وارد کنید`);
        return;
      }
      payload.push({ name, values });
    }
    if (payload.length === 0) {
      setError("حداقل یک دسته‌بندی لازم است");
      return;
    }
    setBusy(true);
    setError("");
    try {
      await apiRequest("/api/statistics/aggregate", "POST", {
        body: { action: "attributes", topicId: detail.topic.id, attributes: payload },
      });
      await openTopic(detail.topic.id);
      setStructureOpen(false);
      setNotice("دسته‌بندی ذخیره شد. اکنون ردیف‌ها را وارد کنید.");
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  // ── گام ۴: افزودن رکورد ──
  const addRow = () => {
    if (!detail) return;
    const missing = attributes.find((attribute) => !formValues[attribute.id]);
    if (missing) {
      setError(`برای «${missing.name}» یک گزینه انتخاب کنید`);
      return;
    }
    const label = formLabel.trim() || `${toFa(rows.length + 1)}`;
    setRows((current) => [
      ...current,
      { id: newId("r"), label, position: current.length, values: { ...formValues } },
    ]);
    setFormLabel("");
    setFormValues({});
    setError("");
  };

  const removeRow = (id: string) => setRows((current) => current.filter((row) => row.id !== id));

  const submit = async () => {
    if (!detail) return;
    if (rows.length === 0) {
      setError("حداقل یک ردیف وارد کنید");
      return;
    }
    const key = parseJalaliDate(dateText);
    if (key === "empty" || key === null) {
      setError("تاریخ مرجع را به شکل ۱۴۰۵/۰۸/۲۴ وارد کنید");
      return;
    }
    const gregorian = keyToDate(key);
    const referenceDate = `${gregorian.getFullYear()}-${String(gregorian.getMonth() + 1).padStart(2, "0")}-${String(
      gregorian.getDate(),
    ).padStart(2, "0")}`;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const result = await apiRequest<{ total: number }>("/api/statistics/aggregate", "POST", {
        body: {
          action: "records",
          topicId: detail.topic.id,
          expectedRevision: detail.topic.revision,
          referenceDate,
          records: rows.map((row) => ({ label: row.label, values: row.values })),
          description,
          source,
        },
      });
      setRows([]);
      await loadOverview();
      await openTopic(detail.topic.id);
      setNotice(`ثبت شد: ${toFa(result.total)} ${detail.topic.unitLabel}. جمع‌ها خودکار ساخته شدند.`);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  // ==========================================================================
  // رندر
  // ==========================================================================
  return (
    <section className="space-y-4" dir="rtl">
      {/* سرصفحه و نوار گام‌ها */}
      <div className="space-y-3 rounded-2xl border border-cborder bg-ccard p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="flex items-center gap-2 text-base font-bold text-ctext">
              <ListPlus size={18} className="text-cprimary" aria-hidden />
              ثبت آمار اداره‌ها
            </h2>
            <p className="mt-1 text-xs leading-5 text-cmuted">
              ردیف‌ها را وارد کنید؛ سامانه کل و همهٔ تفکیک‌ها را خودکار می‌سازد.
            </p>
          </div>
          <button type="button" className={button} disabled={busy} onClick={() => void loadOverview()}>
            <RefreshCw size={14} className={busy ? "animate-spin" : ""} aria-hidden />
            تازه‌سازی
          </button>
        </div>
        <StepBar steps={steps} current={step} onGo={goTo} />
      </div>

      <Banner tone="error">{error}</Banner>
      <Banner tone="success">{notice}</Banner>

      {/* ── گام ۱: اداره ── */}
      {step === 0 && (
        <div className={card}>
          <StepHeader
            icon={<Building2 size={17} aria-hidden />}
            title="کدام اداره کل؟"
            hint="فقط اداره‌هایی نمایش داده می‌شوند که به شما تخصیص داده شده است."
          />
          {busy && !overview ? (
            <p className="mt-4 text-sm text-cmuted">در حال بارگذاری…</p>
          ) : units.length === 0 ? (
            <div className="mt-4 rounded-xl border border-cborder bg-ccard2 p-4">
              <p className="text-sm font-bold text-ctext">هیچ اداره‌ای به شما تخصیص داده نشده است</p>
              <p className="mt-1 text-xs leading-6 text-cmuted">
                برای ثبت آمار، ابتدا باید ادارهٔ کل ساخته و دسترسی آن به شما داده شود.
                این کار از پنل مدیریت انجام می‌شود.
              </p>
            </div>
          ) : (
            <ul className="mt-4 grid gap-2 sm:grid-cols-2">
              {units.map((unit) => (
                <li key={unit.id}>
                  <button
                    type="button"
                    onClick={() => chooseUnit(unit.id)}
                    className="flex w-full items-center justify-between gap-2 rounded-xl border border-cborder bg-ccard px-3 py-3 text-right transition-colors hover:border-cprimary hover:bg-cprimary-soft"
                  >
                    <span className="text-sm font-bold text-ctext">{unit.name}</span>
                    <span className="flex items-center gap-2">
                      {writable.has(unit.id) ? (
                        <span className="rounded-md bg-cprimary-soft px-2 py-0.5 text-[11px] font-bold text-cprimary">
                          قابل ثبت
                        </span>
                      ) : (
                        <span className="rounded-md bg-ccard2 px-2 py-0.5 text-[11px] text-cmuted">فقط مشاهده</span>
                      )}
                      <ArrowLeft size={15} className="text-cmuted" aria-hidden />
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}


      {/* ── گام ۲: موضوع ── */}
      {step === 1 && (
        <div className="space-y-4">
          <div className={card}>
            <StepHeader
              icon={<Layers size={17} aria-hidden />}
              title="چه چیزی را می‌شماریم؟"
              hint={`اداره: ${units.find((unit) => unit.id === unitId)?.name ?? ""}`}
              action={
                <button type="button" className={button} onClick={() => goTo(0)}>
                  <ArrowRight size={14} aria-hidden />
                  تغییر اداره
                </button>
              }
            />
            {topics.length === 0 ? (
              <p className="mt-4 rounded-xl border border-cborder bg-ccard2 px-3 py-2.5 text-xs leading-6 text-csoft">
                هنوز موضوعی برای این اداره تعریف نشده است. از بخش پایین یک موضوع جدید بسازید.
              </p>
            ) : (
              <ul className="mt-4 grid gap-2 sm:grid-cols-2">
                {topics.map((topic) => (
                  <li key={topic.id}>
                    <button
                      type="button"
                      onClick={() => void openTopic(topic.id)}
                      className="flex w-full items-center justify-between gap-2 rounded-xl border border-cborder bg-ccard px-3 py-3 text-right transition-colors hover:border-cprimary hover:bg-cprimary-soft"
                    >
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-bold text-ctext">{topic.title}</span>
                        <span className="mt-0.5 block text-[11px] text-cmuted">
                          واحد: {topic.unitLabel}
                          {(topic.attributes?.length ?? 0) > 0
                            ? ` · ${toFa(topic.attributes?.length ?? 0)} دسته‌بندی`
                            : " · بدون دسته‌بندی"}
                        </span>
                      </span>
                      <ArrowLeft size={15} className="shrink-0 text-cmuted" aria-hidden />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {canWrite && (
            <div className={card}>
              <StepHeader
                icon={<Plus size={17} aria-hidden />}
                title="موضوع جدید"
                hint="مثلاً «پایان‌نامه‌های در دست اجرا»، «انجمن‌های علمی»، «طرح‌های پژوهشی»."
              />
              <div className="mt-4 grid gap-2 sm:grid-cols-[1fr_10rem_auto]">
                <label className="block">
                  <span className="mb-1 block text-xs font-bold text-csoft">عنوان موضوع</span>
                  <input
                    className={field}
                    value={newTitle}
                    onChange={(event) => setNewTitle(event.target.value)}
                    placeholder="پایان‌نامه‌های در دست اجرا"
                  />
                </label>
                <label className="block">
                  <span className="mb-1 block text-xs font-bold text-csoft">واحد شمارش</span>
                  <input
                    className={field}
                    value={newUnitLabel}
                    onChange={(event) => setNewUnitLabel(event.target.value)}
                    placeholder="پایان‌نامه"
                  />
                </label>
                <button
                  type="button"
                  className={primary + " sm:self-end"}
                  disabled={busy}
                  onClick={() => void createTopic()}
                >
                  <Plus size={15} aria-hidden />
                  ساخت
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ── گام ۳: دسته‌بندی ── */}
      {step === 2 && detail && (
        <div className="space-y-4">
          <div className={card}>
            <StepHeader
              icon={<Settings2 size={17} aria-hidden />}
              title="بر چه اساس تفکیک شود؟"
              hint="برای هر ویژگی، دسته‌ها و اعضایشان را بنویسید. سامانه ساختار را خودکار می‌سازد."
              action={
                <button type="button" className={button} onClick={() => goTo(1)}>
                  <ArrowRight size={14} aria-hidden />
                  تغییر موضوع
                </button>
              }
            />

            <div className="mt-4 space-y-3">
              {draft.map((attribute, attributeIndex) => (
                <AttributeEditor
                  key={attribute.id}
                  attribute={attribute}
                  onChange={(next) =>
                    setDraft((current) => current.map((item, index) => (index === attributeIndex ? next : item)))
                  }
                  onRemove={() => setDraft((current) => current.filter((_, index) => index !== attributeIndex))}
                />
              ))}

              <button
                type="button"
                className={button}
                onClick={() =>
                  setDraft((current) => [
                    ...current,
                    {
                      id: newId("a"),
                      name: "",
                      mode: "groups",
                      groups: [{ id: newId("g"), name: "", members: "" }],
                      text: "",
                    },
                  ])
                }
              >
                <Plus size={14} aria-hidden />
                افزودن ویژگی
              </button>
            </div>

            <div className="mt-4 flex flex-wrap gap-2">
              <button type="button" className={primary} disabled={busy} onClick={() => void saveStructure()}>
                <Check size={15} aria-hidden />
                ذخیره و ادامه
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── گام ۴: ثبت ردیف‌ها ── */}
      {step === 3 && detail && (
        <div className="space-y-4">
          <div className={card}>
            <StepHeader
              icon={<ListPlus size={17} aria-hidden />}
              title={`ثبت ${detail.topic.title}`}
              hint={`واحد شمارش: ${unitLabel} — هر ردیف یک ${unitLabel} است.`}
              action={
                <div className="flex flex-wrap gap-2">
                  <button type="button" className={button} onClick={() => goTo(1)}>
                    <ArrowRight size={14} aria-hidden />
                    موضوع
                  </button>
                  <button type="button" className={button} onClick={() => setStructureOpen((open) => !open)}>
                    <Settings2 size={14} aria-hidden />
                    دسته‌بندی
                  </button>
                </div>
              }
            />

            {structureOpen && (
              <div className="mt-4 space-y-3 rounded-xl border border-cborder bg-ccard2 p-3">
                {draft.map((attribute, attributeIndex) => (
                  <AttributeEditor
                    key={attribute.id}
                    attribute={attribute}
                    onChange={(next) =>
                      setDraft((current) => current.map((item, index) => (index === attributeIndex ? next : item)))
                    }
                    onRemove={() => setDraft((current) => current.filter((_, index) => index !== attributeIndex))}
                  />
                ))}
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    className={button}
                    onClick={() =>
                      setDraft((current) => [
                        ...current,
                        {
                          id: newId("a"),
                          name: "",
                          mode: "groups",
                          groups: [{ id: newId("g"), name: "", members: "" }],
                          text: "",
                        },
                      ])
                    }
                  >
                    <Plus size={14} aria-hidden />
                    افزودن ویژگی
                  </button>
                  <button type="button" className={primary} disabled={busy} onClick={() => void saveStructure()}>
                    <Check size={15} aria-hidden />
                    ذخیرهٔ دسته‌بندی
                  </button>
                </div>
              </div>
            )}

            {canWrite ? (
              <div className="mt-4 space-y-2 rounded-xl border border-cborder bg-ccard2 p-3">
                <p className="text-xs font-bold text-csoft">افزودن یک ردیف</p>
                <div className="grid gap-2 sm:grid-cols-2">
                  <label className="block">
                    <span className="mb-1 block text-[11px] text-cmuted">برچسب (اختیاری)</span>
                    <input
                      className={field}
                      value={formLabel}
                      onChange={(event) => setFormLabel(event.target.value)}
                      placeholder="مثلاً انجمن فیزیک"
                    />
                  </label>
                  {attributes.map((attribute) => (
                    <label key={attribute.id} className="block">
                      <span className="mb-1 block text-[11px] text-cmuted">{attribute.name}</span>
                      <select
                        className={field}
                        value={formValues[attribute.id] ?? ""}
                        onChange={(event) =>
                          setFormValues((current) => ({ ...current, [attribute.id]: event.target.value }))
                        }
                      >
                        <option value="">— انتخاب کنید —</option>
                        {valueOptions(attribute).map((option) => (
                          <option key={option.id} value={option.id}>
                            {option.depth > 0 ? `${"– ".repeat(option.depth)}${option.label}` : option.label}
                          </option>
                        ))}
                      </select>
                    </label>
                  ))}
                </div>
                <button type="button" className={primary} onClick={addRow}>
                  <Plus size={15} aria-hidden />
                  افزودن ردیف
                </button>
              </div>
            ) : (
              <Banner tone="info">دسترسی ثبت برای این اداره به شما داده نشده است؛ فقط مشاهده ممکن است.</Banner>
            )}
          </div>

          {rows.length > 0 && (
            <div className={card}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="text-sm font-bold text-ctext">
                  ردیف‌های این ثبت: <span className="num">{toFa(rows.length)}</span> {unitLabel}
                </h4>
                <button type="button" className={button} onClick={() => setRows([])}>
                  <Trash2 size={14} aria-hidden />
                  پاک کردن همه
                </button>
              </div>
              <div className="mt-2 overflow-x-auto">
                <table className="w-full min-w-[32rem] text-right text-xs">
                  <thead className="text-[11px] text-cmuted">
                    <tr className="border-b border-cborder">
                      <th className="py-2 font-normal">#</th>
                      <th className="py-2 font-normal">برچسب</th>
                      {attributes.map((attribute) => (
                        <th key={attribute.id} className="py-2 font-normal">
                          {attribute.name}
                        </th>
                      ))}
                      <th className="py-2" />
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((row, index) => (
                      <tr key={row.id} className="border-b border-cborder last:border-0">
                        <td className="num py-2 text-cmuted">{toFa(index + 1)}</td>
                        <td className="py-2 text-ctext">{row.label}</td>
                        {attributes.map((attribute) => {
                          const label =
                            attribute.values.find((value) => value.id === row.values[attribute.id])?.label ?? "—";
                          return (
                            <td key={attribute.id} className="py-2 text-csoft">
                              {label}
                            </td>
                          );
                        })}
                        <td className="py-2">
                          <button
                            type="button"
                            className={button + " min-h-9 px-2"}
                            aria-label={`حذف ردیف ${index + 1}`}
                            onClick={() => removeRow(row.id)}
                          >
                            <Trash2 size={13} aria-hidden />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {preview.length > 0 && (
            <div className={card}>
              <h4 className="flex items-center gap-2 text-sm font-bold text-ctext">
                <Layers size={16} className="text-cprimary" aria-hidden />
                جمع‌های خودکار (پیش‌نمایش)
              </h4>
              <p className="mt-1 text-[11px] leading-5 text-cmuted">
                این اعداد را شما وارد نمی‌کنید؛ از ردیف‌های بالا محاسبه می‌شوند. هر بُعد مستقل است و با دیگری جمع نمی‌شود.
              </p>
              <div className="mt-3 space-y-3">
                <div className="rounded-xl border border-cborder bg-ccard2 p-3">
                  <div className="flex items-baseline justify-between">
                    <span className="text-xs font-bold text-csoft">کل</span>
                    <span className="num text-sm font-bold text-ctext">
                      {toFa(rows.length)} {unitLabel}
                    </span>
                  </div>
                </div>
                {preview.map((dimension) => (
                  <div key={dimension.id} className="rounded-xl border border-cborder bg-ccard2 p-3">
                    <p className="text-xs font-bold text-csoft">{dimension.name}</p>
                    <TreeNodes nodes={dimension.categories} unitLabel={unitLabel} total={rows.length} />
                  </div>
                ))}
              </div>
            </div>
          )}

          {canWrite && rows.length > 0 && (
            <div className={card}>
              <StepHeader
                icon={<CheckCircle2 size={17} aria-hidden />}
                title="تأیید و ثبت"
                hint="تاریخ مرجع، تاریخی است که وضعیت آماری به آن مربوط است — نه لزوماً امروز."
              />
              <div className="mt-4 grid gap-2 sm:grid-cols-2">
                <label className="block">
                  <span className="mb-1 block text-xs font-bold text-csoft">تاریخ مرجع (شمسی)</span>
                  <input
                    className={field + " num"}
                    value={dateText}
                    onChange={(event) => setDateText(event.target.value)}
                    placeholder="۱۴۰۵/۰۸/۲۴"
                    dir="ltr"
                  />
                </label>
                <label className="block">
                  <span className="mb-1 block text-xs font-bold text-csoft">منبع آمار (اختیاری)</span>
                  <input
                    className={field}
                    value={source}
                    onChange={(event) => setSource(event.target.value)}
                    placeholder="مثلاً سامانهٔ انجمن‌های علمی"
                  />
                </label>
                <label className="block sm:col-span-2">
                  <span className="mb-1 block text-xs font-bold text-csoft">توضیحات (اختیاری)</span>
                  <textarea
                    className={field + " min-h-20 py-2"}
                    value={description}
                    onChange={(event) => setDescription(event.target.value)}
                  />
                </label>
              </div>
              <button type="button" className={primary + " mt-3"} disabled={busy} onClick={() => void submit()}>
                {busy ? <RefreshCw size={15} className="animate-spin" aria-hidden /> : <Check size={15} aria-hidden />}
                ثبت نهایی
              </button>
            </div>
          )}
        </div>
      )}
    </section>
  );
}


